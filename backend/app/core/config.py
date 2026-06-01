from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    supabase_url: str
    supabase_service_role_key: str
    allowed_origins: list[str] = ["http://localhost:5173"]
    allowed_origin_regex: str = r"^https://.*\.vercel\.app$"

    class Config:
        env_file = ".env"


settings = Settings()
