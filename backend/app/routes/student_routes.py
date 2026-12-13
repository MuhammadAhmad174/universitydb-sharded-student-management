from fastapi import APIRouter, Query

from app.controllers.student_controller import (
    check_health,
    create_student,
    delete_student,
    get_student_by_id,
    list_students,
    update_student,
)
from app.schemas.student import StudentCreate, StudentUpdate

router = APIRouter(prefix="/api", tags=["Students"])


@router.get("/health")
async def health_endpoint():
    return await check_health()


@router.get("/students")
async def list_students_endpoint(
    name: str | None = Query(default=None),
    department: str | None = Query(default=None),
    page: str | None = Query(default=None),
    limit: str | None = Query(default=None),
):
    return await list_students(name=name, department=department, page=page, limit=limit)


@router.get("/students/{student_id}")
async def get_student_endpoint(student_id: str):
    return await get_student_by_id(student_id)


@router.post("/students", status_code=201)
async def create_student_endpoint(payload: StudentCreate):
    return await create_student(payload)


@router.put("/students/{student_id}")
async def update_student_endpoint(student_id: str, payload: StudentUpdate):
    return await update_student(student_id, payload)


@router.delete("/students/{student_id}")
async def delete_student_endpoint(student_id: str):
    return await delete_student(student_id)
