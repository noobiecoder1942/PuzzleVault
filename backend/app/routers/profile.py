from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.core.profile_settings import (
    BarcodeProvider,
    get_profile_settings,
    save_profile_settings,
)

router = APIRouter(prefix="/profile", tags=["profile"])


class ProfileResponse(BaseModel):
    id: str
    display_name: str | None = None
    preferred_currency: Literal["USD", "INR", "NOK", "EUR"] = "NOK"
    barcode_providers: list[BarcodeProvider]
    barcode_spider_available: bool


class ProfileUpdate(BaseModel):
    display_name: str | None = None
    preferred_currency: Literal["USD", "INR", "NOK", "EUR"] | None = None
    barcode_providers: list[BarcodeProvider] | None = None

    @field_validator("barcode_providers")
    @classmethod
    def validate_unique_providers(
        cls, providers: list[BarcodeProvider] | None
    ) -> list[BarcodeProvider] | None:
        if providers is not None and not providers:
            raise ValueError("Select at least one barcode provider")
        if providers is not None and len(providers) != len(set(providers)):
            raise ValueError("Barcode providers must not contain duplicates")
        return providers


def _profile_response(user_id: str) -> ProfileResponse:
    profile = get_profile_settings(user_id)
    return ProfileResponse(
        **profile,
        barcode_spider_available=bool(settings.barcode_spider_api_key),
    )


@router.get("", response_model=ProfileResponse)
def read_profile(current_user=Depends(get_current_user)) -> ProfileResponse:
    return _profile_response(current_user.id)


@router.patch("", response_model=ProfileResponse)
def update_profile(
    payload: ProfileUpdate,
    current_user=Depends(get_current_user),
) -> ProfileResponse:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No profile settings provided")

    selected_providers = updates.get("barcode_providers")
    if selected_providers is None and "barcode_providers" in updates:
        raise HTTPException(status_code=422, detail="Barcode providers cannot be null")
    if (
        selected_providers is not None
        and "barcode_spider" in selected_providers
        and not settings.barcode_spider_api_key
    ):
        raise HTTPException(
            status_code=400,
            detail="Barcode Spider is unavailable until BARCODE_SPIDER_API_KEY is configured",
        )

    save_profile_settings(current_user.id, updates)
    return _profile_response(current_user.id)
