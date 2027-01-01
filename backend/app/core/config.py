
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import Field, field_validator, model_validator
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

    # Shown in the apps. Who registers must accept the terms and the privacy policy
    # as soon as all three are set. The version is a name such as 2027-02-01.
    TERMS_URL: str = ""
    PRIVACY_URL: str = ""
    TERMS_VERSION: str = Field("", max_length=30)
    # Where people can ask for help.
    SUPPORT_EMAIL: str = ""
    # More words that nobody may write in messages, jobs and company pages, next to
    # those in app/utils/insults.py. `word*` also finds longer forms of it.
    BLOCKED_WORDS: list[str] = []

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
    # Messages that one person can send, to all applicants or employers together.
    MESSAGE_RATE_LIMIT_REQUESTS: int = 20
    # Where the caller's address comes from. Name a header only if the host
    # writes it itself: "cf-connecting-ip" on Render, "x-real-ip" on Railway.
    CLIENT_IP_HEADER: str = ""
    # Or, behind proxies of your own that append to X-Forwarded-For, how many
    # there are (1 for a single Caddy or Nginx).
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

    @field_validator("DATABASE_URL")
    @classmethod
    def _use_async_driver(cls, value: str) -> str:
        """Accept the address as managed PostgreSQL services show it.

        They write postgres:// and libpq options, which asyncpg does not know.
        """
        parts = urlsplit(value)
        if parts.scheme not in {"postgres", "postgresql", "postgresql+asyncpg"}:
            return value
        query = dict(parse_qsl(parts.query))
        query.pop("channel_binding", None)
        if ssl_mode := query.pop("sslmode", None):
            query.setdefault("ssl", ssl_mode)
        return urlunsplit(parts._replace(scheme="postgresql+asyncpg", query=urlencode(query)))

    @property
    def missing_services(self) -> list[str]:
        """What production does not do until its account is configured."""
        missing = []
        if not self.RESEND_API_KEY:
            missing.append("RESEND_API_KEY: emails are not sent")
        if not (self.CLOUDINARY_CLOUD_NAME and self.CLOUDINARY_API_KEY and self.CLOUDINARY_API_SECRET):
            missing.append("CLOUDINARY_*: files stay on this server's disk")
        if not (self.FIREBASE_CREDENTIALS_JSON or self.FIREBASE_CREDENTIALS_PATH):
            missing.append("FIREBASE_CREDENTIALS_JSON: no push messages")
        if not (self.CLIENT_IP_HEADER or self.TRUSTED_PROXY_COUNT):
            missing.append("CLIENT_IP_HEADER: behind a proxy, rate limits count everyone together")
        if not self.TERMS_VERSION:
            missing.append("TERMS_*, PRIVACY_URL: people register without accepting any terms")
        if not self.SUPPORT_EMAIL:
            missing.append("SUPPORT_EMAIL: people cannot see where to ask for help")
        return missing

    @model_validator(mode="after")
    def _terms_are_complete(self) -> "Settings":
        terms = (self.TERMS_URL, self.PRIVACY_URL, self.TERMS_VERSION)
        if any(terms) and not all(terms):
            raise ValueError("Set TERMS_URL, PRIVACY_URL and TERMS_VERSION together")
        if any(url and not url.startswith(("https://", "http://")) for url in terms[:2]):
            raise ValueError("TERMS_URL and PRIVACY_URL must be web addresses")
        return self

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
