from collections.abc import AsyncIterator, Callable
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.dependencies import get_current_user
from app.main import app
from app.routers.barcode import get_http_client


@pytest.fixture
def api_client() -> TestClient:
    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="user-123")
    yield TestClient(app)
    app.dependency_overrides.clear()
    app.dependency_overrides.update(previous_overrides)


def mock_provider_client(
    handler: Callable[[httpx.Request], httpx.Response],
) -> Callable[[], AsyncIterator[httpx.AsyncClient]]:
    async def override_client() -> AsyncIterator[httpx.AsyncClient]:
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            yield client

    return override_client


def test_barcode_lookup_uses_upcitemdb_result(
    api_client: TestClient,
) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "POST"
        assert request.url.host == "api.upcitemdb.com"
        assert request.read() == b'{"upc":"012345678905"}'
        return httpx.Response(
            200,
            json={
                "items": [
                    {
                        "title": "Ravensburger 1000 Piece Puzzle",
                        "brand": "Ravensburger",
                        "description": "A 1000 pieces puzzle",
                        "images": ["https://example.com/puzzle.jpg"],
                    }
                ]
            },
        )

    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "012345678905"})

    assert response.status_code == 200
    assert response.json() == {
        "title": "Ravensburger 1000 Piece Puzzle",
        "brand": "Ravensburger",
        "piece_count": 1000,
        "image_url": "https://example.com/puzzle.jpg",
    }


def test_barcode_lookup_falls_back_to_open_food_facts(
    api_client: TestClient,
) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "api.upcitemdb.com":
            return httpx.Response(404)

        assert request.url.host == "world.openfoodfacts.org"
        assert request.headers["User-Agent"] == "PuzzleVault/1.0"
        return httpx.Response(
            200,
            json={
                "status": 1,
                "product": {
                    "product_name": "Clementoni Puzzle 500 Pieces",
                    "brands": "Clementoni, Other Brand",
                    "quantity": "500 pieces",
                    "image_front_url": "https://example.com/fallback.jpg",
                },
            },
        )

    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "5900511100012"})

    assert response.status_code == 200
    assert response.json() == {
        "title": "Clementoni Puzzle 500 Pieces",
        "brand": "Clementoni",
        "piece_count": 500,
        "image_url": "https://example.com/fallback.jpg",
    }


def test_barcode_lookup_returns_null_when_both_providers_miss(
    api_client: TestClient,
) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "api.upcitemdb.com":
            return httpx.Response(404)
        return httpx.Response(200, json={"status": 0, "product": None})

    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "5900511100012"})

    assert response.status_code == 200
    assert response.json() is None


def test_barcode_lookup_reports_provider_outage(api_client: TestClient) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503)

    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "5900511100012"})

    assert response.status_code == 502
    assert response.json() == {"detail": "Barcode lookup providers are temporarily unavailable"}


def test_barcode_lookup_rejects_invalid_barcode(api_client: TestClient) -> None:
    response = api_client.post("/barcode/lookup", json={"barcode": "not-a-barcode"})

    assert response.status_code == 422


def test_barcode_lookup_requires_authentication() -> None:
    response = TestClient(app).post("/barcode/lookup", json={"barcode": "012345678905"})

    assert response.status_code == 401
