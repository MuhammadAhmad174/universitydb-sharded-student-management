import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { PaginationMeta, Student } from '../types';

interface StudentDirectoryProps {
  students: Student[];
  pagination: PaginationMeta;
  departments: string[];
  loading: boolean;
  error: string | null;
  searchInput: string;
  departmentFilter: string;
  onSearchChange: (val: string) => void;
  onDepartmentChange: (val: string) => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  onClearFilters: () => void;
  onRefresh: () => void;
  onAddClick: () => void;
  onViewStudent: (studentId: number) => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
}

export default function StudentDirectory({
  students,
  pagination,
  departments,
  loading,
  error,
  searchInput,
  departmentFilter,
  onSearchChange,
  onDepartmentChange,
  onPageChange,
  onLimitChange,
  onClearFilters,
  onRefresh,
  onAddClick,
  onViewStudent,
  onEditStudent,
  onDeleteStudent,
}: StudentDirectoryProps) {
  const hasActiveFilters = Boolean(searchInput.trim() || departmentFilter);
  const startIndex = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endIndex = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      {/* Page Title & Summary Strip */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Student Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Query, create, inspect, update, and delete student records routed through{' '}
            <span className="font-mono text-xs text-slate-800">mongos</span> across{' '}
            <span className="font-mono text-xs text-slate-800">UniversityDB.students</span>.
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm text-slate-600">
          <div>
            <span className="block text-xs text-slate-500">Matching Records</span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {pagination.total.toLocaleString()}
            </span>
          </div>
          <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <span className="block text-xs text-slate-500">Current Page</span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {pagination.page} / {pagination.totalPages}
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search students by name (scatter-gather query)..."
                aria-label="Search students by name"
                className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="dept-filter" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                Department
              </label>
              <select
                id="dept-filter"
                value={departmentFilter}
                onChange={(e) => onDepartmentChange(e.target.value)}
                className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                <option value="">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="h-10 rounded-md px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Reset Filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="page-size" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Rows
            </label>
            <select
              id="page-size"
              value={pagination.limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="h-10 rounded-md border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Reload student records"
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th scope="col" className="py-3 pl-4 pr-3 font-medium whitespace-nowrap">
                  Student ID
                </th>
                <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">
                  Full Name
                </th>
                <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">
                  Department
                </th>
                <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">
                  Semester
                </th>
                <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">
                  Email Address
                </th>
                <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">
                  CGPA
                </th>
                <th scope="col" className="py-3 pl-3 pr-4 text-right font-medium whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 text-sm">
              {loading ? (
                Array.from({ length: Math.min(pagination.limit, 10) }).map((_, idx) => (
                  <tr key={idx} className="h-11">
                    <td className="py-2.5 pl-4 pr-3">
                      <div className="h-4 w-12 animate-pulse rounded bg-slate-200" />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="h-4 w-14 animate-pulse rounded bg-slate-200" />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="ml-auto h-4 w-8 animate-pulse rounded bg-slate-200" />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="ml-auto h-4 w-10 animate-pulse rounded bg-slate-200" />
                    </td>
                    <td className="py-2.5 pl-3 pr-4 text-right">
                      <div className="ml-auto h-4 w-24 animate-pulse rounded bg-slate-200" />
                    </td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <p className="text-sm font-medium text-red-700">{error}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Ensure the backend API and MongoDB mongos router are running, then retry.
                    </p>
                    <button
                      type="button"
                      onClick={onRefresh}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry Request
                    </button>
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-14 text-center">
                    <p className="text-sm font-medium text-slate-900">No student records found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {hasActiveFilters
                        ? 'Try clearing or adjusting your name search and department filter.'
                        : 'Add a student record or run the 1,000-record seed command in mongosh.'}
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2">
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={onClearFilters}
                          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Clear Filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onAddClick}
                        className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add First Student
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr
                    key={student.studentId}
                    className="group h-11 transition-colors hover:bg-slate-50/90"
                  >
                    <td className="py-2.5 pl-4 pr-3 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {student.studentId}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onViewStudent(student.studentId)}
                        className="text-left hover:text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
                      >
                        {student.name}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                      {student.department}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {student.semester}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                      {student.email}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {student.cgpa.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onViewStudent(student.studentId)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          aria-label={`View details for ${student.name}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditStudent(student)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-blue-700 transition-colors"
                          aria-label={`Edit ${student.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(student)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors"
                          aria-label={`Delete ${student.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-600 tabular-nums">
            Showing <span className="font-medium text-slate-900">{startIndex}</span> to{' '}
            <span className="font-medium text-slate-900">{endIndex}</span> of{' '}
            <span className="font-medium text-slate-900">{pagination.total.toLocaleString()}</span>{' '}
            students
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <span className="px-2 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={loading || pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
