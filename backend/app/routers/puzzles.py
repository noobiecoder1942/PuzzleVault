from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import get_current_user
from app.core.supabase import supabase_client

router = APIRouter(prefix="/puzzles", tags=["puzzles"])


@router.get("", summary="List puzzles for the authenticated user")
def list_puzzles(current_user=Depends(get_current_user)) -> list[dict[str, Any]]:
    response = supabase_client.table("puzzles").select("*").eq("user_id", current_user.id).execute()

    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to load puzzles"),
        )

    return response.data or []
