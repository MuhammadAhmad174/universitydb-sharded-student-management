import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Pencil, Trash2, X } from 'lucide-react';
import type { Student, StudentFormValues } from '../types';

interface StudentFormModalProps {
  mode: 'create' | 'edit';
  initialStudent?: Student | null;
  submitting: boolean;
  serverErrors: string[];
  onClose: () => void;
  onSubmit: (values: StudentFormValues) => void;
}

export function StudentFormModal({
  mode,
  initialStudent,
  submitting,
  serverErrors,
  onClose,
  onSubmit,
}: StudentFormModalProps) {
  const [form, setForm] = useState<StudentFormValues>({
    studentId: initialStudent ? String(initialStudent.studentId) : '',
    name: initialStudent?.name ?? '',
    department: initialStudent?.department ?? 'CS',
    semester: initialStudent ? String(initialStudent.semester) : '1',
    email: initialStudent?.email ?? '',
    cgpa: initialStudent ? String(initialStudent.cgpa) : '3.25',
  });
  const [clientErrors, setClientErrors] = useState<string[]>([]);

  useEffect(() => {
    setForm({
      studentId: initialStudent ? String(initialStudent.studentId) : '',
      name: initialStudent?.name ?? '',
      department: initialStudent?.department ?? 'CS',
      semester: initialStudent ? String(initialStudent.semester) : '1',
      email: initialStudent?.email ?? '',
      cgpa: initialStudent ? String(initialStudent.cgpa) : '3.25',
    });
    setClientErrors([]);
  }, [initialStudent, mode]);

  const validateLocally = (): string[] => {
    const errs: string[] = [];
    if (mode === 'create') {
      const idNum = Number(form.studentId);
      if (!/^[1-9]\d*$/.test(form.studentId.trim()) || !Number.isInteger(idNum) || idNum <= 0) {
        errs.push('Student ID must be a positive integer greater than 0.');
      }
    }
    if (!form.name.trim()) {
      errs.push('Name is required.');
    }
    if (!form.department.trim()) {
      errs.push('Department is required.');
    }
    const semNum = Number(form.semester);
    if (!/^\d+$/.test(form.semester.trim()) || !Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
      errs.push('Semester must be an integer between 1 and 8.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      errs.push('Please enter a valid email address.');
    }
    const cgpaNum = Number(form.cgpa);
    if (form.cgpa.trim() === '' || !Number.isFinite(cgpaNum) || cgpaNum < 0 || cgpaNum > 4) {
      errs.push('CGPA must be a number between 0.00 and 4.00.');
    }
    return errs;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateLocally();
    if (errs.length > 0) {
      setClientErrors(errs);
      return;
    }
    setClientErrors([]);
    onSubmit(form);
  };

  const allErrors = [...clientErrors, ...serverErrors];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-form-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="student-form-title" className="text-lg font-semibold text-slate-900">
              {mode === 'create' ? 'Add Student Record' : `Edit Student #${initialStudent?.studentId}`}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {mode === 'create'
                ? 'Validated on the backend and hashed by studentId across shards.'
                : 'studentId is the immutable hashed shard key; update academic profile fields below.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close form modal"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5" noValidate>
          {allErrors.length > 0 && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
                Please fix the following issues
              </div>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                {allErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="field-studentId" className="block text-xs font-medium text-slate-700">
                Student ID
              </label>
              <input
                id="field-studentId"
                type="number"
                min={1}
                step={1}
                disabled={mode === 'edit' || submitting}
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                placeholder="e.g. 1001"
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="field-department" className="block text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                id="field-department"
                type="text"
                list="department-suggestions"
                disabled={submitting}
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="CS, SE, AI, DS..."
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
              <datalist id="department-suggestions">
                <option value="CS" />
                <option value="SE" />
                <option value="AI" />
                <option value="DS" />
                <option value="EE" />
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="field-name" className="block text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="field-name"
              type="text"
              disabled={submitting}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Ali Khan"
              className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <label htmlFor="field-email" className="block text-xs font-medium text-slate-700">
              University Email
            </label>
            <input
              id="field-email"
              type="email"
              disabled={submitting}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="e.g. ali@example.edu"
              className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="field-semester" className="block text-xs font-medium text-slate-700">
                Semester (1–8)
              </label>
              <input
                id="field-semester"
                type="number"
                min={1}
                max={8}
                step={1}
                disabled={submitting}
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>

            <div>
              <label htmlFor="field-cgpa" className="block text-xs font-medium text-slate-700">
                CGPA (0.00–4.00)
              </label>
              <input
                id="field-cgpa"
                type="number"
                min={0}
                max={4}
                step={0.01}
                disabled={submitting}
                value={form.cgpa}
                onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-10 rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-blue-700 px-5 text-xs font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {mode === 'create'
                ? submitting
                  ? 'Creating...'
                  : 'Create Student'
                : submitting
                  ? 'Saving...'
                  : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface StudentDetailDrawerProps {
  loading: boolean;
  student: Student | null;
  error: string | null;
  onClose: () => void;
  onEdit: (student: Student) => void;
  onDelete: (student: Student) => void;
}

export function StudentDetailDrawer({
  loading,
  student,
  error,
  onClose,
  onEdit,
  onDelete,
}: StudentDetailDrawerProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-detail-title"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="student-detail-title" className="text-base font-semibold text-slate-900">
            Student Record Details
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail panel"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
              Loading student details...
            </div>
          ) : error ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          ) : student ? (
            <div className="space-y-6">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  studentId #{student.studentId}
                </p>
                <h3 className="mt-1 text-xl font-semibold text-slate-900">{student.name}</h3>
                <p className="mt-1 text-sm text-slate-600">{student.email}</p>
              </div>

              <dl className="divide-y divide-slate-200 border-y border-slate-200 text-sm">
                <div className="flex items-center justify-between py-3">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-medium text-slate-900">{student.department}</dd>
                </div>
                <div className="flex items-center justify-between py-3">
                  <dt className="text-slate-500">Semester</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    Semester {student.semester} of 8
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3">
                  <dt className="text-slate-500">Cumulative GPA</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {student.cgpa.toFixed(2)} / 4.00
                  </dd>
                </div>
              </dl>

              <div>
                <p className="text-xs font-medium text-slate-500">Document JSON</p>
                <pre className="mt-2 overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
                  {JSON.stringify(student, null, 2)}
                </pre>
              </div>
            </div>
          ) : null}
        </div>

        {student && !loading && (
          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4">
            <button
              type="button"
              onClick={() => onDelete(student)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
            <button
              type="button"
              onClick={() => onEdit(student)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Student
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface DeleteConfirmModalProps {
  student: Student;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  student,
  deleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
        <h2 id="delete-modal-title" className="text-base font-semibold text-slate-900">
          Delete Student Record?
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          This will permanently remove{' '}
          <span className="font-semibold text-slate-900">{student.name}</span> (
          <span className="font-mono text-xs text-slate-800">studentId: {student.studentId}</span>)
          from <span className="font-mono text-xs text-slate-800">UniversityDB.students</span>. This
          action cannot be undone.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="h-9 rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-red-600 px-4 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {deleting ? 'Deleting...' : 'Confirm Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
