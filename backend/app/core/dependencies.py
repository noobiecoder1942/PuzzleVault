from typing import Any

from fastapi import HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import create_client

from app.core.config import settings

security = HTTPBearer(auto_error=False)

supabase_client = create_client(
    settings.supabase_url,
    settings.supabase_service_role_key,
)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> Any:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid authorization header",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = supabase_client.auth.get_user(credentials.credentials)
    if not user or not getattr(user, "id", None):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired Supabase JWT",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user
