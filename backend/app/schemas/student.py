import math
import re
from typing import Any

from pydantic import BaseModel, ConfigDict, field_validator

EMAIL_REGEX = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
POSITIVE_INT_REGEX = re.compile(r"^[1-9]\d*$")
MAX_INT32 = 2147483647


def parse_student_id_param(raw_id: str) -> tuple[bool, int | str]:
    value = raw_id.strip() if isinstance(raw_id, str) else ""
    if not POSITIVE_INT_REGEX.match(value):
        return False, "studentId must be a positive integer greater than 0."
    parsed = int(value)
    if parsed <= 0 or parsed > MAX_INT32:
        return False, "studentId must be a valid positive integer."
    return True, parsed


def parse_list_query(
    name: str | None,
    department: str | None,
    page: str | None,
    limit: str | None,
) -> tuple[bool, dict[str, Any] | list[str]]:
    errors: list[str] = []
    parsed_page = 1
    parsed_limit = 10

    if page is not None and page != "":
        if not POSITIVE_INT_REGEX.match(page.strip()):
            errors.append("page must be a positive integer.")
        else:
            parsed_page = int(page.strip())

    if limit is not None and limit != "":
        if not POSITIVE_INT_REGEX.match(limit.strip()):
            errors.append("limit must be a positive integer between 1 and 100.")
        else:
            parsed_limit = int(limit.strip())
            if parsed_limit > 100:
                errors.append("limit cannot exceed 100 records per page.")

    if errors:
        return False, errors

    return True, {
        "page": parsed_page,
        "limit": parsed_limit,
        "name": name.strip() if isinstance(name, str) else "",
        "department": department.strip() if isinstance(department, str) else "",
    }


def _validate_strict_int(value: Any, field_name: str) -> int:
    if isinstance(value, bool):
        raise ValueError(f"{field_name} must be an integer.")
    if isinstance(value, int):
        return value
    if isinstance(value, str) and re.match(r"^-?\d+$", value.strip()):
        return int(value.strip())
    raise ValueError(f"{field_name} must be an integer.")


def _validate_strict_float(value: Any, field_name: str) -> float:
    if isinstance(value, bool):
        raise ValueError(f"{field_name} must be a number.")
    if isinstance(value, (int, float)):
        num = float(value)
    elif isinstance(value, str) and value.strip() != "":
        try:
            num = float(value.strip())
        except ValueError as exc:
            raise ValueError(f"{field_name} must be a valid number.") from exc
    else:
        raise ValueError(f"{field_name} must be a valid number.")

    if not math.isfinite(num):
        raise ValueError(f"{field_name} must be a finite number.")
    return num


class StudentBase(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: Any
    department: Any
    semester: Any
    email: Any
    cgpa: Any

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: Any) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError("name is required and must be a non-empty string.")
        trimmed = value.strip()
        if len(trimmed) > 120:
            raise ValueError("name must be 120 characters or fewer.")
        return trimmed

    @field_validator("department")
    @classmethod
    def validate_department(cls, value: Any) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError("department is required and must be a non-empty string.")
        trimmed = value.strip()
        if len(trimmed) > 60:
            raise ValueError("department must be 60 characters or fewer.")
        return trimmed

    @field_validator("semester")
    @classmethod
    def validate_semester(cls, value: Any) -> int:
        num = _validate_strict_int(value, "semester")
        if num < 1 or num > 8:
            raise ValueError("semester must be an integer between 1 and 8 inclusive.")
        return num

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: Any) -> str:
        if not isinstance(value, str) or not EMAIL_REGEX.match(value.strip()):
            raise ValueError("email must be a valid email address (e.g., student@example.edu).")
        trimmed = value.strip().lower()
        if len(trimmed) > 160:
            raise ValueError("email must be 160 characters or fewer.")
        return trimmed

    @field_validator("cgpa")
    @classmethod
    def validate_cgpa(cls, value: Any) -> float:
        num = _validate_strict_float(value, "cgpa")
        if num < 0.0 or num > 4.0:
            raise ValueError("cgpa must be a numeric value between 0.00 and 4.00 inclusive.")
        return round(num, 2)


class StudentCreate(StudentBase):
    studentId: Any

    @field_validator("studentId")
    @classmethod
    def validate_student_id(cls, value: Any) -> int:
        num = _validate_strict_int(value, "studentId")
        if num <= 0 or num > MAX_INT32:
            raise ValueError("studentId must be a positive integer greater than 0.")
        return num


class StudentUpdate(StudentBase):
    pass
