# UniversityDB API Test Results

Run at: 2026-12-13T03:02:38+05:00

| # | Test case | Result |
|---:|---|---|
| 1 | Create student and confirm it is listed | **PASS** |
| 2 | Duplicate student id is rejected | **PASS** |
| 3 | Search by name and filter by department | **PASS** |
| 4 | Retrieve student by id | **PASS** |
| 5 | Update department and cgpa is persisted | **PASS** |
| 6 | Invalid semester and cgpa are rejected | **PASS** |
| 7 | Delete student | **PASS** |
| 8 | Missing student returns 404 | **PASS** |
| 9 | Simulated mongos outage and recovery | **PASS** |

**Summary:** 9/9 passed; 0 failed or errored.
