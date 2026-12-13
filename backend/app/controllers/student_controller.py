import asyncio
import math
import re
from datetime import datetime, timezone
from typing import Any

from fastapi.responses import JSONResponse
from pymongo import ASCENDING, ReturnDocument
from pymongo.errors import DuplicateKeyError, PyMongoError

from app.config.db import get_client, get_db_config, get_students_collection, reset_client
from app.schemas.student import (
    StudentCreate,
    StudentUpdate,
    parse_list_query,
    parse_student_id_param,
)


def _serialize_student(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "studentId": doc["studentId"],
        "name": doc["name"],
        "department": doc["department"],
        "semester": doc["semester"],
        "email": doc["email"],
        "cgpa": doc["cgpa"],
    }


def _db_unavailable_response() -> JSONResponse:
    reset_client()
    return JSONResponse(
        status_code=500,
        content={
            "error": (
                "Unable to reach the MongoDB mongos router at localhost:27017. "
                "Verify that mongos, cfgRS, and shard servers are running."
            )
        },
    )


async def check_health() -> JSONResponse:
    cfg = get_db_config()
    try:
        client = get_client()
        admin_db = client["admin"]
        await admin_db.command("ping")

        is_mongos = False
        try:
            hello = await admin_db.command("hello")
            is_mongos = hello.get("msg") == "isdbgrid"
        except PyMongoError:
            is_mongos = False

        collection = get_students_collection()
        total_students = await collection.count_documents({})

        return JSONResponse(
            status_code=200,
            content={
                "status": "ok",
                "mode": "mongodb",
                "router": cfg["router"],
                "isMongos": is_mongos,
                "database": cfg["database_name"],
                "collection": cfg["collection_name"],
                "totalStudents": total_students,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
    except PyMongoError:
        return _db_unavailable_response()


async def list_students(
    name: str | None = None,
    department: str | None = None,
    page: str | None = None,
    limit: str | None = None,
) -> JSONResponse:
    ok, parsed = parse_list_query(name, department, page, limit)
    if not ok:
        return JSONResponse(
            status_code=400,
            content={"error": "Invalid query parameters.", "details": parsed},
        )

    assert isinstance(parsed, dict)
    page_num = parsed["page"]
    limit_num = parsed["limit"]
    name_filter = parsed["name"]
    dept_filter = parsed["department"]

    query: dict[str, Any] = {}
    if name_filter:
        query["name"] = {"$regex": re.escape(name_filter), "$options": "i"}
    if dept_filter:
        query["department"] = {"$regex": f"^{re.escape(dept_filter)}$", "$options": "i"}

    skip = (page_num - 1) * limit_num

    try:
        collection = get_students_collection()
        cursor = (
            collection.find(query, {"_id": 0})
            .sort("studentId", ASCENDING)
            .skip(skip)
            .limit(limit_num)
        )

        docs, total, raw_departments = await asyncio.gather(
            cursor.to_list(length=limit_num),
            collection.count_documents(query),
            collection.distinct("department"),
        )

        departments = sorted(d for d in raw_departments if isinstance(d, str))
        total_pages = max(1, math.ceil(total / limit_num))

        return JSONResponse(
            status_code=200,
            content={
                "data": [_serialize_student(doc) for doc in docs],
                "pagination": {
                    "page": page_num,
                    "limit": limit_num,
                    "total": total,
                    "totalPages": total_pages,
                },
                "departments": departments,
            },
        )
    except PyMongoError:
        return _db_unavailable_response()


async def get_student_by_id(student_id: str) -> JSONResponse:
    ok, parsed = parse_student_id_param(student_id)
    if not ok:
        return JSONResponse(status_code=400, content={"error": parsed})

    assert isinstance(parsed, int)
    try:
        collection = get_students_collection()
        student = await collection.find_one({"studentId": parsed}, {"_id": 0})
        if not student:
            return JSONResponse(
                status_code=404,
                content={"error": f"Student with studentId {parsed} was not found."},
            )
        return JSONResponse(status_code=200, content={"data": _serialize_student(student)})
    except PyMongoError:
        return _db_unavailable_response()


async def create_student(payload: StudentCreate) -> JSONResponse:
    doc = {
        "studentId": payload.studentId,
        "name": payload.name,
        "department": payload.department,
        "semester": payload.semester,
        "email": payload.email,
        "cgpa": payload.cgpa,
    }

    try:
        collection = get_students_collection()
        existing = await collection.find_one({"studentId": doc["studentId"]}, {"_id": 1})
        if existing is not None:
            return JSONResponse(
                status_code=409,
                content={
                    "error": f"A student with studentId {doc['studentId']} already exists."
                },
            )

        await collection.insert_one(dict(doc))
        return JSONResponse(
            status_code=201,
            content={
                "message": "Student created successfully.",
                "data": _serialize_student(doc),
            },
        )
    except DuplicateKeyError:
        return JSONResponse(
            status_code=409,
            content={"error": f"A student with studentId {doc['studentId']} already exists."},
        )
    except PyMongoError:
        return _db_unavailable_response()


async def update_student(student_id: str, payload: StudentUpdate) -> JSONResponse:
    ok, parsed = parse_student_id_param(student_id)
    if not ok:
        return JSONResponse(status_code=400, content={"error": parsed})

    assert isinstance(parsed, int)
    update_fields = {
        "name": payload.name,
        "department": payload.department,
        "semester": payload.semester,
        "email": payload.email,
        "cgpa": payload.cgpa,
    }

    try:
        collection = get_students_collection()
        updated = await collection.find_one_and_update(
            {"studentId": parsed},
            {"$set": update_fields},
            projection={"_id": 0},
            return_document=ReturnDocument.AFTER,
        )
        if not updated:
            return JSONResponse(
                status_code=404,
                content={"error": f"Student with studentId {parsed} was not found."},
            )
        return JSONResponse(
            status_code=200,
            content={
                "message": "Student updated successfully.",
                "data": _serialize_student(updated),
            },
        )
    except PyMongoError:
        return _db_unavailable_response()


async def delete_student(student_id: str) -> JSONResponse:
    ok, parsed = parse_student_id_param(student_id)
    if not ok:
        return JSONResponse(status_code=400, content={"error": parsed})

    assert isinstance(parsed, int)
    try:
        collection = get_students_collection()
        result = await collection.delete_one({"studentId": parsed})
        if result.deleted_count == 0:
            return JSONResponse(
                status_code=404,
                content={"error": f"Student with studentId {parsed} was not found."},
            )
        return JSONResponse(
            status_code=200,
            content={
                "message": f"Student {parsed} deleted successfully.",
                "studentId": parsed,
            },
        )
    except PyMongoError:
        return _db_unavailable_response()
