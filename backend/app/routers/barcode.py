import itertools
import logging
import re
from collections.abc import AsyncIterator
from typing import Any

import httpx
from fastapi import APIRouter, Depends
from pydantic import BaseModel, field_validator

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.core.profile_settings import BarcodeProvider, get_profile_settings

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/barcode", tags=["barcode"])

UPCITEMDB_LOOKUP_URL = "https://api.upcitemdb.com/prod/trial/lookup"
BARCODE_SPIDER_PRODUCT_URL = "https://api.barcodespider.com/v2/products/{barcode}"
OPEN_FOOD_FACTS_PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product/{barcode}.json"
LOOKUP_TIMEOUT_SECONDS = 8.0
# Proxies tried per UPCitemdb lookup. Caps worst-case latency when several proxies fail.
UPCITEMDB_MAX_PROXY_ATTEMPTS = 3
_upcitemdb_proxy_turn = itertools.count()


class BarcodeLookupRequest(BaseModel):
    barcode: str

    @field_validator("barcode")
    @classmethod
    def validate_barcode(cls, barcode: str) -> str:
        normalized_barcode = barcode.strip()
        if len(normalized_barcode) not in {12, 13} or not normalized_barcode.isdigit():
            raise ValueError("Barcode must contain 12 or 13 digits")
        return normalized_barcode


class BarcodeLookupResult(BaseModel):
    title: str | None = None
    brand: str | None = None
    piece_count: int | None = None
    image_url: str | None = None


async def get_http_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(timeout=LOOKUP_TIMEOUT_SECONDS) as client:
        yield client


def _proxied_client(proxy_url: str) -> httpx.AsyncClient:
    return httpx.AsyncClient(proxy=proxy_url, timeout=LOOKUP_TIMEOUT_SECONDS)


def _upcitemdb_proxy_order(proxy_urls: list[str]) -> list[str]:
    # Each lookup starts at the next proxy in turn, so requests spread across all IPs.
    start = next(_upcitemdb_proxy_turn) % len(proxy_urls)
    rotated = proxy_urls[start:] + proxy_urls[:start]
    return rotated[:UPCITEMDB_MAX_PROXY_ATTEMPTS]


async def lookup_upcitemdb_routed(
    client: httpx.AsyncClient, barcode: str, proxy_urls: list[str]
) -> BarcodeLookupResult | None:
    if not proxy_urls:
        return await lookup_upcitemdb(client, barcode)

    last_error: Exception | None = None
    for proxy_url in _upcitemdb_proxy_order(proxy_urls):
        proxy_host = httpx.URL(proxy_url).host
        try:
            async with _proxied_client(proxy_url) as proxied_client:
                return await lookup_upcitemdb(proxied_client, barcode)
        except (httpx.HTTPError, ValueError) as error:
            logger.warning("upcitemdb lookup via proxy %s failed: %s", proxy_host, error)
            last_error = error

    # Every proxy failed: re-raise so the caller logs it and tries the next provider.
    assert last_error is not None
    raise last_error


def _clean_text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned_value = value.strip()
    return cleaned_value or None


def _find_piece_count(*values: Any) -> int | None:
    for value in values:
        text = _clean_text(value)
        if not text:
            continue
        match = re.search(r"\b(\d{1,5})\s*(?:pieces?|pcs)\b", text, re.IGNORECASE)
        if match:
            return int(match.group(1))
    return None


def _first_image(value: Any) -> str | None:
    if not isinstance(value, list):
        return None
    return next((image for item in value if (image := _clean_text(item))), None)


def _map_upcitemdb_item(item: dict[str, Any]) -> BarcodeLookupResult | None:
    title = _clean_text(item.get("title"))
    if not title:
        return None

    description = _clean_text(item.get("description"))
    return BarcodeLookupResult(
        title=title,
        brand=_clean_text(item.get("brand")),
        piece_count=_find_piece_count(title, description),
        image_url=_first_image(item.get("images")),
    )


def _map_barcode_spider_product(product: dict[str, Any]) -> BarcodeLookupResult | None:
    title = _clean_text(product.get("name"))
    if not title:
        return None

    category = product.get("category")
    category_name = category.get("path") if isinstance(category, dict) else None
    return BarcodeLookupResult(
        title=title,
        brand=_clean_text(product.get("brand")) or _clean_text(product.get("manufacturer")),
        piece_count=_find_piece_count(
            title, product.get("description"), product.get("size"), category_name
        ),
        image_url=_first_image(product.get("images")),
    )


