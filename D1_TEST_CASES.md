# D1 Required Test Cases

This checklist is for the live demonstration using the documented local setup:

- React frontend: `http://localhost:5173`
- FastAPI backend: `http://localhost:8000`
- MongoDB `mongos`: `localhost:27017`

Run the cluster, backend, and frontend before Cases 1–8. Select a positive
`studentId` that is not already present; the examples below use `900001`.
Use the same ID for Cases 1, 2, 4, 5, and 7. Record the actual result and attach
screenshots or API/database output before marking each case as passed.

## Test cases

| # | Procedure | Expected result | Actual result / status |
|---|---|---|---|
| 1 | In the UI choose **Add Student** and create ID `900001`, name `D1 Test Student`, department `CS`, semester `5`, email `d1-test@example.edu`, CGPA `3.45`. Refresh the directory. Verify in `mongosh` with `db.getSiblingDB("UniversityDB").students.findOne({studentId: 900001})`. | API returns `201`; the new row appears in the UI and the document can be read from `UniversityDB.students` via `mongos`. | Fill in during the live run. |
| 2 | Submit another student using ID `900001`. | API returns `409 Conflict`; the UI shows a duplicate-ID error; the original record remains unchanged. | Fill in during the live run. |
| 3 | Search for `D1 Test Student` and select department `CS`. Then change the department filter to a department that does not match the record. | The first filter returns the matching record; the second does not. The table and result count update. | Fill in during the live run. |
| 4 | Click **View** for ID `900001`. | The detail drawer displays the record returned by `GET /api/students/900001`. | Fill in during the live run. |
| 5 | Edit ID `900001`, change department to `SE` and CGPA to `3.82`, save, then refresh the page and inspect the record again in the UI and database. | API returns `200`; department and CGPA remain `SE` and `3.82` after reload and are persisted in MongoDB. | Fill in during the live run. |
| 6 | In the UI form enter semester `9` and CGPA `4.5`. Confirm the client-side validation. Then send the invalid request directly to the API to verify server-side validation (command below). | The UI prevents invalid submission, and the API independently returns `400` with validation details. No invalid record is created. | Fill in during the live run. |
| 7 | Choose **Delete** for ID `900001`, confirm in the dialog, then refresh the directory and check MongoDB. | The confirmation dialog is shown; after confirmation the API returns `200`, the row disappears, and the document is absent from MongoDB. | Fill in during the live run. |
| 8 | Request a student ID confirmed not to exist, for example `999999999`. | API returns `404 Not Found` with a clear error; the application remains usable. | Fill in during the live run. |
| 9 | In the PowerShell window running `mongos`, press `Ctrl+C`. Refresh the UI or call the health endpoint. Restart `mongos` using the command below, then refresh/retry. Do not stop a shard or config server for this test. | While stopped, the UI shows the API/router offline state and API returns a clean `500` JSON error. After restarting `mongos`, health returns `200` and CRUD works again without restarting the backend. | Fill in during the live run. |

## Direct API commands

Run from PowerShell while FastAPI is running. Case 6 exercises backend validation
directly rather than relying only on browser-side checks:

```powershell
$invalid = @{
  studentId = 900001
  name = "D1 Test Student"
  department = "CS"
  semester = 9
  email = "d1-test@example.edu"
  cgpa = 4.5
} | ConvertTo-Json

try {
  Invoke-RestMethod -Method Post `
    -Uri http://localhost:8000/api/students `
    -ContentType "application/json" `
    -Body $invalid
} catch {
  $_.Exception.Response.StatusCode
  $_.ErrorDetails.Message
}
```

Confirm the example ID is not in use before starting:

```powershell
mongosh --host localhost --port 27017 --eval 'db.getSiblingDB("UniversityDB").students.findOne({studentId: 900001})'
```

If it exists, choose another unused positive ID and substitute it in all test
steps and commands. To verify the record after creation or update:

```powershell
mongosh --host localhost --port 27017 --eval 'db.getSiblingDB("UniversityDB").students.findOne({studentId: 900001})'
```

For Case 9, restore the router in the same PowerShell window (or an equivalent
one) after stopping it:

```powershell
mongos --configdb cfgRS/localhost:27019,localhost:27020,localhost:27021 --port 27017 --bind_ip localhost
```

## Automated API contract tests

The backend unittest suite covers the API behavior for the nine cases using an
in-memory test collection. It does not write to the real database or stop the
real `mongos` process; complete the live checklist above for UI, persistence,
and real cluster recovery evidence.

From the `backend` directory:

```powershell
pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
```
