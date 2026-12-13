import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config.db import get_client, reset_client
from app.routes.student_routes import router as student_router

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    get_client()
    yield
    reset_client()


app = FastAPI(
    title="UniversityDB Sharded Student Management API",
    description="FastAPI + Motor async REST API routed through MongoDB mongos (localhost:27017).",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv("CORS_ORIGIN", "http://localhost:5173,http://localhost:3000")
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    """Return HTTP 400 Bad Request with clean field validation messages."""
    details: list[str] = []
    for err in exc.errors():
        msg = str(err.get("msg", "Invalid value."))
        if msg.startswith("Value error, "):
            msg = msg[len("Value error, ") :]
        loc = [str(part) for part in err.get("loc", ()) if part != "body"]
        if loc and not msg.lower().startswith(loc[-1].lower()):
            details.append(f"{loc[-1]}: {msg}")
        else:
            details.append(msg)

    return JSONResponse(
        status_code=400,
        content={
            "error": "Validation failed. Please review the submitted student fields.",
            "details": details,
        },
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_request: Request, exc: StarletteHTTPException):
    detail = exc.detail if isinstance(exc.detail, str) else "Request error."
    return JSONResponse(status_code=exc.status_code, content={"error": detail})


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"error": "An unexpected server error occurred."},
    )


app.include_router(student_router)
