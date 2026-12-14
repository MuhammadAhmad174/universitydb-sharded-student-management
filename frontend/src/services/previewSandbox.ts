import type {
  HealthResponse,
  Student,
  StudentDetailResponse,
  StudentsListResponse,
} from '../types';

const STORAGE_KEY = 'universitydb_preview_students_v1';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function deterministicCgpa(studentId: number): number {
  // Deterministic pseudo-random CGPA in [2.00, 4.00] matching the 1,000-student seed
  let x = (studentId * 2654435761) >>> 0;
  x = ((x ^ (x >>> 16)) * 2246822519) >>> 0;
  x = ((x ^ (x >>> 13)) * 3266489917) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  const normalized = (x & 0xffff) / 0xffff;
  return Number((2 + normalized * 2).toFixed(2));
}

function createInitialSeed(): Map<number, Student> {
  const map = new Map<number, Student>();
  for (let i = 1; i <= 1000; i++) {
    map.set(i, {
      studentId: i,
      name: `Student ${i}`,
      department: i % 2 === 0 ? 'CS' : 'SE',
      semester: (i % 8) + 1,
      email: `student${i}@example.edu`,
      cgpa: deterministicCgpa(i),
    });
  }
  return map;
}

let store: Map<number, Student> | null = null;

function getStore(): Map<number, Student> {
  if (store) {
    return store;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Student[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        store = new Map(parsed.map((s) => [s.studentId, s]));
        return store;
      }
    }
  } catch {
    // Ignore localStorage read/parse issues and fall back to fresh seed
  }

  store = createInitialSeed();
  persistStore(store);
  return store;
}

function persistStore(map: Map<number, Student>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(map.values())));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

function validateStudent(
  payload: Partial<Student>,
  requireStudentId: boolean,
): { valid: true; data: Omit<Student, 'studentId'> & { studentId?: number } } | { valid: false; errors: string[] } {
  const errors: string[] = [];

  let studentId: number | undefined;
  if (requireStudentId) {
    const numericId = Number(payload.studentId);
    if (!Number.isInteger(numericId) || numericId <= 0 || numericId > 2147483647) {
      errors.push('studentId must be a positive integer greater than 0.');
    } else {
      studentId = numericId;
    }
  }

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!name) {
    errors.push('name is required and must be a non-empty string.');
  } else if (name.length > 120) {
    errors.push('name must be 120 characters or fewer.');
  }

  const department = typeof payload.department === 'string' ? payload.department.trim() : '';
  if (!department) {
    errors.push('department is required and must be a non-empty string.');
  } else if (department.length > 60) {
    errors.push('department must be 60 characters or fewer.');
  }

  const semester = Number(payload.semester);
  if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
    errors.push('semester must be an integer between 1 and 8 inclusive.');
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!EMAIL_REGEX.test(email)) {
    errors.push('email must be a valid email address (e.g., student@example.edu).');
  } else if (email.length > 160) {
    errors.push('email must be 160 characters or fewer.');
  }

  const cgpa = Number(payload.cgpa);
  if (!Number.isFinite(cgpa) || cgpa < 0 || cgpa > 4) {
    errors.push('cgpa must be a numeric value between 0.00 and 4.00 inclusive.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      ...(studentId !== undefined ? { studentId } : {}),
      name,
      department,
      semester,
      email,
      cgpa: Number(cgpa.toFixed(2)),
    },
  };
}

export class SandboxError extends Error {
  status: number;
  details?: string[];

  constructor(status: number, message: string, details?: string[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function sandboxHealth(): HealthResponse {
  const map = getStore();
  return {
    status: 'ok',
    mode: 'preview-sandbox',
    router: 'browser-sandbox (localStorage)',
    isMongos: true,
    database: 'UniversityDB',
    collection: 'students',
    totalStudents: map.size,
    timestamp: new Date().toISOString(),
  };
}

export function sandboxListStudents(params: {
  name?: string;
  department?: string;
  page?: number;
  limit?: number;
}): StudentsListResponse {
  const map = getStore();
  const all = Array.from(map.values()).sort((a, b) => a.studentId - b.studentId);
  const departments = Array.from(new Set(all.map((s) => s.department))).sort();

  const nameQuery = params.name?.trim().toLowerCase() || '';
  const deptQuery = params.department?.trim() || '';

  const filtered = all.filter((s) => {
    if (deptQuery && s.department !== deptQuery) return false;
    if (nameQuery) {
      const idMatch = String(s.studentId).includes(nameQuery);
      const nameMatch = s.name.toLowerCase().includes(nameQuery);
      const emailMatch = s.email.toLowerCase().includes(nameQuery);
      if (!idMatch && !nameMatch && !emailMatch) return false;
    }
    return true;
  });

  const limit = Math.min(Math.max(params.limit || 10, 1), 100);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(Math.max(params.page || 1, 1), totalPages);
  const start = (page - 1) * limit;

  return {
    data: filtered.slice(start, start + limit),
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
    departments,
  };
}

export function sandboxGetStudent(studentId: number | string): StudentDetailResponse {
  const id = Number(studentId);
  const student = getStore().get(id);
  if (!student) {
    throw new SandboxError(404, `Student with studentId ${studentId} was not found.`);
  }
  return { data: { ...student } };
}

export function sandboxCreateStudent(payload: Student): { message: string; data: Student } {
  const check = validateStudent(payload, true);
  if (!check.valid) {
    throw new SandboxError(
      400,
      'Validation failed. Please review the submitted student fields.',
      check.errors,
    );
  }

  const map = getStore();
  const id = check.data.studentId!;
  if (map.has(id)) {
    throw new SandboxError(409, `A student with studentId ${id} already exists.`);
  }

  const created: Student = {
    studentId: id,
    name: check.data.name,
    department: check.data.department,
    semester: check.data.semester,
    email: check.data.email,
    cgpa: check.data.cgpa,
  };
  map.set(id, created);
  persistStore(map);

  return {
    message: 'Student created successfully',
    data: { ...created },
  };
}

export function sandboxUpdateStudent(
  studentId: number,
  payload: Omit<Student, 'studentId'>,
): { message: string; data: Student } {
  const map = getStore();
  if (!map.has(studentId)) {
    throw new SandboxError(404, `Student with studentId ${studentId} was not found.`);
  }

  const check = validateStudent(payload, false);
  if (!check.valid) {
    throw new SandboxError(
      400,
      'Validation failed. Please review the submitted student fields.',
      check.errors,
    );
  }

  const updated: Student = {
    studentId,
    name: check.data.name,
    department: check.data.department,
    semester: check.data.semester,
    email: check.data.email,
    cgpa: check.data.cgpa,
  };
  map.set(studentId, updated);
  persistStore(map);

  return {
    message: 'Student updated successfully',
    data: { ...updated },
  };
}

export function sandboxDeleteStudent(studentId: number): { message: string; studentId: number } {
  const map = getStore();
  if (!map.has(studentId)) {
    throw new SandboxError(404, `Student with studentId ${studentId} was not found.`);
  }
  map.delete(studentId);
  persistStore(map);

  return {
    message: `Student #${studentId} deleted successfully`,
    studentId,
  };
}
