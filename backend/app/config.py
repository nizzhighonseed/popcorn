from functools import lru_cache
import ipaddress
import os
from typing import Literal
from urllib.parse import urlparse

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration, loaded from environment variables / backend/.env."""

    app_name: str = "POPCORN API"
    environment: str = "development"
    api_prefix: str = "/api"

    # Database (SQLAlchemy + psycopg 3)
    database_url: str = (
        "postgresql+psycopg://codementor:codementor@localhost:5432/codementor"
    )
    database_echo: bool = False

    # Auth: JWT issued by this service, stored in an httpOnly cookie.
    auth_secret: str = "dev-only-insecure-secret-please-change-0123456789"
    auth_algorithm: str = "HS256"
    auth_session_days: int = 7
    auth_cookie_name: str = "cm_session"
    cookie_secure: bool = False
    cookie_samesite: str = "lax"
    admin_emails: str = ""

    cors_origins: str = "http://localhost:3000"

    # The API queues untrusted code; a separate worker executes it in Docker.
    runner_enabled: bool = True
    redis_url: str = "redis://localhost:6379/0"
    job_queue_key: str = "codementor:jobs"
    job_result_prefix: str = "codementor:result:"
    job_result_ttl_seconds: int = 120
    job_timeout_seconds: int = 60
    judge_poll_interval_ms: int = 50

    docker_cpu: str = "1"
    docker_memory_mb: int = 256
    docker_pids: str = "64"
    runner_max_timeout_ms: int = 10_000
    docker_image_prefix: str = ""

    # AI is strictly local/private. No hosted provider or cloud API key is used.
    ai_provider: Literal["local"] = "local"
    ai_runtime: Literal["ollama", "vllm"] = "ollama"
    ai_base_url: str = "http://ollama:11434"
    ai_model: str = "qwen2.5-coder:1.5b"
    ai_runtime_token: str = ""
    ai_request_timeout_seconds: int = 90
    ai_max_concurrent_requests: int = 1
    ai_max_code_characters: int = 12_000
    ai_max_response_tokens: int = 700
    ai_queue_key: str = "popcorn:ai:jobs"
    ai_cache_days: int = 7

    @field_validator("ai_base_url")
    @classmethod
    def require_private_ai_endpoint(cls, value: str) -> str:
        parsed = urlparse(value)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            raise ValueError("AI_BASE_URL must be an HTTP(S) local/private inference endpoint")
        hostname = parsed.hostname.lower()
        allowed_names = {"localhost", "ollama", "vllm", "host.docker.internal"}
        allowed = hostname in allowed_names or hostname.endswith((".internal", ".svc", ".local"))
        if not allowed:
            try:
                allowed = ipaddress.ip_address(hostname).is_private or ipaddress.ip_address(hostname).is_loopback
            except ValueError:
                allowed = False
        if not allowed:
            raise ValueError("AI_BASE_URL must resolve to a local/private host; cloud AI endpoints are disabled")
        if parsed.username or parsed.password:
            raise ValueError("Credentials must not be embedded in AI_BASE_URL")
        return value.rstrip("/")

    # Production hardening: fail if auth_secret is missing or too short in production
    @field_validator("auth_secret")
    @classmethod
    def validate_auth_secret(cls, value: str) -> str:
        env = os.getenv("ENVIRONMENT", "development")
        if env == "production":
            if not value or len(value) < 32:
                raise ValueError(
                    "AUTH_SECRET must be set and at least 32 characters long in production"
                )
        return value

    # Production hardening: cookie_secure must be True in production
    @field_validator("cookie_secure", mode="after")
    @classmethod
    def require_secure_cookie(cls, value: str, info) -> bool:
        # info.context may not be populated in all contexts; check env var too
        env = os.getenv("ENVIRONMENT", "development")
        if env == "production" and not value:
            raise ValueError("COOKIE_SECURE must be True in production")
        return value

    # In-memory rate limits; Redis is used by multi-instance deployments.
    rate_limit_window_ms: int = 60_000
    rate_limit_run: int = 10
    rate_limit_submit: int = 6
    rate_limit_ai: int = 8
    rate_limit_auth: int = 12

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
