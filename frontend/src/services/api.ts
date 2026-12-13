import type {
  ApiErrorShape,
  HealthResponse,
  Student,
  StudentDetailResponse,
  StudentsListResponse,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ApiRequestError extends Error implements ApiErrorShape {
  status: number;
  details?: string[];

  constructor(status: number, message: string, details?: string[]) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.details = details;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      ...init,
    });
  } catch {
    throw new ApiRequestError(
      0,
      'Could not reach the backend API server. Verify the backend is running and try again.',
    );
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }

  if (!response.ok) {
    const message =
      (body && typeof body.error === 'string' && body.error) ||
      `Request failed with HTTP status ${response.status}.`;
    const details =
      body && Array.isArray(body.details)
        ? body.details.filter((d): d is string => typeof d === 'string')
        : undefined;
    throw new ApiRequestError(response.status, message, details);
  }

  return body as T;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export function fetchStudents(params: {
  name?: string;
  department?: string;
  page?: number;
  limit?: number;
}): Promise<StudentsListResponse> {
  const qs = new URLSearchParams();
  if (params.name?.trim()) qs.set('name', params.name.trim());
  if (params.department?.trim()) qs.set('department', params.department.trim());
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const queryStr = qs.toString();
  return requestJson<StudentsListResponse>(`/api/students${queryStr ? `?${queryStr}` : ''}`);
}

export function fetchStudentById(studentId: number | string): Promise<StudentDetailResponse> {
  return requestJson<StudentDetailResponse>(`/api/students/${encodeURIComponent(String(studentId))}`);
}

export function createStudent(payload: Student): Promise<{ message: string; data: Student }> {
  return requestJson('/api/students', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateStudent(
  studentId: number,
  payload: Omit<Student, 'studentId'>,
): Promise<{ message: string; data: Student }> {
  return requestJson(`/api/students/${encodeURIComponent(String(studentId))}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteStudent(studentId: number): Promise<{ message: string; studentId: number }> {
  return requestJson(`/api/students/${encodeURIComponent(String(studentId))}`, {
    method: 'DELETE',
  });
}
