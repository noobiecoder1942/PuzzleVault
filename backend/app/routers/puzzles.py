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
