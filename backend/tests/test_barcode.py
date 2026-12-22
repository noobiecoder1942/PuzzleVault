from collections.abc import AsyncIterator, Callable
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.main import app
from app.routers.barcode import get_enabled_barcode_providers, get_http_client


@pytest.fixture
def api_client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    previous_overrides = app.dependency_overrides.copy()
    monkeypatch.setattr(settings, "barcode_spider_api_key", None)
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="user-123")
    app.dependency_overrides[get_enabled_barcode_providers] = lambda: [
        "upcitemdb",
        "open_food_facts",
    ]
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


def test_barcode_lookup_uses_barcode_spider_fallback(
    api_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "barcode_spider_api_key", "test-api-key")

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "api.upcitemdb.com":
            return httpx.Response(429)

        assert request.url.host == "api.barcodespider.com"
        assert request.headers["Authorization"] == "Bearer test-api-key"
        return httpx.Response(
            200,
            json={
                "meta": {"success": True, "code": 200},
                "product": {
                    "name": "Braies Lake 500 pcs. - Jigsaw Puzzle",
                    "brand": "Clementoni",
                    "manufacturer": "Clementoni",
                    "description": "A scenic 500 piece puzzle",
                    "images": ["https://example.com/clementoni.jpg"],
                },
            },
        )

    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    app.dependency_overrides[get_enabled_barcode_providers] = lambda: [
        "upcitemdb",
        "barcode_spider",
        "open_food_facts",
    ]
    response = api_client.post("/barcode/lookup", json={"barcode": "8005125350391"})

    assert response.status_code == 200
    assert response.json() == {
        "title": "Braies Lake 500 pcs. - Jigsaw Puzzle",
        "brand": "Clementoni",
        "piece_count": 500,
        "image_url": "https://example.com/clementoni.jpg",
    }


def test_barcode_lookup_honors_saved_provider_priority(api_client: TestClient) -> None:
    attempted_hosts: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        attempted_hosts.append(request.url.host)
        assert request.url.host == "world.openfoodfacts.org"
        return httpx.Response(
            200,
            json={"status": 1, "product": {"product_name": "Test Puzzle"}},
        )

    app.dependency_overrides[get_enabled_barcode_providers] = lambda: [
        "open_food_facts",
        "upcitemdb",
    ]
    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "5900511100012"})

    assert response.status_code == 200
    assert attempted_hosts == ["world.openfoodfacts.org"]


def test_barcode_lookup_attempts_duplicate_provider_once(api_client: TestClient) -> None:
    attempted_hosts: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        attempted_hosts.append(request.url.host)
        return httpx.Response(404)

    app.dependency_overrides[get_enabled_barcode_providers] = lambda: [
        "upcitemdb",
        "upcitemdb",
    ]
    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "5900511100012"})

    assert response.status_code == 200
    assert response.json() is None
    assert attempted_hosts == ["api.upcitemdb.com"]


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


def test_barcode_lookup_returns_null_when_provider_is_unavailable(
    api_client: TestClient,
) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503)

    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "5900511100012"})

    assert response.status_code == 200
    assert response.json() is None


def test_barcode_lookup_returns_null_when_upcitemdb_rate_limits(
    api_client: TestClient,
    caplog: pytest.LogCaptureFixture,
) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "api.upcitemdb.com":
            return httpx.Response(
                429,
                headers={"Retry-After": "30", "X-RateLimit-Remaining": "0"},
            )
        return httpx.Response(200, json={"status": 0, "product": None})

    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    with caplog.at_level("WARNING", logger="app.routers.barcode"):
        response = api_client.post("/barcode/lookup", json={"barcode": "012345678905"})

    assert response.status_code == 200
    assert response.json() is None
    assert "upcitemdb barcode lookup failed" in caplog.text
    assert "429" in caplog.text
    assert "'Retry-After': '30'" in caplog.text
    assert "'X-RateLimit-Remaining': '0'" in caplog.text


def test_barcode_lookup_uses_fallback_after_rate_limit(api_client: TestClient) -> None:
    attempted_hosts: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        attempted_hosts.append(request.url.host)
        if request.url.host == "api.upcitemdb.com":
            return httpx.Response(429)
        return httpx.Response(
            200,
            json={
                "status": 1,
                "product": {"product_name": "Clementoni Puzzle 500 Pieces"},
            },
        )

    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "5900511100012"})

    assert response.status_code == 200
    assert response.json()["title"] == "Clementoni Puzzle 500 Pieces"
    assert attempted_hosts == ["api.upcitemdb.com", "world.openfoodfacts.org"]


def test_barcode_lookup_rejects_invalid_barcode(api_client: TestClient) -> None:
    response = api_client.post("/barcode/lookup", json={"barcode": "not-a-barcode"})

    assert response.status_code == 422


