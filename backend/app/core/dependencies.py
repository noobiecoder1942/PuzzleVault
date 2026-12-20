from typing import Any

from fastapi import HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.supabase import supabase_client

security = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> Any:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid authorization header",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_response = supabase_client.auth.get_user(credentials.credentials)
    if not user_response:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired Supabase JWT",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = getattr(user_response, "user", user_response)
    if not user or not getattr(user, "id", None):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired Supabase JWT",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user
