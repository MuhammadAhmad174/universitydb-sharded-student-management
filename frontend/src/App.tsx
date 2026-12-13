import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  X,
  XCircle,
} from 'lucide-react';
import StudentDirectory from './components/StudentDirectory';
import {
  DeleteConfirmModal,
  StudentDetailDrawer,
  StudentFormModal,
} from './components/StudentModals';
import {
  ApiRequestError,
  createStudent,
  deleteStudent,
  fetchHealth,
  fetchStudentById,
  fetchStudents,
  updateStudent,
} from './services/api';
import type {
  BannerMessage,
  HealthResponse,
  PaginationMeta,
  Student,
  StudentFormValues,
} from './types';

export default function App() {
  // Health indicator state (GET /api/health)
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthState, setHealthState] = useState<'checking' | 'online' | 'offline'>('checking');
  const [healthError, setHealthError] = useState<string | null>(null);

  // Notification banner
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  // Directory query state
  const [students, setStudents] = useState<Student[]>([]);
  const [departments, setDepartments] = useState<string[]>(['CS', 'SE']);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  // Modal & drawer states
  const [formModal, setFormModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    student: Student | null;
  }>({ open: false, mode: 'create', student: null });
  const [submittingForm, setSubmittingForm] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const [detailDrawer, setDetailDrawer] = useState<{
    open: boolean;
    loading: boolean;
    student: Student | null;
    error: string | null;
  }>({ open: false, loading: false, student: null, error: null });

  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  const showBanner = useCallback(
    (type: BannerMessage['type'], title: string, details?: string[]) => {
      setBanner({ id: Date.now(), type, title, details });
    },
    [],
  );

  // Debounce search input
  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 240);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  // Health check
  const checkApiHealth = useCallback(async () => {
    setHealthState('checking');
    try {
      const res = await fetchHealth();
      setHealth(res);
      setHealthState('online');
      setHealthError(null);
    } catch (err) {
      setHealth(null);
      setHealthState('offline');
      setHealthError(
        err instanceof ApiRequestError ? err.message : 'Backend API or mongos router is offline.',
      );
    }
  }, []);

  // Load student directory
  const loadStudents = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await fetchStudents({
        name: debouncedSearch,
        department: departmentFilter,
        page,
        limit,
      });
      setStudents(res.data);
      setPagination(res.pagination);
      if (res.departments.length > 0) {
        setDepartments(res.departments);
      }
    } catch (err) {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Unable to load students from the backend API.';
      setListError(msg);
      setStudents([]);
    } finally {
      setLoadingList(false);
    }
  }, [debouncedSearch, departmentFilter, page, limit]);

  useEffect(() => {
    void checkApiHealth();
  }, [checkApiHealth]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  // Handlers
  const openCreateModal = () => {
    setFormErrors([]);
    setFormModal({ open: true, mode: 'create', student: null });
  };

  const openEditModal = (student: Student) => {
    setDetailDrawer((prev) => ({ ...prev, open: false }));
    setFormErrors([]);
    setFormModal({ open: true, mode: 'edit', student });
  };

  const handleViewStudent = async (studentId: number) => {
    setDetailDrawer({ open: true, loading: true, student: null, error: null });
    try {
      const res = await fetchStudentById(studentId);
      setDetailDrawer({
        open: true,
        loading: false,
        student: res.data,
        error: null,
      });
    } catch (err) {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Unable to fetch student details.';
      setDetailDrawer({ open: true, loading: false, student: null, error: msg });
      showBanner('error', msg);
    }
  };

  const handleFormSubmit = async (values: StudentFormValues) => {
    setSubmittingForm(true);
    setFormErrors([]);

    try {
      if (formModal.mode === 'create') {
        const res = await createStudent({
          studentId: Number(values.studentId),
          name: values.name.trim(),
          department: values.department.trim(),
          semester: Number(values.semester),
          email: values.email.trim(),
          cgpa: Number(values.cgpa),
        });
        setFormModal({ open: false, mode: 'create', student: null });
        showBanner(
          'success',
          `${res.message} (${res.data.name}, ID #${res.data.studentId})`,
        );
      } else if (formModal.student) {
        const res = await updateStudent(formModal.student.studentId, {
          name: values.name.trim(),
          department: values.department.trim(),
          semester: Number(values.semester),
          email: values.email.trim(),
          cgpa: Number(values.cgpa),
        });
        setFormModal({ open: false, mode: 'edit', student: null });
        showBanner(
          'success',
          `${res.message} (${res.data.name}, ID #${res.data.studentId})`,
        );
      }
      await Promise.all([loadStudents(), checkApiHealth()]);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormErrors(err.details && err.details.length > 0 ? err.details : [err.message]);
        showBanner('error', err.message, err.details);
      } else {
        setFormErrors(['An unexpected error occurred while saving the student record.']);
        showBanner('error', 'An unexpected error occurred while saving the student record.');
      }
    } finally {
      setSubmittingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteStudent(deleteTarget.studentId);
      setDeleteTarget(null);
      setDetailDrawer((prev) => ({ ...prev, open: false }));
      showBanner('success', res.message);

      if (students.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await loadStudents();
      }
      await checkApiHealth();
    } catch (err) {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to delete student record.';
      showBanner('error', msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Application Header & Health Status Indicator */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            UniversityDB
          </span>

          <div className="flex items-center gap-5 shrink-0">
            <button
              type="button"
              onClick={() => void checkApiHealth()}
              title={
                healthState === 'online'
                  ? `Connected via ${health?.router}. Click to re-check GET /api/health.`
                  : healthError || 'Click to retry GET /api/health.'
              }
              className="inline-flex items-center gap-1.5 text-xs font-medium transition-colors hover:underline whitespace-nowrap shrink-0"
            >
              {healthState === 'online' && health?.mode === 'mongodb' && (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="text-emerald-800">mongos Online</span>
                  <span aria-hidden="true" className="hidden sm:inline text-slate-300">
                    ·
                  </span>
                  <span className="hidden sm:inline font-mono text-slate-500">{health.router}</span>
                </>
              )}
              {healthState === 'online' && health?.mode === 'preview-sandbox' && (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                  <span className="text-amber-800">Preview Sandbox</span>
                  <span aria-hidden="true" className="hidden sm:inline text-slate-300">
                    ·
                  </span>
                  <span className="hidden sm:inline font-mono text-slate-500">
                    {health.totalStudents.toLocaleString()} records
                  </span>
                </>
              )}
              {healthState === 'offline' && (
                <>
                  <XCircle className="h-3.5 w-3.5 text-red-700" />
                  <span className="text-red-700">API / mongos Offline</span>
                </>
              )}
              {healthState === 'checking' && (
                <span className="text-slate-500">Checking /api/health...</span>
              )}
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Student
            </button>
          </div>
        </div>
      </header>

      {/* Dedicated Notification Banner */}
      {banner && (
        <div className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6 lg:px-8">
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`mx-auto flex max-w-6xl items-start justify-between gap-4 rounded-md border px-4 py-3 text-xs ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                : 'border-red-200 bg-red-50/80 text-red-900'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              )}
              <div>
                <p className="font-medium">{banner.title}</p>
                {banner.details && banner.details.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {banner.details.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Student Directory Workspace */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <StudentDirectory
          students={students}
          pagination={pagination}
          departments={departments}
          loading={loadingList}
          error={listError}
          searchInput={searchInput}
          departmentFilter={departmentFilter}
          onSearchChange={setSearchInput}
          onDepartmentChange={(val) => {
            setDepartmentFilter(val);
            setPage(1);
          }}
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          onClearFilters={() => {
            setSearchInput('');
            setDebouncedSearch('');
            setDepartmentFilter('');
            setPage(1);
          }}
          onRefresh={() => {
            void loadStudents();
            void checkApiHealth();
          }}
          onAddClick={openCreateModal}
          onViewStudent={handleViewStudent}
          onEditStudent={openEditModal}
          onDeleteStudent={setDeleteTarget}
        />
      </main>

      {/* Add / Edit Student Modal */}
      {formModal.open && (
        <StudentFormModal
          mode={formModal.mode}
          initialStudent={formModal.student}
          submitting={submittingForm}
          serverErrors={formErrors}
          onClose={() => !submittingForm && setFormModal({ open: false, mode: 'create', student: null })}
          onSubmit={handleFormSubmit}
        />
      )}

      {/* Inspect Student Details Drawer */}
      {detailDrawer.open && (
        <StudentDetailDrawer
          loading={detailDrawer.loading}
          student={detailDrawer.student}
          error={detailDrawer.error}
          onClose={() => setDetailDrawer((prev) => ({ ...prev, open: false }))}
          onEdit={openEditModal}
          onDelete={(st) => setDeleteTarget(st)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <DeleteConfirmModal
          student={deleteTarget}
          deleting={deleting}
          onCancel={() => !deleting && setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
