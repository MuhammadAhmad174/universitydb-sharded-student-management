import re
import sys
import unittest
from copy import deepcopy
from datetime import datetime
from io import StringIO
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient
from pymongo.errors import PyMongoError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import main
from app.controllers import student_controller


def student(student_id: int, name: str, department: str) -> dict:
    return {
        "studentId": student_id,
        "name": name,
        "department": department,
        "semester": 3,
        "email": f"student{student_id}@example.edu",
        "cgpa": 3.25,
    }


class FakeCursor:
    def __init__(self, documents: list[dict]):
        self.documents = documents
        self.offset = 0
        self.limit_value: int | None = None

    def sort(self, _field: str, _direction: int):
        self.documents.sort(key=lambda document: document["studentId"])
        return self

    def skip(self, offset: int):
        self.offset = offset
        return self

    def limit(self, limit: int):
        self.limit_value = limit
        return self

    async def to_list(self, length: int | None = None) -> list[dict]:
        end = self.offset + (self.limit_value or length or len(self.documents))
        return deepcopy(self.documents[self.offset:end])


class FakeCollection:
    def __init__(self):
        self.documents = {
            100: student(100, "Alice Smith", "CS"),
            101: student(101, "Alice Jones", "SE"),
            102: student(102, "Bob Smith", "CS"),
        }
        self.unavailable = False

    def _ensure_available(self) -> None:
        if self.unavailable:
            raise PyMongoError("simulated mongos outage")

    def _matches(self, document: dict, query: dict) -> bool:
        for field, expected in query.items():
            actual = document.get(field)
            if isinstance(expected, dict) and "$regex" in expected:
                flags = re.IGNORECASE if expected.get("$options") == "i" else 0
                if re.search(expected["$regex"], actual or "", flags) is None:
                    return False
            elif actual != expected:
                return False
        return True

    def find(self, query: dict, _projection: dict) -> FakeCursor:
        self._ensure_available()
        matches = [
            document
            for document in self.documents.values()
            if self._matches(document, query)
        ]
        return FakeCursor(matches)

    async def count_documents(self, query: dict) -> int:
        self._ensure_available()
        return sum(self._matches(document, query) for document in self.documents.values())

    async def distinct(self, field: str) -> list[str]:
        self._ensure_available()
        return sorted({document[field] for document in self.documents.values()})

    async def find_one(self, query: dict, _projection: dict | None = None) -> dict | None:
        self._ensure_available()
        for document in self.documents.values():
            if self._matches(document, query):
                return deepcopy(document)
        return None

    async def insert_one(self, document: dict) -> None:
        self._ensure_available()
        self.documents[document["studentId"]] = deepcopy(document)

    async def find_one_and_update(
        self,
        query: dict,
        update: dict,
        **_options,
    ) -> dict | None:
        self._ensure_available()
        document = await self.find_one(query)
        if document is None:
            return None
        document.update(update["$set"])
        self.documents[document["studentId"]] = document
        return deepcopy(document)

    async def delete_one(self, query: dict) -> SimpleNamespace:
        self._ensure_available()
        document = await self.find_one(query)
        if document is None:
            return SimpleNamespace(deleted_count=0)
        del self.documents[document["studentId"]]
        return SimpleNamespace(deleted_count=1)


class FakeMongoClient:
    def __init__(self, collection: FakeCollection):
        self.collection = collection

    def __getitem__(self, _database_name: str):
        return self

    async def command(self, command: str) -> dict:
        if self.collection.unavailable:
            raise PyMongoError("simulated mongos outage")
        if command == "hello":
            return {"msg": "isdbgrid"}
        return {"ok": 1}


