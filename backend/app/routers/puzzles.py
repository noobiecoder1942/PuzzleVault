from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.dependencies import get_current_user
from app.core.supabase import supabase_client

router = APIRouter(prefix="/puzzles", tags=["puzzles"])


class PuzzleCreate(BaseModel):
    title: str
    brand: str | None = None
    piece_count: int | None = None
    missing_pieces: int | None = None
    missing_pieces_notes: str | None = None
    purchase_price: float | None = None
    purchase_currency: str | None = "NOK"
    barcode: str | None = None
    status: str | None = "owned"
    image_url: str | None = None


class PuzzleUpdate(BaseModel):
    title: str | None = None
    brand: str | None = None
    piece_count: int | None = None
    missing_pieces: int | None = None
    missing_pieces_notes: str | None = None
    purchase_price: float | None = None
    purchase_currency: str | None = None
    barcode: str | None = None
    status: str | None = None
    image_url: str | None = None


class PuzzleTagAttach(BaseModel):
    tag_id: str


@router.get("", summary="List puzzles for the authenticated user")
def list_puzzles(current_user=Depends(get_current_user)) -> list[dict[str, Any]]:
    response = (
        supabase_client.table("puzzles")
        .select("*")
        .eq("user_id", current_user.id)
        .is_("deleted_at", None)
        .execute()
    )

    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to load puzzles"),
        )

    return response.data or []


@router.get("/{puzzle_id}", summary="Fetch a single puzzle with tags")
def get_puzzle(puzzle_id: str, current_user=Depends(get_current_user)) -> dict[str, Any]:
    puzzle_response = (
        supabase_client.table("puzzles")
        .select("*")
        .eq("id", puzzle_id)
        .eq("user_id", current_user.id)
        .is_("deleted_at", None)
        .single()
        .execute()
    )

    if getattr(puzzle_response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(puzzle_response.error, "message", "Failed to load puzzle"),
        )

    puzzle = getattr(puzzle_response, "data", None)
    if not puzzle:
        raise HTTPException(status_code=404, detail="Puzzle not found")

    tags_response = (
        supabase_client.table("puzzle_tags").select("tag_id").eq("puzzle_id", puzzle_id).execute()
    )
    if getattr(tags_response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(tags_response.error, "message", "Failed to load puzzle tags"),
        )

    tag_ids = [entry["tag_id"] for entry in (tags_response.data or [])]
    tags = []
    if tag_ids:
        tags_result = supabase_client.table("tags").select("*").in_("id", tag_ids).execute()
        if getattr(tags_result, "error", None):
            raise HTTPException(
                status_code=500,
                detail=getattr(tags_result.error, "message", "Failed to load tags"),
            )
        tags = tags_result.data or []

    puzzle["tags"] = tags
    return puzzle


@router.patch("/{puzzle_id}", summary="Update a puzzle for the authenticated user")
def update_puzzle(
    puzzle_id: str,
    payload: PuzzleUpdate,
    current_user=Depends(get_current_user),
) -> dict[str, Any]:
    payload_data = payload.model_dump(exclude_none=True)
    if not payload_data:
        raise HTTPException(status_code=400, detail="No fields provided to update")

    response = (
        supabase_client.table("puzzles")
        .update(payload_data)
        .eq("id", puzzle_id)
        .eq("user_id", current_user.id)
        .select("*")
        .execute()
    )

    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to update puzzle"),
        )

    updated_rows = response.data or []
    if not updated_rows:
        raise HTTPException(status_code=404, detail="Puzzle not found")

    return updated_rows[0]


@router.delete("/{puzzle_id}", summary="Soft delete a puzzle for the authenticated user")
def delete_puzzle(puzzle_id: str, current_user=Depends(get_current_user)) -> dict[str, Any]:
    deleted_at = datetime.now(UTC).isoformat()

    response = (
        supabase_client.table("puzzles")
        .update({"deleted_at": deleted_at})
        .eq("id", puzzle_id)
        .eq("user_id", current_user.id)
        .select("*")
        .execute()
    )

    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to delete puzzle"),
        )

    deleted_rows = response.data or []
    if not deleted_rows:
        raise HTTPException(status_code=404, detail="Puzzle not found")

    return deleted_rows[0]


@router.post("/{puzzle_id}/tags", status_code=201, summary="Attach a tag to a puzzle")
def attach_puzzle_tag(
    puzzle_id: str,
    payload: PuzzleTagAttach,
    current_user=Depends(get_current_user),
) -> dict[str, Any]:
    response = (
        supabase_client.table("puzzle_tags")
        .insert({"puzzle_id": puzzle_id, "tag_id": payload.tag_id})
        .execute()
    )

    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to attach puzzle tag"),
        )

    return (response.data or [])[0]


@router.delete("/{puzzle_id}/tags/{tag_id}", summary="Detach a tag from a puzzle")
def detach_puzzle_tag(
    puzzle_id: str,
    tag_id: str,
    current_user=Depends(get_current_user),
) -> dict[str, Any]:
    response = (
        supabase_client.table("puzzle_tags")
        .delete()
        .eq("puzzle_id", puzzle_id)
        .eq("tag_id", tag_id)
        .execute()
    )

    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to detach puzzle tag"),
        )

    deleted_rows = response.data or []
    if not deleted_rows:
        raise HTTPException(status_code=404, detail="Puzzle tag not found")

    return deleted_rows[0]


@router.post("", status_code=201, summary="Create a new puzzle for the authenticated user")
def create_puzzle(payload: PuzzleCreate, current_user=Depends(get_current_user)) -> dict[str, Any]:
    payload_data = payload.model_dump(exclude_none=True)
    payload_data["user_id"] = current_user.id

    response = supabase_client.table("puzzles").insert(payload_data).execute()

    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to create puzzle"),
        )

    return (response.data or [])[0]