def test_barcode_lookup_requires_authentication() -> None:
    response = TestClient(app).post("/barcode/lookup", json={"barcode": "012345678905"})

    assert response.status_code == 401


PROXY_URLS = [
    "http://user:pass@192.0.2.1:8080",
    "http://user:pass@192.0.2.2:8080",
    "http://user:pass@192.0.2.3:8080",
]


@pytest.fixture
def proxy_routing(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Configure three proxies and record which proxy each UPCitemdb attempt used."""
    from itertools import count

    from app.routers import barcode

    monkeypatch.setattr(settings, "upcitemdb_proxy_urls", PROXY_URLS)
    monkeypatch.setattr(barcode, "_upcitemdb_proxy_turn", count())
    return PROXY_URLS


def route_through_proxies(
    monkeypatch: pytest.MonkeyPatch,
    handler_for_proxy: Callable[[str, httpx.Request], httpx.Response],
) -> list[str]:
    """Replace the proxied client factory with a mock transport that records the proxy used."""
    from app.routers import barcode

    used_proxies: list[str] = []

    def make_client(proxy_url: str) -> httpx.AsyncClient:
        used_proxies.append(proxy_url)
        return httpx.AsyncClient(
            transport=httpx.MockTransport(lambda req: handler_for_proxy(proxy_url, req))
        )

    monkeypatch.setattr(barcode, "_proxied_client", make_client)
    return used_proxies


def test_upcitemdb_lookups_rotate_through_proxies(
    api_client: TestClient,
    proxy_routing: list[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def handler(proxy_url: str, request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"items": [{"title": "Puzzle 500 pieces"}]})

    used = route_through_proxies(monkeypatch, handler)
    app.dependency_overrides[get_enabled_barcode_providers] = lambda: ["upcitemdb"]

    for _ in range(4):
        response = api_client.post("/barcode/lookup", json={"barcode": "012345678905"})
        assert response.status_code == 200

    assert used == [
        PROXY_URLS[0],
        PROXY_URLS[1],
        PROXY_URLS[2],
        PROXY_URLS[0],
    ]


def test_failing_proxy_moves_on_to_next_proxy(
    api_client: TestClient,
    proxy_routing: list[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def handler(proxy_url: str, request: httpx.Request) -> httpx.Response:
        if proxy_url == PROXY_URLS[0]:
            return httpx.Response(429)
        return httpx.Response(200, json={"items": [{"title": "Puzzle 500 pieces"}]})

    used = route_through_proxies(monkeypatch, handler)
    app.dependency_overrides[get_enabled_barcode_providers] = lambda: ["upcitemdb"]

    response = api_client.post("/barcode/lookup", json={"barcode": "012345678905"})

    assert response.status_code == 200
    assert response.json()["title"] == "Puzzle 500 pieces"
    assert used == [PROXY_URLS[0], PROXY_URLS[1]]


def test_all_proxies_failing_falls_through_to_next_provider(
    api_client: TestClient,
    proxy_routing: list[str],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    attempted_hosts: list[str] = []

    def proxy_handler(proxy_url: str, request: httpx.Request) -> httpx.Response:
        return httpx.Response(429)

    route_through_proxies(monkeypatch, proxy_handler)

    def direct_handler(request: httpx.Request) -> httpx.Response:
        attempted_hosts.append(request.url.host)
        return httpx.Response(200, json={"status": 1, "product": {"product_name": "Fallback"}})

    app.dependency_overrides[get_http_client] = mock_provider_client(direct_handler)
    with caplog.at_level("WARNING", logger="app.routers.barcode"):
        response = api_client.post("/barcode/lookup", json={"barcode": "5900511100012"})

    assert response.status_code == 200
    assert response.json()["title"] == "Fallback"
    assert attempted_hosts == ["world.openfoodfacts.org"]
    assert caplog.text.count("upcitemdb lookup via proxy") == 3


def test_upcitemdb_without_proxies_uses_direct_client(
    api_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.routers import barcode

    monkeypatch.setattr(settings, "upcitemdb_proxy_urls", [])

    def fail_if_proxied(proxy_url: str) -> httpx.AsyncClient:
        raise AssertionError("proxied client must not be used when no proxies are configured")

    monkeypatch.setattr(barcode, "_proxied_client", fail_if_proxied)
    attempted_hosts: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        attempted_hosts.append(request.url.host)
        return httpx.Response(200, json={"items": [{"title": "Direct puzzle"}]})

    app.dependency_overrides[get_enabled_barcode_providers] = lambda: ["upcitemdb"]
    app.dependency_overrides[get_http_client] = mock_provider_client(handler)
    response = api_client.post("/barcode/lookup", json={"barcode": "012345678905"})

    assert response.status_code == 200
    assert response.json()["title"] == "Direct puzzle"
    assert attempted_hosts == ["api.upcitemdb.com"]
