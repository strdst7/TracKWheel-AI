"""Runtime configuration. Everything is env-overridable so the same image runs
in Docker, in CI and on a judge's laptop with no database at all."""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="TRACKWISE_", env_file=".env", extra="ignore")

    app_name: str = "TrackWise AI"
    environment: str = "demo"
    cors_origins: str = "*"

    #: "postgres" (SQLAlchemy + PostgreSQL) or "memory" (zero-dependency demo store)
    store: str = "postgres"
    database_url: str = "postgresql+psycopg://trackwise:trackwise@db:5432/trackwise"

    redis_url: str = "redis://cache:6379/0"
    cache_enabled: bool = True

    ai_artifacts: str = "/app/ai/artifacts"

    #: private 5G slice / 4G LTE / wifi — drives simulated radio telemetry
    network_profile: str = "5g"
    seed_on_start: bool = True

    #: background ledger event source (third producer next to HTTP and operators)
    simulator_enabled: bool = True
    simulator_interval: float = Field(default=8.0, gt=0)

    @property
    def origins(self) -> list[str]:
        if self.cors_origins.strip() == "*":
            return ["*"]
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
