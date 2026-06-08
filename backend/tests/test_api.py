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
    def __init__(
        self, table_name: str, expected_user_id: str, data: list[dict[str, object]]
    ) -> None:
        self.table_name = table_name
        self.expected_user_id = expected_user_id
        self.data = data
        self.filters: dict[str, object] = {}
        self._single = False
        self._delete = False

    def select(self, *args: object, **kwargs: object) -> DummyPuzzleQuery:
        return self

    def eq(self, field: str, value: object) -> DummyPuzzleQuery:
        if self.table_name == "puzzles" and field == "user_id":
            assert value == self.expected_user_id
        self.filters[field] = value
        return self

    def in_(self, field: str, values: list[object]) -> DummyPuzzleQuery:
        assert self.table_name == "tags"
        assert field == "id"
        self.data = [item for item in self.data if item["id"] in values]
        return self

    def insert(self, payload: dict[str, object]) -> DummyPuzzleQuery:
        if self.table_name == "puzzles":
            assert payload["user_id"] == self.expected_user_id
        self.data = [payload]
        return self

    def update(self, payload: dict[str, object]) -> DummyPuzzleQuery:
        assert self.table_name == "puzzles"
        self.data = [{**row, **payload} for row in self.data]
        return self

    def delete(self) -> DummyPuzzleQuery:
        self._delete = True
        return self

    def is_(self, field: str, value: object) -> DummyPuzzleQuery:
        return self

    def single(self) -> DummyPuzzleQuery:
        self._single = True
        return self

    def execute(self) -> object:
        class Result:
            pass

        result = Result()
        data = self.data
        if getattr(self, "_delete", False):
            if self.filters:
                filtered = [
                    row
                    for row in self.data
                    if all(row.get(field) == value for field, value in self.filters.items())
                ]
            else:
                filtered = self.data
            result.data = filtered
        elif getattr(self, "_single", False) and isinstance(self.data, list):
            result.data = self.data[0] if self.data else None
        else:
            result.data = data
        result.error = None
        return result


def make_fake_table(expected_user_id: str, table_rows: dict[str, list[dict[str, object]]]):
    def fake_table(table_name: str) -> DummyPuzzleQuery:
        assert table_name in table_rows
        return DummyPuzzleQuery(
            table_name=table_name,
            expected_user_id=expected_user_id,
            data=table_rows[table_name],
        )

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
            table_rows={
                "puzzles": [{"id": "puzzle-1", "title": "Test Puzzle"}],
            },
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
            table_rows={"puzzles": []},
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


def test_update_puzzle_fields(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        supabase_client,
        "table",
        make_fake_table(
            expected_user_id="user-123",
            table_rows={
                "puzzles": [
                    {
                        "id": "puzzle-1",
                        "title": "Test Puzzle",
                        "status": "owned",
                        "user_id": "user-123",
                    }
                ],
            },
        ),
    )

    client = TestClient(app)
    response = client.patch(
        "/puzzles/puzzle-1",
        headers={"Authorization": "Bearer valid-token"},
        json={"status": "completed", "title": "Updated Puzzle"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "id": "puzzle-1",
        "title": "Updated Puzzle",
        "status": "completed",
        "user_id": "user-123",
    }


def test_delete_puzzle_soft_deletes_owned_puzzle(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        supabase_client,
        "table",
        make_fake_table(
            expected_user_id="user-123",
            table_rows={
                "puzzles": [
                    {
                        "id": "puzzle-1",
                        "title": "Test Puzzle",
                        "status": "owned",
                        "user_id": "user-123",
                    }
                ],
            },
        ),
    )

    client = TestClient(app)
    response = client.delete(
        "/puzzles/puzzle-1",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == 200
    assert response.json()["id"] == "puzzle-1"
    assert response.json()["deleted_at"] is not None
    assert response.json()["user_id"] == "user-123"


def test_attach_tag_to_puzzle(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        supabase_client,
        "table",
        make_fake_table(
            expected_user_id="user-123",
            table_rows={"puzzle_tags": []},
        ),
    )

    client = TestClient(app)
    response = client.post(
        "/puzzles/puzzle-1/tags",
        headers={"Authorization": "Bearer valid-token"},
        json={"tag_id": "tag-1"},
    )

    assert response.status_code == 201
    assert response.json() == {"puzzle_id": "puzzle-1", "tag_id": "tag-1"}


def test_detach_tag_from_puzzle(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        supabase_client,
        "table",
        make_fake_table(
            expected_user_id="user-123",
            table_rows={
                "puzzle_tags": [{"puzzle_id": "puzzle-1", "tag_id": "tag-1"}],
            },
        ),
    )

    client = TestClient(app)
    response = client.delete(
        "/puzzles/puzzle-1/tags/tag-1",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == 200
    assert response.json() == {"puzzle_id": "puzzle-1", "tag_id": "tag-1"}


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
            table_rows={"puzzles": [{"id": "puzzle-2", "title": "Another User Puzzle"}]},
        ),
    )

    client = TestClient(app)
    response = client.get("/puzzles", headers={"Authorization": "Bearer user-456-token"})

    assert response.status_code == 200
    assert response.json() == [{"id": "puzzle-2", "title": "Another User Puzzle"}]


def test_get_single_puzzle_with_tags(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        supabase_client,
        "table",
        make_fake_table(
            expected_user_id="user-123",
            table_rows={
                "puzzles": [{"id": "puzzle-1", "title": "Test Puzzle", "user_id": "user-123"}],
                "puzzle_tags": [{"tag_id": "tag-1"}],
                "tags": [{"id": "tag-1", "name": "Brain"}],
            },
        ),
    )

    client = TestClient(app)
    response = client.get("/puzzles/puzzle-1", headers={"Authorization": "Bearer valid-token"})

    assert response.status_code == 200
    assert response.json() == {
        "id": "puzzle-1",
        "title": "Test Puzzle",
        "user_id": "user-123",
        "tags": [{"id": "tag-1", "name": "Brain"}],
    }


def test_shared_supabase_client_is_importable() -> None:
    assert shared_supabase_client is not None
    assert hasattr(shared_supabase_client, "auth")
