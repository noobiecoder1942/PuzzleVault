import pytest
from fastapi.testclient import TestClient

from app.core.dependencies import supabase_client
from app.core.supabase import supabase_client as shared_supabase_client
from app.main import app


class DummyUser:
    def __init__(self, id: str, email: str | None = None) -> None:
        self.id = id
        self.email = email


class DummyPuzzleQuery:
    def __init__(self, expected_user_id: str, data: list[dict[str, str]]) -> None:
        self.expected_user_id = expected_user_id
        self.data = data

    def select(self, *args: object, **kwargs: object) -> DummyPuzzleQuery:
        return self

    def eq(self, field: str, value: object) -> DummyPuzzleQuery:
        assert field == "user_id"
        assert value == self.expected_user_id
        return self

    def insert(self, payload: dict[str, object]) -> DummyPuzzleQuery:
        assert payload["user_id"] == self.expected_user_id
        self.data = [payload]
        return self

    def execute(self) -> object:
        class Result:
            pass

        result = Result()
        result.data = self.data
        result.error = None
        return result


def make_fake_table(expected_user_id: str, data: list[dict[str, str]]):
    def fake_table(table_name: str) -> DummyPuzzleQuery:
        assert table_name == "puzzles"
        return DummyPuzzleQuery(expected_user_id=expected_user_id, data=data)

    return fake_table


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


def test_get_puzzles_returns_user_puzzles(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        supabase_client,
        "table",
        make_fake_table(
            expected_user_id="user-123",
            data=[{"id": "puzzle-1", "title": "Test Puzzle"}],
        ),
    )

    client = TestClient(app)
    response = client.get("/puzzles", headers={"Authorization": "Bearer valid-token"})

    assert response.status_code == 200
    assert response.json() == [{"id": "puzzle-1", "title": "Test Puzzle"}]


def test_create_puzzle_records_owned_by_authenticated_user(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        supabase_client,
        "table",
        make_fake_table(
            expected_user_id="user-123",
            data=[],
        ),
    )

    payload = {
        "title": "New Puzzle",
        "brand": "Acme",
        "piece_count": 500,
        "purchase_price": 39.99,
        "purchase_currency": "USD",
    }

    client = TestClient(app)
    response = client.post(
        "/puzzles",
        headers={"Authorization": "Bearer valid-token"},
        json=payload,
    )

    assert response.status_code == 201
    assert response.json()["user_id"] == "user-123"
    assert response.json()["title"] == "New Puzzle"
    assert response.json()["brand"] == "Acme"
    assert response.json()["purchase_price"] == 39.99


def test_get_puzzles_enforces_row_level_security(monkeypatch: pytest.MonkeyPatch) -> None:
    user_id = "user-456"

    def fake_get_user(jwt: str | None):
        if jwt == "user-456-token":
            return DummyUser(id=user_id, email="second@example.com")
        return None

    monkeypatch.setattr(supabase_client.auth, "get_user", fake_get_user)
    monkeypatch.setattr(
        supabase_client,
        "table",
        make_fake_table(
            expected_user_id=user_id,
            data=[{"id": "puzzle-2", "title": "Another User Puzzle"}],
        ),
    )

    client = TestClient(app)
    response = client.get("/puzzles", headers={"Authorization": "Bearer user-456-token"})

    assert response.status_code == 200
    assert response.json() == [{"id": "puzzle-2", "title": "Another User Puzzle"}]


def test_shared_supabase_client_is_importable() -> None:
    assert shared_supabase_client is not None
    assert hasattr(shared_supabase_client, "auth")
