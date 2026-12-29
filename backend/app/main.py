from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.routers.barcode import router as barcode_router
from app.routers.profile import router as profile_router
from app.routers.puzzles import router as puzzles_router
from app.routers.sessions import router as sessions_router

app = FastAPI(title="PuzzleVault API")

app.include_router(puzzles_router)
app.include_router(barcode_router)
app.include_router(profile_router)
app.include_router(sessions_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_origin_regex=settings.allowed_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/me")
async def read_current_user(current_user=Depends(get_current_user)):
    return {
        "user": {
            "id": current_user.id,
            "email": getattr(current_user, "email", None),
        }
    }