async def lookup_upcitemdb(client: httpx.AsyncClient, barcode: str) -> BarcodeLookupResult | None:
    response = await client.post(UPCITEMDB_LOOKUP_URL, json={"upc": barcode})
    if response.status_code == 404:
        return None
    response.raise_for_status()

    payload = response.json()
    items = payload.get("items") if isinstance(payload, dict) else None
    if not isinstance(items, list):
        return None

    return next(
        (
            result
            for item in items
            if isinstance(item, dict)
            if (result := _map_upcitemdb_item(item))
        ),
        None,
    )


async def lookup_barcode_spider(
    client: httpx.AsyncClient, barcode: str, api_key: str
) -> BarcodeLookupResult | None:
    response = await client.get(
        BARCODE_SPIDER_PRODUCT_URL.format(barcode=barcode),
        headers={"Authorization": f"Bearer {api_key}"},
    )
    if response.status_code == 404:
        return None
    response.raise_for_status()

    payload = response.json()
    if not isinstance(payload, dict):
        return None

    metadata = payload.get("meta")
    if isinstance(metadata, dict) and metadata.get("success") is False:
        if metadata.get("code") == 404:
            return None
        raise ValueError(
            f"Barcode Spider returned an error: {metadata.get('message', 'unknown error')}"
        )

    product = payload.get("product")
    if not isinstance(product, dict):
        return None

    return _map_barcode_spider_product(product)


async def lookup_open_food_facts(
    client: httpx.AsyncClient, barcode: str
) -> BarcodeLookupResult | None:
    response = await client.get(
        OPEN_FOOD_FACTS_PRODUCT_URL.format(barcode=barcode),
        params={"fields": "product_name,brands,quantity,image_url,image_front_url"},
        headers={"User-Agent": "PuzzleVault/1.0"},
    )
    if response.status_code == 404:
        return None
    response.raise_for_status()

    payload = response.json()
    if not isinstance(payload, dict) or payload.get("status") != 1:
        return None

    product = payload.get("product")
    if not isinstance(product, dict):
        return None

    title = _clean_text(product.get("product_name"))
    if not title:
        return None

    brands = _clean_text(product.get("brands"))
    return BarcodeLookupResult(
        title=title,
        brand=brands.split(",", maxsplit=1)[0].strip() if brands else None,
        piece_count=_find_piece_count(title, product.get("quantity")),
        image_url=_clean_text(product.get("image_front_url"))
        or _clean_text(product.get("image_url")),
    )


def get_enabled_barcode_providers(
    current_user=Depends(get_current_user),
) -> list[BarcodeProvider]:
    return get_profile_settings(current_user.id)["barcode_providers"]


RATE_LIMIT_HEADERS = (
    "Retry-After",
    "X-RateLimit-Limit",
    "X-RateLimit-Remaining",
    "X-RateLimit-Reset",
)


def _describe_provider_error(error: Exception) -> str:
    if not isinstance(error, httpx.HTTPStatusError):
        return str(error)

    headers = {
        name: error.response.headers[name]
        for name in RATE_LIMIT_HEADERS
        if name in error.response.headers
    }
    return f"{error} headers={headers}" if headers else str(error)


@router.post("/lookup", response_model=BarcodeLookupResult | None)
async def lookup_barcode(
    payload: BarcodeLookupRequest,
    enabled_providers: list[BarcodeProvider] = Depends(get_enabled_barcode_providers),
    client: httpx.AsyncClient = Depends(get_http_client),
) -> BarcodeLookupResult | None:
    # A failing provider is logged and skipped. If nothing matches, the caller gets
    # null so the manual form opens with the barcode filled in, as DECISIONS.md describes.
    for provider in dict.fromkeys(enabled_providers):
        try:
            if provider == "upcitemdb":
                result = await lookup_upcitemdb_routed(
                    client, payload.barcode, settings.upcitemdb_proxy_urls
                )
            elif provider == "barcode_spider":
                if not settings.barcode_spider_api_key:
                    continue
                result = await lookup_barcode_spider(
                    client,
                    payload.barcode,
                    settings.barcode_spider_api_key,
                )
            else:
                result = await lookup_open_food_facts(client, payload.barcode)
        except (httpx.HTTPError, ValueError) as error:
            logger.warning(
                "%s barcode lookup failed: %s",
                provider,
                _describe_provider_error(error),
            )
        else:
            if result:
                return result

    return None
