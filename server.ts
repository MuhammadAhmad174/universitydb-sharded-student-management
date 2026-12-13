import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { MongoClient } from 'mongodb';
import { createServer as createViteServer } from 'vite';

interface StudentRecord {
  studentId: number;
  name: string;
  department: string;
  semester: number;
  email: string;
  cgpa: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DATABASE_NAME = process.env.DATABASE_NAME || 'UniversityDB';
const COLLECTION_NAME = process.env.COLLECTION_NAME || 'students';
const ALLOW_PREVIEW_FALLBACK = process.env.ALLOW_PREVIEW_FALLBACK !== 'false';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

function getUriHost(uri: string): string {
  return uri.replace(/^mongodb(\+srv)?:\/\/([^@]+@)?/, '').split('/')[0] || 'localhost:27017';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function createInitialPreviewSeed(): Map<number, StudentRecord> {
  const map = new Map<number, StudentRecord>();
  for (let i = 1; i <= 1000; i++) {
    const hashVal = crypto.createHash('sha256').update(`cgpa-${i}`).digest().readUInt16BE(0);
    const cgpa = Number((2 + (hashVal / 65535) * 2).toFixed(2));
    map.set(i, {
      studentId: i,
      name: `Student ${i}`,
      department: i % 2 === 0 ? 'CS' : 'SE',
      semester: (i % 8) + 1,
      email: `student${i}@example.edu`,
      cgpa,
    });
  }
  return map;
}

const previewStudents = createInitialPreviewSeed();

let mongoClient: MongoClient | null = null;
let mongoMode: 'unknown' | 'mongodb' | 'preview' = 'unknown';

async function tryConnectMongo(): Promise<MongoClient | null> {
  if (mongoClient) {
    return mongoClient;
  }
  const candidate = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 1800,
    connectTimeoutMS: 1800,
    socketTimeoutMS: 8000,
    maxPoolSize: 20,
  });

  try {
    await candidate.connect();
    await candidate.db('admin').command({ ping: 1 });
    mongoClient = candidate;
    mongoMode = 'mongodb';
    return mongoClient;
  } catch {
    try {
      await candidate.close();
    } catch {
      // ignore close cleanup
    }
    if (ALLOW_PREVIEW_FALLBACK && mongoMode !== 'mongodb') {
      mongoMode = 'preview';
    }
    return null;
  }
}

async function resetMongoClient(): Promise<void> {
  if (mongoClient) {
    const old = mongoClient;
    mongoClient = null;
    try {
      await old.close();
    } catch {
      // ignore cleanup
    }
  }
}

function parseStudentIdParam(rawId: unknown): { valid: true; value: number } | { valid: false; error: string } {
  if (typeof rawId !== 'string' || !POSITIVE_INT_REGEX.test(rawId.trim())) {
    return { valid: false, error: 'studentId must be a positive integer greater than 0.' };
  }
  const parsed = Number(rawId.trim());
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > 2147483647) {
    return { valid: false, error: 'studentId must be a valid positive integer.' };
  }
  return { valid: true, value: parsed };
}

function validateStudentPayload(
  body: unknown,
  requireStudentId: boolean,
): { valid: true; data: Partial<StudentRecord> } | { valid: false; errors: string[] } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const record = body as Record<string, unknown>;
  const errors: string[] = [];
  const data: Partial<StudentRecord> = {};

  if (requireStudentId) {
    const rawId = record.studentId;
    const numericId =
      typeof rawId === 'number'
        ? rawId
        : typeof rawId === 'string' && POSITIVE_INT_REGEX.test(rawId.trim())
          ? Number(rawId.trim())
          : NaN;

    if (!Number.isInteger(numericId) || numericId <= 0 || numericId > 2147483647) {
      errors.push('studentId must be a positive integer greater than 0.');
    } else {
      data.studentId = numericId;
    }
  }

  if (typeof record.name !== 'string' || record.name.trim().length === 0) {
    errors.push('name is required and must be a non-empty string.');
  } else if (record.name.trim().length > 120) {
    errors.push('name must be 120 characters or fewer.');
  } else {
    data.name = record.name.trim();
  }

  if (typeof record.department !== 'string' || record.department.trim().length === 0) {
    errors.push('department is required and must be a non-empty string.');
  } else if (record.department.trim().length > 60) {
    errors.push('department must be 60 characters or fewer.');
  } else {
    data.department = record.department.trim();
  }

  const rawSemester = record.semester;
  const numericSemester =
    typeof rawSemester === 'number'
      ? rawSemester
      : typeof rawSemester === 'string' && /^-?\d+$/.test(rawSemester.trim())
        ? Number(rawSemester.trim())
        : NaN;

  if (!Number.isInteger(numericSemester) || numericSemester < 1 || numericSemester > 8) {
    errors.push('semester must be an integer between 1 and 8 inclusive.');
  } else {
    data.semester = numericSemester;
  }

  if (typeof record.email !== 'string' || !EMAIL_REGEX.test(record.email.trim())) {
    errors.push('email must be a valid email address (e.g., student@example.edu).');
  } else if (record.email.trim().length > 160) {
    errors.push('email must be 160 characters or fewer.');
  } else {
    data.email = record.email.trim().toLowerCase();
  }

  const rawCgpa = record.cgpa;
  const numericCgpa =
    typeof rawCgpa === 'number'
      ? rawCgpa
      : typeof rawCgpa === 'string' && rawCgpa.trim() !== ''
        ? Number(rawCgpa.trim())
        : NaN;

  if (!Number.isFinite(numericCgpa) || numericCgpa < 0 || numericCgpa > 4) {
    errors.push('cgpa must be a numeric value between 0.00 and 4.00 inclusive.');
  } else {
    data.cgpa = Number(numericCgpa.toFixed(2));
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, data };
}

