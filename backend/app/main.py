"""
Smart Campus – FastAPI Application Entry Point
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
import logging

from app.core.config import settings
from app.core.database import engine, Base
from app.core.limiter import limiter
from app.api.v1 import auth, users, courses, chat, notes, quiz, attendance, admin, notifications

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.APP_NAME,
    description="Smart Campus – AI-Powered Academic Assistant API",
    version="1.0.0",
    docs_url="/api/docs" if settings.DEBUG else None,
    redoc_url="/api/redoc" if settings.DEBUG else None,
)

# Rate limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS – strict origin allowlist (supports comma-separated URLs)
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in settings.FRONTEND_ORIGIN.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-CSRF-Token"],
)

# Include routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/api/v1/users", tags=["Users"])
app.include_router(courses.router, prefix="/api/v1/courses", tags=["Courses"])
app.include_router(chat.router, prefix="/api/v1/chat", tags=["AI Study Assistant"])
app.include_router(notes.router, prefix="/api/v1/notes", tags=["Notes & Quiz"])
app.include_router(quiz.router, prefix="/api/v1/quiz", tags=["Quiz"])
app.include_router(attendance.router, prefix="/api/v1/attendance", tags=["Attendance"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])
app.include_router(notifications.router, prefix="/api/v1/notifications", tags=["Notifications"])


@app.on_event("startup")
async def startup():
    logger.info(f"Starting {settings.APP_NAME}...")
    # Tables are created via Alembic migrations in production
    # For prototype/dev: create_all
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Auto-seed demo data if the database has no users yet
    try:
        from sqlalchemy import select, func
        from app.core.database import AsyncSessionLocal
        from app.models.models import User

        async with AsyncSessionLocal() as db:
            user_count = await db.scalar(select(func.count(User.user_id)))
            if user_count == 0:
                logger.info("Empty database detected — running initial seed...")
                from seed import seed
                await seed()
    except Exception as e:
        logger.warning(f"Auto-seed skipped or failed: {e}")

    logger.info("Database ready.")


@app.on_event("shutdown")
async def shutdown():
    await engine.dispose()


@app.get("/")
@app.get("/api/health")
async def health():
    return {"status": "ok", "app": settings.APP_NAME}


@app.exception_handler(404)
async def not_found(request: Request, exc):
    return JSONResponse(status_code=404, content={"detail": "Resource not found."})


@app.exception_handler(500)
async def internal_error(request: Request, exc):
    logger.error(f"Internal error: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal error occurred. Please try again."},
    )