class StudentApiTests(unittest.TestCase):
    def setUp(self):
        self.collection = FakeCollection()
        self.mongo_client = FakeMongoClient(self.collection)
        self.collection_patch = patch.object(
            student_controller,
            "get_students_collection",
            return_value=self.collection,
        )
        self.client_patch = patch.object(
            student_controller,
            "get_client",
            return_value=self.mongo_client,
        )
        self.reset_patch = patch.object(student_controller, "reset_client")
        self.collection_patch.start()
        self.client_patch.start()
        self.reset_patch.start()
        self.addCleanup(self.collection_patch.stop)
        self.addCleanup(self.client_patch.stop)
        self.addCleanup(self.reset_patch.stop)

        self.http = TestClient(main.app)
        self.http.__enter__()
        self.addCleanup(self.http.__exit__, None, None, None)

    def valid_student(self, student_id: int = 5001) -> dict:
        return {
            "studentId": student_id,
            "name": "D1 Test Student",
            "department": "CS",
            "semester": 5,
            "email": "d1-test@example.edu",
            "cgpa": 3.45,
        }

    def test_01_create_student_and_confirm_it_is_listed(self):
        response = self.http.post("/api/students", json=self.valid_student())
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["data"]["studentId"], 5001)

        listing = self.http.get("/api/students?name=D1%20Test&department=CS")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual([item["studentId"] for item in listing.json()["data"]], [5001])

    def test_02_duplicate_student_id_is_rejected(self):
        response = self.http.post(
            "/api/students",
            json=self.valid_student(student_id=100),
        )
        self.assertEqual(response.status_code, 409)

    def test_03_search_by_name_and_filter_by_department(self):
        response = self.http.get("/api/students?name=Alice&department=CS")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["studentId"] for item in response.json()["data"]], [100])

    def test_04_retrieve_student_by_id(self):
        response = self.http.get("/api/students/100")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["data"]["name"], "Alice Smith")

    def test_05_update_department_and_cgpa_is_persisted(self):
        payload = {
            "name": "Alice Smith",
            "department": "SE",
            "semester": 3,
            "email": "student100@example.edu",
            "cgpa": 3.82,
        }
        updated = self.http.put("/api/students/100", json=payload)
        self.assertEqual(updated.status_code, 200)

        retrieved = self.http.get("/api/students/100")
        self.assertEqual(retrieved.status_code, 200)
        self.assertEqual(retrieved.json()["data"]["department"], "SE")
        self.assertEqual(retrieved.json()["data"]["cgpa"], 3.82)

    def test_06_invalid_semester_and_cgpa_are_rejected(self):
        payload = self.valid_student()
        payload.update({"semester": 9, "cgpa": 4.5})
        response = self.http.post("/api/students", json=payload)

        self.assertEqual(response.status_code, 400)
        self.assertTrue(response.json()["details"])

    def test_07_delete_student(self):
        response = self.http.delete("/api/students/100")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.http.get("/api/students/100").status_code, 404)

    def test_08_missing_student_returns_404(self):
        response = self.http.get("/api/students/999999")
        self.assertEqual(response.status_code, 404)

    def test_09_simulated_mongos_outage_and_recovery(self):
        self.assertEqual(self.http.get("/api/health").status_code, 200)

        self.collection.unavailable = True
        unavailable = self.http.get("/api/health")
        self.assertEqual(unavailable.status_code, 500)
        self.assertIn("error", unavailable.json())

        self.collection.unavailable = False
        recovered = self.http.get("/api/health")
        self.assertEqual(recovered.status_code, 200)
        self.assertEqual(recovered.json()["isMongos"], True)


if __name__ == "__main__":
    output = StringIO()
    result = unittest.TextTestRunner(stream=output, verbosity=2).run(
        unittest.defaultTestLoader.loadTestsFromTestCase(StudentApiTests)
    )
    report = (
        f"UniversityDB API test results\n"
        f"Run at: {datetime.now().astimezone().isoformat(timespec='seconds')}\n\n"
        f"{output.getvalue()}"
    )
    results_path = Path(__file__).resolve().parents[1] / "test-results.txt"
    results_path.write_text(report, encoding="utf-8")
    print(report, end="")
    print(f"\nSaved test results to {results_path}")
    sys.exit(not result.wasSuccessful())
