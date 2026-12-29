from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.dependencies import supabase_client
from app.main import app

AUTH = {"Authorization": "Bearer valid-token"}


class DummyUser:
    def __init__(self, id: str, email: str | None = None) -> None:
        self.id = id
        self.email = email


class FakeQuery:
    """Tiny in-memory stand-in for the Supabase query builder."""

    def __init__(self, store: dict[str, list[dict]], table: str) -> None:
        self.store = store
        self.table = table
        self.filters: dict[str, object] = {}
        self.null_filters: list[str] = []
        self.op = "select"
        self.payload: dict = {}
        self.order_by: tuple[str, bool] | None = None
        self.max_rows: int | None = None

    def select(self, *args: object, **kwargs: object) -> FakeQuery:
        return self

    def eq(self, field: str, value: object) -> FakeQuery:
        self.filters[field] = value
        return self

    def is_(self, field: str, value: object) -> FakeQuery:
        assert value is None
        self.null_filters.append(field)
        return self

    def limit(self, count: int) -> FakeQuery:
        self.max_rows = count
        return self

    def order(self, field: str, desc: bool = False) -> FakeQuery:
        self.order_by = (field, desc)
        return self

    def insert(self, payload: dict) -> FakeQuery:
        self.op, self.payload = "insert", payload
        return self

    def update(self, payload: dict) -> FakeQuery:
        self.op, self.payload = "update", payload
        return self

    def _matching(self) -> list[dict]:
        return [
            row
            for row in self.store[self.table]
            if all(row.get(k) == v for k, v in self.filters.items())
            and all(row.get(k) is None for k in self.null_filters)
        ]

    def execute(self) -> object:
        class Result:
            error = None

        result = Result()
        if self.op == "insert":
            row = {"id": f"{self.table}-{len(self.store[self.table]) + 1}", **self.payload}
            row.setdefault("started_at", "2026-01-01T10:00:00+00:00")
            row.setdefault("ended_at", None)
            row.setdefault("duration_seconds", None)
            self.store[self.table].append(row)
            result.data = [row]
            return result

        rows = self._matching()
        if self.op == "update":
            for row in rows:
                row.update(self.payload)
        if self.order_by:
            field, desc = self.order_by
            rows = sorted(rows, key=lambda r: r[field], reverse=desc)
        if self.max_rows is not None:
            rows = rows[: self.max_rows]
        result.data = rows
        return result


@pytest.fixture
def store(monkeypatch: pytest.MonkeyPatch) -> dict[str, list[dict]]:
    data = {
        "puzzles": [
            {"id": "puzzle-1", "user_id": "user-123", "deleted_at": None, "total_seconds": 0},
            {"id": "puzzle-other", "user_id": "someone-else", "deleted_at": None},
            {"id": "puzzle-deleted", "user_id": "user-123", "deleted_at": "2026-01-01"},
        ],
        "sessions": [],
    }
    monkeypatch.setattr(supabase_client, "table", lambda name: FakeQuery(data, name))
    monkeypatch.setattr(
        supabase_client.auth,
        "get_user",
        lambda jwt: DummyUser("user-123") if jwt == "valid-token" else None,
    )
    return data


def test_sessions_require_auth(store: dict) -> None:
    client = TestClient(app)
    assert client.post("/sessions", json={"puzzle_id": "puzzle-1"}).status_code == 401
    assert client.get("/sessions/puzzle-1").status_code == 401


def test_start_session_for_owned_puzzle(store: dict) -> None:
    client = TestClient(app)
    response = client.post(
        "/sessions",
        headers=AUTH,
        json={"puzzle_id": "puzzle-1", "started_at": "2026-02-03T12:00:00Z"},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["puzzle_id"] == "puzzle-1"
    assert body["started_at"].startswith("2026-02-03T12:00:00")
    assert body["ended_at"] is None


@pytest.mark.parametrize("puzzle_id", ["puzzle-other", "puzzle-deleted", "missing"])
def test_start_session_rejects_puzzles_the_user_does_not_own(store: dict, puzzle_id: str) -> None:
    client = TestClient(app)
    response = client.post("/sessions", headers=AUTH, json={"puzzle_id": puzzle_id})

    assert response.status_code == 404
    assert store["sessions"] == []


def test_stop_session_writes_duration_and_updates_puzzle_total(store: dict) -> None:
    store["sessions"].append(
        {"id": "s-old", "puzzle_id": "puzzle-1", "duration_seconds": 600, "ended_at": "x"}
    )
    client = TestClient(app)
    created = client.post("/sessions", headers=AUTH, json={"puzzle_id": "puzzle-1"}).json()

    response = client.patch(
        f"/sessions/{created['id']}",
        headers=AUTH,
        json={"ended_at": "2026-02-03T13:00:00Z", "duration_seconds": 1500},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["duration_seconds"] == 1500
    assert body["ended_at"].startswith("2026-02-03T13:00:00")
    assert body["puzzle_total_seconds"] == 2100
    assert store["puzzles"][0]["total_seconds"] == 2100


def test_stop_session_twice_does_not_double_count(store: dict) -> None:
    client = TestClient(app)
    created = client.post("/sessions", headers=AUTH, json={"puzzle_id": "puzzle-1"}).json()
    url = f"/sessions/{created['id']}"

    client.patch(url, headers=AUTH, json={"duration_seconds": 300})
    response = client.patch(url, headers=AUTH, json={"duration_seconds": 300})

    assert response.json()["puzzle_total_seconds"] == 300


def test_stop_session_rejects_negative_duration(store: dict) -> None:
    client = TestClient(app)
    created = client.post("/sessions", headers=AUTH, json={"puzzle_id": "puzzle-1"}).json()

    response = client.patch(
        f"/sessions/{created['id']}", headers=AUTH, json={"duration_seconds": -5}
    )

    assert response.status_code == 422


def test_stop_session_for_someone_elses_puzzle_is_404(store: dict) -> None:
    store["sessions"].append({"id": "s-foreign", "puzzle_id": "puzzle-other"})
    client = TestClient(app)

    response = client.patch("/sessions/s-foreign", headers=AUTH, json={"duration_seconds": 10})

    assert response.status_code == 404
    assert "duration_seconds" not in store["sessions"][0]


def test_stop_unknown_session_is_404(store: dict) -> None:
    client = TestClient(app)
    response = client.patch("/sessions/nope", headers=AUTH, json={"duration_seconds": 10})
    assert response.status_code == 404


def test_list_sessions_returns_newest_first(store: dict) -> None:
    store["sessions"] += [
        {"id": "a", "puzzle_id": "puzzle-1", "started_at": "2026-01-01T10:00:00+00:00"},
        {"id": "b", "puzzle_id": "puzzle-1", "started_at": "2026-01-03T10:00:00+00:00"},
        {"id": "c", "puzzle_id": "puzzle-other", "started_at": "2026-01-05T10:00:00+00:00"},
    ]
    client = TestClient(app)

    response = client.get("/sessions/puzzle-1", headers=AUTH)

    assert response.status_code == 200
    assert [row["id"] for row in response.json()] == ["b", "a"]


def test_list_sessions_rejects_other_users_puzzle(store: dict) -> None:
    client = TestClient(app)
    assert client.get("/sessions/puzzle-other", headers=AUTH).status_code == 404
