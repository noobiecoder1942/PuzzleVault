import pytest
from fastapi.testclient import TestClient

from app.core.dependencies import supabase_client
from app.core.supabase import supabase_client as shared_supabase_client
from app.main import app


class DummyUser:
    def __init__(self, id: str, email: str | None = None) -> None:
        self.id = id
        self.email = email


@pytest.fixture(autouse=True)
def patch_supabase_get_user(monkeypatch: pytest.MonkeyPatch):
    def fake_get_user(jwt: str | None):
        if jwt == "valid-token":
            return DummyUser(id="user-123", email="tester@example.com")
        return None

    monkeypatch.setattr(supabase_client.auth, "get_user", fake_get_user)
    yield


def test_health_endpoint_is_ok() -> None:
    client = TestClient(app)
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_cors_allows_vercel_origin() -> None:
    client = TestClient(app)
    response = client.options(
        "/health",
        headers={
            "Origin": "https://example.vercel.app",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "https://example.vercel.app"


def test_me_endpoint_rejects_missing_auth() -> None:
    client = TestClient(app)
    response = client.get("/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "Missing or invalid authorization header"


def test_me_endpoint_rejects_invalid_token() -> None:
    client = TestClient(app)
    response = client.get("/me", headers={"Authorization": "Bearer invalid-token"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired Supabase JWT"


def test_me_endpoint_returns_user_for_valid_token() -> None:
    client = TestClient(app)
    response = client.get("/me", headers={"Authorization": "Bearer valid-token"})

    assert response.status_code == 200
    assert response.json() == {"user": {"id": "user-123", "email": "tester@example.com"}}


def test_shared_supabase_client_is_importable() -> None:
    assert shared_supabase_client is not None
    assert hasattr(shared_supabase_client, "auth")
