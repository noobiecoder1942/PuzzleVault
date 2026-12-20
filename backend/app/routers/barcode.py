import logging
import re
from collections.abc import AsyncIterator
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator

from app.core.dependencies import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/barcode", tags=["barcode"])

UPCITEMDB_LOOKUP_URL = "https://api.upcitemdb.com/prod/trial/lookup"
OPEN_FOOD_FACTS_PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product/{barcode}.json"
LOOKUP_TIMEOUT_SECONDS = 8.0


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


@router.post("/lookup", response_model=BarcodeLookupResult | None)
async def lookup_barcode(
    payload: BarcodeLookupRequest,
    current_user=Depends(get_current_user),
    client: httpx.AsyncClient = Depends(get_http_client),
) -> BarcodeLookupResult | None:
    provider_errors: list[Exception] = []

    try:
        upcitemdb_result = await lookup_upcitemdb(client, payload.barcode)
    except (httpx.HTTPError, ValueError) as error:
        logger.warning("UPCitemdb barcode lookup failed: %s", error)
        provider_errors.append(error)
    else:
        if upcitemdb_result:
            return upcitemdb_result

    try:
        open_food_facts_result = await lookup_open_food_facts(client, payload.barcode)
    except (httpx.HTTPError, ValueError) as error:
        logger.warning("Open Food Facts barcode lookup failed: %s", error)
        provider_errors.append(error)
    else:
        if open_food_facts_result:
            return open_food_facts_result

    if provider_errors:
        raise HTTPException(
            status_code=502,
            detail="Barcode lookup providers are temporarily unavailable",
        )

    return None
