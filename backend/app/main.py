from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.exceptions import AppException
from app.core.logs import configure_logging, configure_sentry
from app.core.maintenance import lifespan
from app.core.middleware import RequestMiddleware

configure_logging()
configure_sentry()

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    debug=settings.DEBUG,
    # In production, a list of every endpoint helps only people looking for a way in.
    openapi_url=None if settings.is_production else f"{settings.API_V1_PREFIX}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# The last one added is the first to see a request.
app.add_middleware(RequestMiddleware)
# Lists of jobs shrink to a fraction, which matters on mobile data.
app.add_middleware(GZipMiddleware, minimum_size=1000)
if settings.CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException) -> JSONResponse:
    """Render application exceptions as clean JSON without internal details."""
    body: dict = {"detail": exc.detail}
    if exc.error_code is not None:
        body["error_code"] = exc.error_code
    if exc.data is not None:
        body["data"] = exc.data
    return JSONResponse(
        status_code=exc.status_code,
        content=body,
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Keep default Pydantic validation errors but avoid exposing raw values."""
    # `input` can echo passwords or whole uploads back, and `ctx` can hold
    # exception objects; neither belongs in a response.
    safe_errors = [
        {key: value for key, value in err.items() if key in ("type", "loc", "msg")}
        for err in exc.errors()
    ]
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": safe_errors},
    )
