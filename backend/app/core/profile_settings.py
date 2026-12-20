from datetime import UTC, datetime
from typing import Any, Literal

from fastapi import HTTPException

from app.core.supabase import supabase_client

BarcodeProvider = Literal["upcitemdb", "barcode_spider", "open_food_facts"]
DEFAULT_BARCODE_PROVIDERS: list[BarcodeProvider] = ["upcitemdb", "open_food_facts"]


def get_profile_settings(user_id: str) -> dict[str, Any]:
    response = (
        supabase_client.table("profiles")
        .select("id,display_name,preferred_currency,barcode_providers")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )
    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to load profile settings"),
        )

    rows = response.data or []
    profile = rows[0] if isinstance(rows, list) and rows else {}
    providers = profile.get("barcode_providers")
    return {
        "id": user_id,
        "display_name": profile.get("display_name"),
        "preferred_currency": profile.get("preferred_currency") or "NOK",
        "barcode_providers": DEFAULT_BARCODE_PROVIDERS if providers is None else providers,
    }


def save_profile_settings(user_id: str, updates: dict[str, Any]) -> dict[str, Any]:
    response = (
        supabase_client.table("profiles")
        .upsert(
            {
                "id": user_id,
                **updates,
                "updated_at": datetime.now(UTC).isoformat(),
            }
        )
        .execute()
    )
    if getattr(response, "error", None):
        raise HTTPException(
            status_code=500,
            detail=getattr(response.error, "message", "Failed to save profile settings"),
        )

    return get_profile_settings(user_id)
