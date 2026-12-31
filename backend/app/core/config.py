
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_PLACEHOLDER_SECRETS = {"", "change-me", "changeme", "secret"}
_MIN_SECRET_LENGTH = 32


class Settings(BaseSettings):
    # App
    APP_NAME: str = "JobFinder"
    APP_ENV: str = "development"
    DEBUG: bool = False
    SECRET_KEY: str
    API_V1_PREFIX: str = "/api/v1"

    # Database
    DATABASE_URL: str
    DATABASE_POOL_SIZE: int = 20
    DATABASE_MAX_OVERFLOW: int = 40

    # JWT
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    # bcrypt work factor (the test suite lowers it for speed).
    BCRYPT_ROUNDS: int = 12

    # Email (without an API key, messages are logged instead of sent)
    EMAIL_FROM: str = "no-reply@localhost"
    RESEND_API_KEY: str = ""

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Public address of the web app that hosts the verification and password
    # reset pages linked from emails.
    WEB_APP_URL: str = "http://localhost:3000"

    # CORS
    CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:8081",
    ]

    # Cloudinary
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    # Local file storage fallback (used when Cloudinary is not configured)
    UPLOAD_DIR: str = "uploads"

    # Rate Limiting
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_PERIOD: int = 60
    # Stricter limit for login, registration and password endpoints. Mobile
    # networks put many people behind one address, so it cannot be very low;
    # LOGIN_RATE_LIMIT_REQUESTS protects each account.
    AUTH_RATE_LIMIT_REQUESTS: int = 60
    LOGIN_RATE_LIMIT_REQUESTS: int = 10
    # How many reverse proxies sit in front of the API and append to
    # X-Forwarded-For (1 on Railway, Render or behind a single Caddy/Nginx).
    TRUSTED_PROXY_COUNT: int = 0
    # Force-enable rate limiting outside production (auto-enabled in prod).
    ENABLE_RATE_LIMIT: bool = False

    # Sentry
    SENTRY_DSN: str = ""

    # Firebase Cloud Messaging: a path to the service account file, or its
    # content for hosts without secret files. Both empty disables push.
    FIREBASE_CREDENTIALS_PATH: str = ""
    FIREBASE_CREDENTIALS_JSON: str = ""

    # Week 8: admin
    # Emails allowed to use super-admin-only operations (require_super_admin).
    SUPER_ADMIN_EMAILS: list[str] = []
    # Dashboard-stats Redis cache TTL in seconds (spec: 5-15 minutes).
    STATS_CACHE_TTL: int = 300

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    @model_validator(mode="after")
    def _refuse_unsafe_production_config(self) -> "Settings":
        """Fail at startup instead of running production with dev settings."""
        if not self.is_production:
            return self
        problems = []
        for name in ("SECRET_KEY", "JWT_SECRET_KEY"):
            value = getattr(self, name)
            if value.lower() in _PLACEHOLDER_SECRETS or len(value) < _MIN_SECRET_LENGTH:
                problems.append(f"{name} must be a random value of 32+ characters")
        if self.DEBUG:
            problems.append("DEBUG must be False")
        if "*" in self.CORS_ORIGINS:
            problems.append("CORS_ORIGINS must list explicit origins")
        if problems:
            raise ValueError("Unsafe production configuration: " + "; ".join(problems))
        return self


settings = Settings()
