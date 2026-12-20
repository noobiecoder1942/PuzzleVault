from collections.abc import Iterator
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.core.supabase import supabase_client
from app.main import app


class ProfileQuery:
    def __init__(self, rows: dict[str, dict[str, object]]) -> None:
        self.rows = rows
        self.user_id: str | None = None
        self.payload: dict[str, object] | None = None

    def select(self, *_args: str) -> ProfileQuery:
        return self

    def eq(self, field: str, value: str) -> ProfileQuery:
        assert field == "id"
        self.user_id = value
        return self

    def limit(self, _count: int) -> ProfileQuery:
        return self

    def upsert(self, payload: dict[str, object]) -> ProfileQuery:
        self.payload = payload
        return self

    def execute(self) -> SimpleNamespace:
        if self.payload is not None:
            profile_id = str(self.payload["id"])
            self.rows[profile_id] = {**self.rows.get(profile_id, {}), **self.payload}
            return SimpleNamespace(data=[self.rows[profile_id]], error=None)

        profile = self.rows.get(self.user_id or "")
        return SimpleNamespace(data=[profile] if profile else [], error=None)


@pytest.fixture
def profile_client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    rows: dict[str, dict[str, object]] = {}
    monkeypatch.setattr(supabase_client, "table", lambda _name: ProfileQuery(rows))
    monkeypatch.setattr(settings, "barcode_spider_api_key", None)
    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="profile-user-1")
    yield TestClient(app)
    app.dependency_overrides.clear()
    app.dependency_overrides.update(previous_overrides)


def test_profile_returns_default_provider_order(profile_client: TestClient) -> None:
    response = profile_client.get("/profile")

    assert response.status_code == 200
    assert response.json()["barcode_providers"] == ["upcitemdb", "open_food_facts"]
    assert response.json()["barcode_spider_available"] is False


def test_profile_saves_provider_priority(profile_client: TestClient) -> None:
    providers = ["open_food_facts", "upcitemdb"]
    response = profile_client.patch("/profile", json={"barcode_providers": providers})

    assert response.status_code == 200
    assert response.json()["barcode_providers"] == providers
    assert profile_client.get("/profile").json()["barcode_providers"] == providers


def test_profile_rejects_empty_or_duplicate_provider_lists(profile_client: TestClient) -> None:
    empty_response = profile_client.patch("/profile", json={"barcode_providers": []})
    duplicate_response = profile_client.patch(
        "/profile",
        json={"barcode_providers": ["upcitemdb", "upcitemdb"]},
    )

    assert empty_response.status_code == 422
    assert duplicate_response.status_code == 422


def test_profile_requires_barcode_spider_key(profile_client: TestClient) -> None:
    response = profile_client.patch(
        "/profile",
        json={"barcode_providers": ["barcode_spider"]},
    )

    assert response.status_code == 400
    assert "BARCODE_SPIDER_API_KEY" in response.json()["detail"]


def test_profile_reports_barcode_spider_when_server_key_is_configured(
    profile_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "barcode_spider_api_key", "test-api-key")
    response = profile_client.patch(
        "/profile",
        json={"barcode_providers": ["barcode_spider", "upcitemdb"]},
    )

    assert response.status_code == 200
    assert response.json()["barcode_providers"] == ["barcode_spider", "upcitemdb"]
    assert response.json()["barcode_spider_available"] is True
