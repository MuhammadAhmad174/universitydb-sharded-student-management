import os
import re
from typing import Optional

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorCollection

load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "UniversityDB")
COLLECTION_NAME = os.getenv("COLLECTION_NAME", "students")

_client: Optional[AsyncIOMotorClient] = None


def get_uri_host() -> str:
    cleaned = re.sub(r"^mongodb(\+srv)?://([^@]+@)?", "", MONGODB_URI)
    return cleaned.split("/")[0] or "localhost:27017"


def get_db_config() -> dict:
    return {
        "router": get_uri_host(),
        "database_name": DATABASE_NAME,
        "collection_name": COLLECTION_NAME,
    }


def get_client() -> AsyncIOMotorClient:
    """
    Returns an async Motor client bound strictly to MONGODB_URI (mongos:27017).
    Short selection timeouts ensure clean 500 responses when mongos stops and
    automatic recovery once mongos restarts.
    """
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(
            MONGODB_URI,
            serverSelectionTimeoutMS=3000,
            connectTimeoutMS=3000,
            socketTimeoutMS=10000,
            maxPoolSize=20,
        )
    return _client


def reset_client() -> None:
    """Closes and clears the cached Motor client after connection failures."""
    global _client
    if _client is not None:
        try:
            _client.close()
        except Exception:
            pass
        _client = None


def get_students_collection() -> AsyncIOMotorCollection:
    client = get_client()
    return client[DATABASE_NAME][COLLECTION_NAME]
