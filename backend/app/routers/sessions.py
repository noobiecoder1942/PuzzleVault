from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.dependencies import get_current_user
from app.core.supabase import supabase_client

router = APIRouter(prefix="/sessions", tags=["sessions"])


class SessionCreate(BaseModel):
    puzzle_id: str
    started_at: datetime | None = None


class SessionUpdate(BaseModel):
    ended_at: datetime | None = None
    duration_seconds: int = Field(ge=0)


def _rows(response: Any, failure_detail: str) -> list[dict[str, Any]]:
    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", failure_detail),
        )
    return response.data or []


def _require_owned_puzzle(puzzle_id: str, user_id: str) -> None:
    response = (
        supabase_client.table("puzzles")
        .select("id")
        .eq("id", puzzle_id)
        .eq("user_id", user_id)
        .is_("deleted_at", None)
        .limit(1)
        .execute()
    )
    if not _rows(response, "Failed to load puzzle"):
        raise HTTPException(status_code=404, detail="Puzzle not found")


def _recalculate_total_seconds(puzzle_id: str) -> int:
    response = (
        supabase_client.table("sessions")
        .select("duration_seconds")
        .eq("puzzle_id", puzzle_id)
        .execute()
    )
    rows = _rows(response, "Failed to load sessions")
    total = sum(row.get("duration_seconds") or 0 for row in rows)

    update_response = (
        supabase_client.table("puzzles")
        .update({"total_seconds": total})
        .eq("id", puzzle_id)
        .execute()
    )
    _rows(update_response, "Failed to update puzzle total time")
    return total


@router.post("", status_code=201, summary="Start a new timer session")
def create_session(
    payload: SessionCreate, current_user=Depends(get_current_user)
) -> dict[str, Any]:
    _require_owned_puzzle(payload.puzzle_id, current_user.id)

    row: dict[str, Any] = {"puzzle_id": payload.puzzle_id}
    if payload.started_at is not None:
        row["started_at"] = payload.started_at.isoformat()

    response = supabase_client.table("sessions").insert(row).execute()
    rows = _rows(response, "Failed to create session")
    if not rows:
        raise HTTPException(status_code=500, detail="Failed to create session")
    return rows[0]


@router.patch("/{session_id}", summary="Stop a session and record its duration")
def stop_session(
    session_id: str,
    payload: SessionUpdate,
    current_user=Depends(get_current_user),
) -> dict[str, Any]:
    existing = supabase_client.table("sessions").select("*").eq("id", session_id).limit(1).execute()
    existing_rows = _rows(existing, "Failed to load session")
    if not existing_rows:
        raise HTTPException(status_code=404, detail="Session not found")

    puzzle_id = existing_rows[0]["puzzle_id"]
    # Sessions inherit access from the puzzle they belong to.
    _require_owned_puzzle(puzzle_id, current_user.id)

    ended_at = payload.ended_at or datetime.now(UTC)
    update = {
        "ended_at": ended_at.isoformat(),
        "duration_seconds": payload.duration_seconds,
    }
    response = (
        supabase_client.table("sessions").update(update).eq("id", session_id).select("*").execute()
    )
    updated_rows = _rows(response, "Failed to update session")
    if not updated_rows:
        raise HTTPException(status_code=404, detail="Session not found")

    # puzzles.total_seconds is a materialized sum of all finished sessions.
    total_seconds = _recalculate_total_seconds(puzzle_id)

    return {**updated_rows[0], "puzzle_total_seconds": total_seconds}


@router.get("/{puzzle_id}", summary="List sessions for a puzzle, newest first")
def list_sessions(puzzle_id: str, current_user=Depends(get_current_user)) -> list[dict[str, Any]]:
    _require_owned_puzzle(puzzle_id, current_user.id)

    response = (
        supabase_client.table("sessions")
        .select("*")
        .eq("puzzle_id", puzzle_id)
        .order("started_at", desc=True)
        .execute()
    )
    return _rows(response, "Failed to load sessions")