function validateListQuery(query: Request['query']) {
  const errors: string[] = [];
  let page = 1;
  let limit = 10;

  if (query.page !== undefined && query.page !== '') {
    if (typeof query.page !== 'string' || !POSITIVE_INT_REGEX.test(query.page.trim())) {
      errors.push('page must be a positive integer.');
    } else {
      page = Number(query.page.trim());
    }
  }

  if (query.limit !== undefined && query.limit !== '') {
    if (typeof query.limit !== 'string' || !POSITIVE_INT_REGEX.test(query.limit.trim())) {
      errors.push('limit must be a positive integer between 1 and 100.');
    } else {
      limit = Number(query.limit.trim());
      if (limit > 100) {
        errors.push('limit cannot exceed 100 records per page.');
      }
    }
  }

  if (query.name !== undefined && typeof query.name !== 'string') {
    errors.push('name filter must be a string.');
  }
  if (query.department !== undefined && typeof query.department !== 'string') {
    errors.push('department filter must be a string.');
  }

  if (errors.length > 0) {
    return { valid: false as const, errors };
  }

  return {
    valid: true as const,
    params: {
      page,
      limit,
      name: typeof query.name === 'string' ? query.name.trim() : '',
      department: typeof query.department === 'string' ? query.department.trim() : '',
    },
  };
}

function serializeStudent(doc: StudentRecord): StudentRecord {
  return {
    studentId: doc.studentId,
    name: doc.name,
    department: doc.department,
    semester: doc.semester,
    email: doc.email,
    cgpa: doc.cgpa,
  };
}

async function resolveStorageMode(): Promise<'mongodb' | 'preview' | 'offline'> {
  const client = await tryConnectMongo();
  if (client) {
    return 'mongodb';
  }
  if (ALLOW_PREVIEW_FALLBACK && mongoMode !== 'mongodb') {
    return 'preview';
  }
  return 'offline';
}

function routerUnavailableResponse(res: Response) {
  return res.status(500).json({
    error:
      'Unable to reach the MongoDB mongos router at localhost:27017. Verify that mongos, cfgRS, and shard servers are running.',
  });
}

