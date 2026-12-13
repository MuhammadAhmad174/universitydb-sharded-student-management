export interface Student {
  studentId: number;
  name: string;
  department: string;
  semester: number;
  email: string;
  cgpa: number;
}

export interface StudentFormValues {
  studentId: string;
  name: string;
  department: string;
  semester: string;
  email: string;
  cgpa: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface StudentsListResponse {
  data: Student[];
  pagination: PaginationMeta;
  departments: string[];
}

export interface StudentDetailResponse {
  data: Student;
}

export interface HealthResponse {
  status: 'ok';
  mode: 'mongodb' | 'preview-sandbox';
  router: string;
  isMongos: boolean;
  database: string;
  collection: string;
  totalStudents: number;
  timestamp: string;
}

export interface ApiErrorShape {
  status: number;
  message: string;
  details?: string[];
}

export interface BannerMessage {
  id: number;
  type: 'success' | 'error';
  title: string;
  details?: string[];
}
