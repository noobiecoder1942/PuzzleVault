from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    supabase_url: str
    supabase_service_role_key: str
    barcode_spider_api_key: str | None = None
    # JSON list of HTTP proxy URLs for UPCitemdb lookups, e.g. ["http://user:pass@1.2.3.4:8080"].
    # Empty means lookups go out directly from the server.
    upcitemdb_proxy_urls: list[str] = []
    allowed_origins: list[str] = [
        "http://localhost:5173",
        "https://puzzlevault.onrender.com",
    ]
    allowed_origin_regex: str = r"^https://.*\.vercel\.app$"

    class Config:
        env_file = ".env"


settings = Settings()
