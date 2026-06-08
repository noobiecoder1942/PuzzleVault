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


@router.get("", summary="List puzzles for the authenticated user")
def list_puzzles(current_user=Depends(get_current_user)) -> list[dict[str, Any]]:
    response = supabase_client.table("puzzles").select("*").eq("user_id", current_user.id).execute()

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
