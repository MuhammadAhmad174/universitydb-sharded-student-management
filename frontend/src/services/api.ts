import {
  SandboxError,
  sandboxCreateStudent,
  sandboxDeleteStudent,
  sandboxGetStudent,
  sandboxHealth,
  sandboxListStudents,
  sandboxUpdateStudent,
} from './previewSandbox';
import type {
  ApiErrorShape,
  HealthResponse,
  Student,
  StudentDetailResponse,
  StudentsListResponse,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const FORCE_SANDBOX = import.meta.env.VITE_PREVIEW_SANDBOX === 'true';

function shouldDefaultToBrowserSandbox(): boolean {
  if (FORCE_SANDBOX) {
    return true;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  const host = window.location.hostname;
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (isLocalHost) {
    return false;
  }
  // On cloud static hosts (Vercel, GitHub Pages, etc.), there is no local FastAPI/mongos.
  // Use browser Preview Sandbox unless VITE_API_BASE_URL points to a separate remote backend.
  if (!API_BASE) {
    return true;
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(API_BASE)) {
    return true;
  }
  if (API_BASE === window.location.origin) {
    return true;
  }
  return false;
}

let browserSandboxActive = shouldDefaultToBrowserSandbox();

function runSandbox<T>(fn: () => T): Promise<T> {
  try {
    return Promise.resolve(fn());
  } catch (err) {
    if (err instanceof SandboxError) {
      return Promise.reject(new ApiRequestError(err.status, err.message, err.details));
    }
    return Promise.reject(err);
  }
}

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

async function requestJson<T>(
  path: string,
  init: RequestInit | undefined,
  sandboxFallback: () => T,
): Promise<T> {
  if (browserSandboxActive) {
    return runSandbox(sandboxFallback);
  }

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
    if (!API_BASE) {
      browserSandboxActive = true;
      return runSandbox(sandboxFallback);
    }
    throw new ApiRequestError(
      0,
      'Could not reach the backend API server. Verify the backend is running and try again.',
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!API_BASE && (!isJson || response.status === 404)) {
    browserSandboxActive = true;
    return runSandbox(sandboxFallback);
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    if (!API_BASE) {
      browserSandboxActive = true;
      return runSandbox(sandboxFallback);
    }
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
  return requestJson<HealthResponse>('/api/health', undefined, () => sandboxHealth());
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
  return requestJson<StudentsListResponse>(
    `/api/students${queryStr ? `?${queryStr}` : ''}`,
    undefined,
    () => sandboxListStudents(params),
  );
}

export function fetchStudentById(studentId: number | string): Promise<StudentDetailResponse> {
  return requestJson<StudentDetailResponse>(
    `/api/students/${encodeURIComponent(String(studentId))}`,
    undefined,
    () => sandboxGetStudent(studentId),
  );
}

export function createStudent(payload: Student): Promise<{ message: string; data: Student }> {
  return requestJson(
    '/api/students',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    () => sandboxCreateStudent(payload),
  );
}

export function updateStudent(
  studentId: number,
  payload: Omit<Student, 'studentId'>,
): Promise<{ message: string; data: Student }> {
  return requestJson(
    `/api/students/${encodeURIComponent(String(studentId))}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    () => sandboxUpdateStudent(studentId, payload),
  );
}

export function deleteStudent(studentId: number): Promise<{ message: string; studentId: number }> {
  return requestJson(
    `/api/students/${encodeURIComponent(String(studentId))}`,
    {
      method: 'DELETE',
    },
    () => sandboxDeleteStudent(studentId),
  );
}