async function startServer() {
  await tryConnectMongo();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (
      err instanceof SyntaxError ||
      (typeof err === 'object' && err !== null && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed')
    ) {
      return res.status(400).json({ error: 'Malformed JSON in request body.' });
    }
    return next(err);
  });

  // 1. GET /api/health
  app.get('/api/health', async (_req: Request, res: Response) => {
    const mode = await resolveStorageMode();
    const routerHost = getUriHost(MONGODB_URI);

    if (mode === 'offline') {
      return routerUnavailableResponse(res);
    }

    if (mode === 'mongodb' && mongoClient) {
      try {
        const adminDb = mongoClient.db('admin');
        await adminDb.command({ ping: 1 });
        let isMongos = false;
        try {
          const hello = await adminDb.command({ hello: 1 });
          isMongos = hello.msg === 'isdbgrid';
        } catch {
          isMongos = false;
        }
        const totalStudents = await mongoClient
          .db(DATABASE_NAME)
          .collection(COLLECTION_NAME)
          .countDocuments();

        return res.status(200).json({
          status: 'ok',
          mode: 'mongodb',
          router: routerHost,
          isMongos,
          database: DATABASE_NAME,
          collection: COLLECTION_NAME,
          totalStudents,
          timestamp: new Date().toISOString(),
        });
      } catch {
        await resetMongoClient();
        return routerUnavailableResponse(res);
      }
    }

    return res.status(200).json({
      status: 'ok',
      mode: 'preview-sandbox',
      router: routerHost,
      isMongos: true,
      database: DATABASE_NAME,
      collection: COLLECTION_NAME,
      totalStudents: previewStudents.size,
      timestamp: new Date().toISOString(),
    });
  });

  // 2. GET /api/students
  app.get('/api/students', async (req: Request, res: Response) => {
    const queryCheck = validateListQuery(req.query);
    if (!queryCheck.valid) {
      return res.status(400).json({
        error: 'Invalid query parameters.',
        details: queryCheck.errors,
      });
    }

    const mode = await resolveStorageMode();
    if (mode === 'offline') {
      return routerUnavailableResponse(res);
    }

    const { page, limit, name, department } = queryCheck.params;

    if (mode === 'mongodb' && mongoClient) {
      try {
        const collection = mongoClient.db(DATABASE_NAME).collection<StudentRecord>(COLLECTION_NAME);
        const filter: Record<string, unknown> = {};
        if (name) {
          filter.name = { $regex: escapeRegex(name), $options: 'i' };
        }
        if (department) {
          filter.department = { $regex: `^${escapeRegex(department)}$`, $options: 'i' };
        }

        const skip = (page - 1) * limit;
        const [docs, total, departments] = await Promise.all([
          collection.find(filter, { projection: { _id: 0 } }).sort({ studentId: 1 }).skip(skip).limit(limit).toArray(),
          collection.countDocuments(filter),
          collection.distinct('department'),
        ]);

        return res.status(200).json({
          data: docs.map(serializeStudent),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          },
          departments: departments.filter((d): d is string => typeof d === 'string').sort(),
        });
      } catch {
        await resetMongoClient();
        return routerUnavailableResponse(res);
      }
    }

    const all = Array.from(previewStudents.values()).sort((a, b) => a.studentId - b.studentId);
    const deptSet = new Set(all.map((s) => s.department));
    const lowerName = name.toLowerCase();
    const lowerDept = department.toLowerCase();

    const filtered = all.filter((student) => {
      if (lowerName && !student.name.toLowerCase().includes(lowerName)) {
        return false;
      }
      if (lowerDept && student.department.toLowerCase() !== lowerDept) {
        return false;
      }
      return true;
    });

    const total = filtered.length;
    const start = (page - 1) * limit;
    const pageRows = filtered.slice(start, start + limit).map(serializeStudent);

    return res.status(200).json({
      data: pageRows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      departments: Array.from(deptSet).sort(),
    });
  });

  // 3. GET /api/students/:studentId
  app.get('/api/students/:studentId', async (req: Request, res: Response) => {
    const idCheck = parseStudentIdParam(req.params.studentId);
    if (!idCheck.valid) {
      return res.status(400).json({ error: idCheck.error });
    }

    const mode = await resolveStorageMode();
    if (mode === 'offline') {
      return routerUnavailableResponse(res);
    }

    if (mode === 'mongodb' && mongoClient) {
      try {
        const collection = mongoClient.db(DATABASE_NAME).collection<StudentRecord>(COLLECTION_NAME);
        const student = await collection.findOne({ studentId: idCheck.value }, { projection: { _id: 0 } });
        if (!student) {
          return res.status(404).json({ error: `Student with studentId ${idCheck.value} was not found.` });
        }
        return res.status(200).json({ data: serializeStudent(student) });
      } catch {
        await resetMongoClient();
        return routerUnavailableResponse(res);
      }
    }

    const found = previewStudents.get(idCheck.value);
    if (!found) {
      return res.status(404).json({ error: `Student with studentId ${idCheck.value} was not found.` });
    }
    return res.status(200).json({ data: serializeStudent(found) });
  });

  // 4. POST /api/students
  app.post('/api/students', async (req: Request, res: Response) => {
    const validation = validateStudentPayload(req.body, true);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Validation failed. Please review the submitted student fields.',
        details: validation.errors,
      });
    }

    const mode = await resolveStorageMode();
    if (mode === 'offline') {
      return routerUnavailableResponse(res);
    }

    const newStudent = validation.data as StudentRecord;

    if (mode === 'mongodb' && mongoClient) {
      try {
        const collection = mongoClient.db(DATABASE_NAME).collection<StudentRecord>(COLLECTION_NAME);
        const existing = await collection.findOne({ studentId: newStudent.studentId });
        if (existing) {
          return res.status(409).json({
            error: `A student with studentId ${newStudent.studentId} already exists.`,
          });
        }
        await collection.insertOne({ ...newStudent });
        return res.status(201).json({
          message: 'Student created successfully.',
          data: serializeStudent(newStudent),
        });
      } catch (err: unknown) {
        if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000) {
          return res.status(409).json({
            error: `A student with studentId ${newStudent.studentId} already exists.`,
          });
        }
        await resetMongoClient();
        return routerUnavailableResponse(res);
      }
    }

    if (previewStudents.has(newStudent.studentId)) {
      return res.status(409).json({
        error: `A student with studentId ${newStudent.studentId} already exists.`,
      });
    }
    previewStudents.set(newStudent.studentId, { ...newStudent });
    return res.status(201).json({
      message: 'Student created successfully.',
      data: serializeStudent(newStudent),
    });
  });

  // 5. PUT /api/students/:studentId
  app.put('/api/students/:studentId', async (req: Request, res: Response) => {
    const idCheck = parseStudentIdParam(req.params.studentId);
    if (!idCheck.valid) {
      return res.status(400).json({ error: idCheck.error });
    }

    const validation = validateStudentPayload(req.body, false);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Validation failed. Please review the updated student fields.',
        details: validation.errors,
      });
    }

    const mode = await resolveStorageMode();
    if (mode === 'offline') {
      return routerUnavailableResponse(res);
    }

    if (mode === 'mongodb' && mongoClient) {
      try {
        const collection = mongoClient.db(DATABASE_NAME).collection<StudentRecord>(COLLECTION_NAME);
        const updated = await collection.findOneAndUpdate(
          { studentId: idCheck.value },
          { $set: validation.data },
          { returnDocument: 'after', projection: { _id: 0 } },
        );
        if (!updated) {
          return res.status(404).json({ error: `Student with studentId ${idCheck.value} was not found.` });
        }
        return res.status(200).json({
          message: 'Student updated successfully.',
          data: serializeStudent(updated),
        });
      } catch {
        await resetMongoClient();
        return routerUnavailableResponse(res);
      }
    }

    const existing = previewStudents.get(idCheck.value);
    if (!existing) {
      return res.status(404).json({ error: `Student with studentId ${idCheck.value} was not found.` });
    }
    const updated: StudentRecord = {
      ...existing,
      ...validation.data,
      studentId: idCheck.value,
    };
    previewStudents.set(idCheck.value, updated);
    return res.status(200).json({
      message: 'Student updated successfully.',
      data: serializeStudent(updated),
    });
  });

  // 6. DELETE /api/students/:studentId
  app.delete('/api/students/:studentId', async (req: Request, res: Response) => {
    const idCheck = parseStudentIdParam(req.params.studentId);
    if (!idCheck.valid) {
      return res.status(400).json({ error: idCheck.error });
    }

    const mode = await resolveStorageMode();
    if (mode === 'offline') {
      return routerUnavailableResponse(res);
    }

    if (mode === 'mongodb' && mongoClient) {
      try {
        const collection = mongoClient.db(DATABASE_NAME).collection<StudentRecord>(COLLECTION_NAME);
        const result = await collection.deleteOne({ studentId: idCheck.value });
        if (result.deletedCount === 0) {
          return res.status(404).json({ error: `Student with studentId ${idCheck.value} was not found.` });
        }
        return res.status(200).json({
          message: `Student ${idCheck.value} deleted successfully.`,
          studentId: idCheck.value,
        });
      } catch {
        await resetMongoClient();
        return routerUnavailableResponse(res);
      }
    }

    if (!previewStudents.has(idCheck.value)) {
      return res.status(404).json({ error: `Student with studentId ${idCheck.value} was not found.` });
    }
    previewStudents.delete(idCheck.value);
    return res.status(200).json({
      message: `Student ${idCheck.value} deleted successfully.`,
      studentId: idCheck.value,
    });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UniversityDB full-stack server running on http://localhost:${PORT} (mode: ${mongoMode})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start UniversityDB server:', err);
  process.exit(1);
});
