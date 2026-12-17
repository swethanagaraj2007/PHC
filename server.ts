import bcrypt from 'bcryptjs';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET =
  process.env.PHC_JWT_SECRET && process.env.PHC_JWT_SECRET.length >= 32
    ? process.env.PHC_JWT_SECRET
    : 'phc-continuity-local-dev-secret-change-in-prod-min-32-chars';

type Role = 'ADMIN' | 'DOCTOR' | 'NURSE';
type VisitStatus = 'VITALS_PENDING' | 'READY_FOR_DOCTOR' | 'IN_CONSULTATION' | 'COMPLETED';
type AppointmentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
type FollowUpStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
type OutreachChannel = 'PHONE_CALL' | 'SMS' | 'HOME_VISIT' | 'IN_PERSON';
type OutreachOutcome =
  | 'REACHED_CONFIRMED'
  | 'NO_ANSWER'
  | 'RESCHEDULE_REQUESTED'
  | 'WRONG_NUMBER'
  | 'DECLINED';
type LabSource = 'PHC_LAB' | 'EXTERNAL_LAB';
type InvestigationStatus = 'REQUESTED' | 'RESULT_RECORDED' | 'REVIEWED';

interface AccountEntity {
  id: number;
  username: string;
  email: string;
  passwordHash: string;
  role: Role;
}

interface PatientEntity {
  id: number;
  name: string;
  gender: string;
  age: number;
  bloodGroup: string;
  phoneNumber: string;
  address: string;
  knownAllergies: string | null;
  chronicDiseases: string | null;
  primaryDoctorName: string | null;
  riskStatus: string;
}

interface DoctorEntity {
  id: number;
  name: string;
  specialization: string;
  qualification: string;
  experience: number;
  phoneNumber: string;
  email: string;
}

interface AppointmentEntity {
  id: number;
  patientId: number;
  doctorId: number;
  patientName: string;
  doctorName: string;
  appointmentDate: string; // YYYY-MM-DD
  appointmentTime: string | null;
  reason: string;
  status: AppointmentStatus;
}

interface VisitEntity {
  id: number;
  patientId: number;
  doctorId: number;
  appointmentId: number | null;
  doctorName: string;
  visitDate: string; // YYYY-MM-DD
  status: VisitStatus;
  tokenNumber: number | null;
  checkInTime: string;
  vitalsRecordedAt: string | null;
  consultationStartedAt: string | null;
  consultationCompletedAt: string | null;
  symptoms: string;
  diagnosis: string;
  medicines: string;
  doctorNotes: string | null;
  followUpDate: string | null;
  followUpNotes: string | null;
  aiSummary: string | null;
}

interface VitalsEntity {
  id: number;
  visitId: number;
  bloodPressure: string;
  heartRate: number;
  pulseRate: number;
  respiratoryRate: number;
  temperature: number;
  oxygenSaturation: number;
  heightCm: number;
  weight: number;
  nurseNotes: string | null;
  recordedAt: string;
}

interface PrescriptionEntity {
  id: number;
  visitId: number;
  medicineName: string;
  dosage: string;
  duration: string;
  instructions: string | null;
}

interface FollowUpOutreachEntity {
  id: number;
  attemptTime: string;
  channel: OutreachChannel;
  outcome: OutreachOutcome;
  notes: string | null;
  recordedBy: string;
}

interface FollowUpEntity {
  id: number;
  originVisitId: number;
  patientId: number;
  doctorId: number;
  scheduledDate: string; // YYYY-MM-DD
  reason: string | null;
  status: FollowUpStatus;
  confirmedReturnVisitId: number | null;
  confirmedBy: string | null;
  confirmedAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  updatedAt: string;
  outreachAttempts: FollowUpOutreachEntity[];
}

interface InvestigationEntity {
  id: number;
  visitId: number;
  patientId: number;
  testName: string;
  category: string;
  labSource: LabSource;
  status: InvestigationStatus;
  requestNotes: string | null;
  requestedBy: string;
  requestedAt: string;
  resultValue: string | null;
  referenceRange: string | null;
  interpretationFlag: string;
  externalReportRef: string | null;
  recordedBy: string | null;
  recordedAt: string | null;
  doctorReviewNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

interface AuthedRequest extends Request {
  user?: {
    username: string;
    role: Role;
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Unknown';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`;
}

function formatDateTime(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return 'Unknown';
  const dateObj = new Date(isoDateTime);
  if (Number.isNaN(dateObj.getTime())) return isoDateTime;
  const datePart = formatDate(isoDateTime.slice(0, 10));
  let hours = dateObj.getHours();
  const minutes = String(dateObj.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${datePart}, ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const to = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

function parseBp(bp: string | null | undefined): [number, number] {
  if (!bp || !bp.includes('/')) return [0, 0];
  const [s, d] = bp.split('/').map((x) => Number(x.trim()));
  return [Number.isFinite(s) ? s : 0, Number.isFinite(d) ? d : 0];
}

function safeText(val: string | null | undefined, fallback: string): string {
  return val && val.trim().length > 0 ? val.trim() : fallback;
}

function buildMinimalPdf(title: string, lines: string[]): Buffer {
  const escapePdfText = (input: string) =>
    input
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .slice(0, 92);

  const wrappedLines = [title, '='.repeat(Math.min(title.length, 60)), '', ...lines].slice(0, 42);
  const contentOps = ['BT', '/F1 11 Tf', '50 760 Td', '15 TL'];
  wrappedLines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) {
      contentOps.push(`(${escaped}) Tj`);
    } else {
      contentOps.push(`T* (${escaped}) Tj`);
    }
  });
  contentOps.push('ET');
  const stream = contentOps.join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export function createPhcApp() {
  const app = express();
  app.use(express.json());

  const today = todayIso();

  // Pre-hash default demo credentials using bcrypt
  const accounts: AccountEntity[] = [
    { id: 1, username: 'admin', email: 'admin@phc.local', passwordHash: bcrypt.hashSync('admin123', 8), role: 'ADMIN' },
    { id: 2, username: 'doctor1', email: 'doctor1@phc.local', passwordHash: bcrypt.hashSync('doctor123', 8), role: 'DOCTOR' },
    { id: 3, username: 'nurse1', email: 'nurse1@phc.local', passwordHash: bcrypt.hashSync('nurse123', 8), role: 'NURSE' },
  ];

  const doctors: DoctorEntity[] = [
    {
      id: 1,
      name: 'Dr. Meena Iyer',
      specialization: 'General Medicine',
      qualification: 'MBBS, MD (Community Medicine)',
      experience: 9,
      phoneNumber: '+919800112233',
      email: 'meena.iyer@phc.local',
    },
    {
      id: 2,
      name: 'Dr. Arjun Nair',
      specialization: 'Family Medicine',
      qualification: 'MBBS, DNB',
      experience: 6,
      phoneNumber: '+919800112244',
      email: 'arjun.nair@phc.local',
    },
  ];

  const patients: PatientEntity[] = [
    {
      id: 1,
      name: 'Anita Sharma',
      gender: 'Female',
      age: 52,
      bloodGroup: 'O+',
      phoneNumber: '+919812345678',
      address: 'Ward 3, Primary Health Centre',
      knownAllergies: 'Penicillin',
      chronicDiseases: 'Hypertension',
      primaryDoctorName: 'Dr. Meena Iyer',
      riskStatus: 'Needs Review',
    },
    {
      id: 2,
      name: 'Ramesh Kumar',
      gender: 'Male',
      age: 58,
      bloodGroup: 'B+',
      phoneNumber: '+919823456789',
      address: 'Ward 5, Primary Health Centre',
      knownAllergies: 'None',
      chronicDiseases: 'Type 2 Diabetes, Hypertension',
      primaryDoctorName: 'Dr. Meena Iyer',
      riskStatus: 'Monitor',
    },
    {
      id: 3,
      name: 'Lakshmi Devi',
      gender: 'Female',
      age: 34,
      bloodGroup: 'A+',
      phoneNumber: '+919834567890',
      address: 'Ward 1, Primary Health Centre',
      knownAllergies: 'Aspirin',
      chronicDiseases: 'Asthma',
      primaryDoctorName: 'Dr. Arjun Nair',
      riskStatus: 'Monitor',
    },
    {
      id: 4,
      name: 'Kiran Patel',
      gender: 'Male',
      age: 45,
      bloodGroup: 'O-',
      phoneNumber: '+919867891234',
      address: 'Ward 6, Primary Health Centre',
      knownAllergies: 'Sulfa drugs',
      chronicDiseases: 'None',
      primaryDoctorName: 'Dr. Meena Iyer',
      riskStatus: 'Monitor',
    },
  ];

  const visits: VisitEntity[] = [];
  const vitalsList: VitalsEntity[] = [];
  const prescriptions: PrescriptionEntity[] = [];
  const appointments: AppointmentEntity[] = [
    {
      id: 1,
      patientId: 1,
      doctorId: 1,
      patientName: 'Anita Sharma',
      doctorName: 'Dr. Meena Iyer',
      appointmentDate: today,
      appointmentTime: '10:30:00',
      reason: 'Blood pressure follow-up check',
      status: 'APPROVED',
    },
  ];
  const followUps: FollowUpEntity[] = [];
  const investigations: InvestigationEntity[] = [];

  let nextId = {
    account: 4,
    doctor: 3,
    patient: 5,
    appointment: 2,
    visit: 1,
    vitals: 1,
    prescription: 1,
    followUp: 1,
    outreach: 1,
    investigation: 1,
  };

  // Seed Anita's 5 hypertension visits
  const anitaBp = ['142/92', '146/94', '138/88', '148/94', '144/90'];
  const anitaStart = addDaysIso(today, -112);
  let anitaLastVisitId = 0;
  anitaBp.forEach((bp, idx) => {
    const vDate = addDaysIso(anitaStart, idx * 14);
    const vId = nextId.visit++;
    anitaLastVisitId = vId;
    visits.push({
      id: vId,
      patientId: 1,
      doctorId: 1,
      appointmentId: null,
      doctorName: 'Dr. Meena Iyer',
      visitDate: vDate,
      status: 'COMPLETED',
      tokenNumber: null,
      checkInTime: `${vDate}T09:00:00`,
      vitalsRecordedAt: `${vDate}T09:15:00`,
      consultationStartedAt: `${vDate}T09:25:00`,
      consultationCompletedAt: `${vDate}T09:45:00`,
      symptoms: 'Headache and mild dizziness',
      diagnosis: 'Essential Hypertension',
      medicines: 'Amlodipine 5mg OD',
      doctorNotes: 'Advised salt restriction and daily morning BP monitoring.',
      followUpDate: idx === anitaBp.length - 1 ? addDaysIso(today, -3) : null,
      followUpNotes:
        idx === anitaBp.length - 1 ? 'Recheck blood pressure and review medication adherence' : null,
      aiSummary: null,
    });
    vitalsList.push({
      id: nextId.vitals++,
      visitId: vId,
      bloodPressure: bp,
      heartRate: 82 + idx,
      pulseRate: 82 + idx,
      respiratoryRate: 18,
      heightCm: 160,
      weight: 64.5,
      temperature: 98.4,
      oxygenSaturation: 98,
      nurseNotes: 'Recorded at intake.',
      recordedAt: `${vDate}T09:15:00`,
    });
  });
  prescriptions.push(
    {
      id: nextId.prescription++,
      visitId: anitaLastVisitId,
      medicineName: 'Amlodipine 5mg',
      dosage: '1 tab once daily',
      duration: '30 days',
      instructions: 'Take after breakfast',
    },
    {
      id: nextId.prescription++,
      visitId: anitaLastVisitId,
      medicineName: 'Atorvastatin 10mg',
      dosage: '1 tab at bedtime',
      duration: '30 days',
      instructions: 'Take after dinner',
    }
  );
  followUps.push({
    id: nextId.followUp++,
    originVisitId: anitaLastVisitId,
    patientId: 1,
    doctorId: 1,
    scheduledDate: addDaysIso(today, -3),
    reason: 'Recheck blood pressure and review medication adherence',
    status: 'SCHEDULED',
    confirmedReturnVisitId: null,
    confirmedBy: null,
    confirmedAt: null,
    cancellationReason: null,
    createdAt: `${addDaysIso(today, -5)}T10:00:00`,
    updatedAt: `${addDaysIso(today, -5)}T10:00:00`,
    outreachAttempts: [
      {
        id: nextId.outreach++,
        attemptTime: `${addDaysIso(today, -1)}T10:15:00`,
        channel: 'PHONE_CALL',
        outcome: 'NO_ANSWER',
        notes: 'Called morning number; line busy. Will retry tomorrow.',
        recordedBy: 'nurse1',
      },
    ],
  });

  // Seed Ramesh Kumar
  const rameshDate = addDaysIso(today, -25);
  const rameshVisitId = nextId.visit++;
  visits.push({
    id: rameshVisitId,
    patientId: 2,
    doctorId: 1,
    appointmentId: null,
    doctorName: 'Dr. Meena Iyer',
    visitDate: rameshDate,
    status: 'COMPLETED',
    tokenNumber: null,
    checkInTime: `${rameshDate}T09:00:00`,
    vitalsRecordedAt: `${rameshDate}T09:15:00`,
    consultationStartedAt: `${rameshDate}T09:25:00`,
    consultationCompletedAt: `${rameshDate}T09:45:00`,
    symptoms: 'Fatigue and increased thirst',
    diagnosis: 'Type 2 Diabetes Mellitus',
    medicines: 'Metformin 500mg BD',
    doctorNotes: 'Dietary counseling provided.',
    followUpDate: today,
    followUpNotes: 'Review Fasting Blood Glucose and HbA1c results',
    aiSummary: null,
  });
  vitalsList.push({
    id: nextId.vitals++,
    visitId: rameshVisitId,
    bloodPressure: '138/86',
    heartRate: 78,
    pulseRate: 78,
    respiratoryRate: 18,
    heightCm: 168,
    weight: 76.0,
    temperature: 98.2,
    oxygenSaturation: 97,
    nurseNotes: 'Recorded at intake.',
    recordedAt: `${rameshDate}T09:15:00`,
  });
  prescriptions.push({
    id: nextId.prescription++,
    visitId: rameshVisitId,
    medicineName: 'Metformin 500mg',
    dosage: '1 tab twice daily',
    duration: '30 days',
    instructions: 'Take with meals',
  });
  followUps.push({
    id: nextId.followUp++,
    originVisitId: rameshVisitId,
    patientId: 2,
    doctorId: 1,
    scheduledDate: today,
    reason: 'Review Fasting Blood Glucose and HbA1c results',
    status: 'SCHEDULED',
    confirmedReturnVisitId: null,
    confirmedBy: null,
    confirmedAt: null,
    cancellationReason: null,
    createdAt: `${addDaysIso(today, -5)}T10:00:00`,
    updatedAt: `${addDaysIso(today, -5)}T10:00:00`,
    outreachAttempts: [],
  });
  investigations.push(
    {
      id: nextId.investigation++,
      visitId: rameshVisitId,
      patientId: 2,
      testName: 'Fasting Blood Glucose',
      category: 'Biochemistry',
      labSource: 'PHC_LAB',
      status: 'RESULT_RECORDED',
      requestNotes: 'Check glycemic control after 3 weeks of Metformin',
      requestedBy: 'Dr. Meena Iyer',
      requestedAt: `${rameshDate}T09:40:00`,
      resultValue: '156 mg/dL',
      referenceRange: '70 - 100 mg/dL',
      interpretationFlag: 'ABNORMAL',
      externalReportRef: null,
      recordedBy: 'nurse1',
      recordedAt: `${addDaysIso(today, -2)}T11:00:00`,
      doctorReviewNotes: null,
      reviewedBy: null,
      reviewedAt: null,
    },
    {
      id: nextId.investigation++,
      visitId: rameshVisitId,
      patientId: 2,
      testName: 'HbA1c',
      category: 'Biochemistry',
      labSource: 'EXTERNAL_LAB',
      status: 'REQUESTED',
      requestNotes: 'Quarterly glycemic control',
      requestedBy: 'Dr. Meena Iyer',
      requestedAt: `${rameshDate}T09:40:00`,
      resultValue: null,
      referenceRange: '< 6.5%',
      interpretationFlag: 'NORMAL',
      externalReportRef: null,
      recordedBy: null,
      recordedAt: null,
      doctorReviewNotes: null,
      reviewedBy: null,
      reviewedAt: null,
    }
  );

  // Seed Lakshmi Devi
  const lakshmiOldDate = addDaysIso(today, -45);
  const lakshmiOldVisitId = nextId.visit++;
  visits.push({
    id: lakshmiOldVisitId,
    patientId: 3,
    doctorId: 2,
    appointmentId: null,
    doctorName: 'Dr. Arjun Nair',
    visitDate: lakshmiOldDate,
    status: 'COMPLETED',
    tokenNumber: null,
    checkInTime: `${lakshmiOldDate}T09:00:00`,
    vitalsRecordedAt: `${lakshmiOldDate}T09:15:00`,
    consultationStartedAt: `${lakshmiOldDate}T09:25:00`,
    consultationCompletedAt: `${lakshmiOldDate}T09:45:00`,
    symptoms: 'Seasonal wheezing',
    diagnosis: 'Mild Persistent Asthma',
    medicines: 'Salbutamol Inhaler PRN',
    doctorNotes: 'Trigger avoidance counseling.',
    followUpDate: null,
    followUpNotes: null,
    aiSummary: null,
  });
  vitalsList.push({
    id: nextId.vitals++,
    visitId: lakshmiOldVisitId,
    bloodPressure: '118/76',
    heartRate: 84,
    pulseRate: 84,
    respiratoryRate: 20,
    heightCm: 158,
    weight: 56.0,
    temperature: 98.6,
    oxygenSaturation: 96,
    nurseNotes: 'Recorded at intake.',
    recordedAt: `${lakshmiOldDate}T09:15:00`,
  });

  const lakshmiTodayId = nextId.visit++;
  visits.push({
    id: lakshmiTodayId,
    patientId: 3,
    doctorId: 2,
    appointmentId: null,
    doctorName: 'Dr. Arjun Nair',
    visitDate: today,
    status: 'READY_FOR_DOCTOR',
    tokenNumber: 1,
    checkInTime: new Date(Date.now() - 35 * 60_000).toISOString(),
    vitalsRecordedAt: new Date(Date.now() - 20 * 60_000).toISOString(),
    consultationStartedAt: null,
    consultationCompletedAt: null,
    symptoms: '',
    diagnosis: '',
    medicines: '',
    doctorNotes: null,
    followUpDate: null,
    followUpNotes: null,
    aiSummary: null,
  });
  vitalsList.push({
    id: nextId.vitals++,
    visitId: lakshmiTodayId,
    bloodPressure: '120/78',
    heartRate: 88,
    pulseRate: 88,
    respiratoryRate: 22,
    heightCm: 158,
    weight: 56.2,
    temperature: 98.8,
    oxygenSaturation: 95,
    nurseNotes: 'Mild expiratory wheeze on intake.',
    recordedAt: new Date(Date.now() - 20 * 60_000).toISOString(),
  });

  // Seed Kiran Patel - VITALS_PENDING
  visits.push({
    id: nextId.visit++,
    patientId: 4,
    doctorId: 1,
    appointmentId: null,
    doctorName: 'Dr. Meena Iyer',
    visitDate: today,
    status: 'VITALS_PENDING',
    tokenNumber: 2,
    checkInTime: new Date(Date.now() - 15 * 60_000).toISOString(),
    vitalsRecordedAt: null,
    consultationStartedAt: null,
    consultationCompletedAt: null,
    symptoms: '',
    diagnosis: '',
    medicines: '',
    doctorNotes: null,
    followUpDate: null,
    followUpNotes: null,
    aiSummary: null,
  });

  // Auth & RBAC Middleware
  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ status: 401, error: 'Unauthorized', message: 'Authentication required' });
      return;
    }
    const token = authHeader.slice(7).trim();
    try {
      const payload = jwt.verify(token, JWT_SECRET) as { sub: string; role: Role };
      req.user = { username: payload.sub, role: payload.role };
      next();
    } catch {
      res.status(401).json({ status: 401, error: 'Unauthorized', message: 'Invalid or expired token' });
    }
  };

  const requireRoles =
    (...allowedRoles: Role[]) =>
    (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.user) {
        res.status(401).json({ status: 401, error: 'Unauthorized', message: 'Authentication required' });
        return;
      }
      if (!allowedRoles.includes(req.user.role)) {
        res.status(403).json({ status: 403, error: 'Forbidden', message: 'Access denied for your role' });
        return;
      }
      next();
    };

  const errorJson = (res: Response, status: number, message: string) => {
    res.status(status).json({
      timestamp: new Date().toISOString(),
      status,
      error: status === 409 ? 'Conflict' : status === 404 ? 'Not Found' : 'Bad Request',
      message,
    });
  };

  // Helper mappers
  function mapFollowUp(f: FollowUpEntity) {
    const patient = patients.find((p) => p.id === f.patientId);
    const doctor = doctors.find((d) => d.id === f.doctorId);
    const originVisit = visits.find((v) => v.id === f.originVisitId);
    const confirmedVisit = f.confirmedReturnVisitId
      ? visits.find((v) => v.id === f.confirmedReturnVisitId)
      : undefined;

    let bucket: 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING' | 'COMPLETED' | 'CANCELLED';
    let daysOverdue = 0;
    if (f.status === 'COMPLETED') {
      bucket = 'COMPLETED';
    } else if (f.status === 'CANCELLED') {
      bucket = 'CANCELLED';
    } else if (f.scheduledDate < today) {
      bucket = 'OVERDUE';
      daysOverdue = daysBetween(f.scheduledDate, today);
    } else if (f.scheduledDate === today) {
      bucket = 'DUE_TODAY';
    } else {
      bucket = 'UPCOMING';
    }

    const candidates =
      f.status === 'SCHEDULED' && !f.confirmedReturnVisitId
        ? visits
            .filter(
              (v) =>
                v.patientId === f.patientId &&
                v.id !== f.originVisitId &&
                (!originVisit || v.visitDate >= originVisit.visitDate) &&
                !followUps.some((other) => other.confirmedReturnVisitId === v.id)
            )
            .sort((a, b) => a.visitDate.localeCompare(b.visitDate) || a.id - b.id)
            .map((v) => ({
              visitId: v.id,
              visitDate: formatDate(v.visitDate),
              status: v.status,
              tokenNumber: v.tokenNumber,
              doctorName: v.doctorName,
            }))
        : [];

    return {
      id: f.id,
      patientId: f.patientId,
      patientName: patient?.name ?? 'Unknown Patient',
      phoneNumber: patient?.phoneNumber ?? '',
      originVisitId: f.originVisitId,
      originVisitDate: formatDate(originVisit?.visitDate),
      doctorId: f.doctorId,
      doctorName: doctor?.name ?? originVisit?.doctorName ?? 'PHC Doctor',
      scheduledDate: formatDate(f.scheduledDate),
      reason: f.reason,
      status: f.status,
      bucket,
      daysOverdue,
      confirmedReturnVisitId: f.confirmedReturnVisitId,
      confirmedReturnVisitDate: confirmedVisit ? formatDate(confirmedVisit.visitDate) : null,
      confirmedBy: f.confirmedBy,
      confirmedAt: f.confirmedAt ? formatDateTime(f.confirmedAt) : null,
      cancellationReason: f.cancellationReason,
      outreachAttempts: f.outreachAttempts.map((o) => ({
        id: o.id,
        attemptTime: formatDateTime(o.attemptTime),
        channel: o.channel,
        outcome: o.outcome,
        notes: o.notes,
        recordedBy: o.recordedBy,
      })),
      candidateReturnVisits: candidates,
    };
  }

  function mapInvestigation(inv: InvestigationEntity, includeDoctorNotes: boolean) {
    const patient = patients.find((p) => p.id === inv.patientId);
    const visit = visits.find((v) => v.id === inv.visitId);
    return {
      id: inv.id,
      patientId: inv.patientId,
      patientName: patient?.name ?? 'Unknown Patient',
      visitId: inv.visitId,
      visitDate: formatDate(visit?.visitDate),
      testName: inv.testName,
      category: inv.category,
      labSource: inv.labSource,
      status: inv.status,
      requestNotes: inv.requestNotes,
      requestedBy: inv.requestedBy,
      requestedAt: formatDateTime(inv.requestedAt),
      resultValue: inv.resultValue,
      referenceRange: inv.referenceRange,
      interpretationFlag: inv.interpretationFlag,
      externalReportRef: inv.externalReportRef,
      recordedBy: inv.recordedBy,
      recordedAt: inv.recordedAt ? formatDateTime(inv.recordedAt) : null,
      doctorReviewNotes: includeDoctorNotes ? inv.doctorReviewNotes : null,
      reviewedBy: inv.reviewedBy,
      reviewedAt: inv.reviewedAt ? formatDateTime(inv.reviewedAt) : null,
    };
  }

  function buildRiskFlags(patient: PatientEntity, pVisits: VisitEntity[], latestVitals?: VitalsEntity) {
    const flags: Array<{ label: string; severity: string; description: string }> = [];
    if (patient.knownAllergies && patient.knownAllergies.trim() && patient.knownAllergies.trim().toLowerCase() !== 'none') {
      flags.push({ label: 'Medication Allergy', severity: 'Moderate', description: patient.knownAllergies });
    }
    if (patient.chronicDiseases && patient.chronicDiseases.trim() && patient.chronicDiseases.trim().toLowerCase() !== 'none') {
      const lower = patient.chronicDiseases.toLowerCase();
      if (lower.includes('diabetes')) {
        flags.push({ label: 'Diabetes History', severity: 'Moderate', description: patient.chronicDiseases });
      }
      if (lower.includes('hypertension')) {
        flags.push({ label: 'Hypertension History', severity: 'Moderate', description: patient.chronicDiseases });
      }
      if (!lower.includes('diabetes') && !lower.includes('hypertension')) {
        flags.push({ label: 'Chronic Condition', severity: 'Moderate', description: patient.chronicDiseases });
      }
    }
    if (pVisits.filter((v) => (v.symptoms || '').toLowerCase().includes('fever')).length >= 2) {
      flags.push({ label: 'Recurring Fever', severity: 'Moderate', description: 'Fever reported in multiple visits' });
    }
    if (latestVitals) {
      const [sys, dia] = parseBp(latestVitals.bloodPressure);
      if (sys >= 140 || dia >= 90) {
        flags.push({ label: 'High Blood Pressure', severity: 'High', description: latestVitals.bloodPressure });
      }
      if (latestVitals.oxygenSaturation > 0 && latestVitals.oxygenSaturation < 94) {
        flags.push({
          label: 'Low Oxygen Saturation',
          severity: 'High',
          description: `${latestVitals.oxygenSaturation}%`,
        });
      }
    }
    if (flags.length === 0) {
      flags.push({ label: 'Stable', severity: 'Low', description: 'No significant alerts detected' });
    }
    return flags;
  }

  function buildClinicalTrends(pVitals: VitalsEntity[]) {
    if (pVitals.length < 3) {
      return [
        {
          metric: 'Overview',
          message: 'Not enough historical measurements to calculate trends (minimum 3 visits needed).',
          recordsChecked: pVitals.length,
          matchedCount: 0,
          dateRangeFrom: pVitals[0] ? formatDate(pVitals[0].recordedAt.slice(0, 10)) : null,
          dateRangeTo: pVitals.length > 0 ? formatDate(pVitals[pVitals.length - 1].recordedAt.slice(0, 10)) : null,
        },
      ];
    }
    const bpWin = pVitals.slice(-5);
    const elevatedBp = bpWin.filter((v) => {
      const [s, d] = parseBp(v.bloodPressure);
      return s >= 140 || d >= 90;
    }).length;
    const spo2Win = pVitals.slice(-5);
    const lowSpo2 = spo2Win.filter((v) => v.oxygenSaturation > 0 && v.oxygenSaturation < 94).length;
    const hrWin = pVitals.slice(-5);
    const abnHr = hrWin.filter((v) => v.heartRate > 0 && (v.heartRate < 60 || v.heartRate > 100)).length;
    const trends = [
      {
        metric: 'Blood Pressure',
        message: `BP was elevated (>=140/90) in ${elevatedBp} of the last ${bpWin.length} recorded visits.`,
        recordsChecked: bpWin.length,
        matchedCount: elevatedBp,
        dateRangeFrom: formatDate(bpWin[0].recordedAt.slice(0, 10)),
        dateRangeTo: formatDate(bpWin[bpWin.length - 1].recordedAt.slice(0, 10)),
      },
      {
        metric: 'SpO2',
        message: `SpO2 was below 94% in ${lowSpo2} of the last ${spo2Win.length} readings.`,
        recordsChecked: spo2Win.length,
        matchedCount: lowSpo2,
        dateRangeFrom: formatDate(spo2Win[0].recordedAt.slice(0, 10)),
        dateRangeTo: formatDate(spo2Win[spo2Win.length - 1].recordedAt.slice(0, 10)),
      },
      {
        metric: 'Heart Rate',
        message: `Heart rate was outside 60-100 bpm in ${abnHr} of the last ${hrWin.length} readings.`,
        recordsChecked: hrWin.length,
        matchedCount: abnHr,
        dateRangeFrom: formatDate(hrWin[0].recordedAt.slice(0, 10)),
        dateRangeTo: formatDate(hrWin[hrWin.length - 1].recordedAt.slice(0, 10)),
      },
    ];
    if (pVitals.length >= 4) {
      const wWin = pVitals.slice(-4);
      const change = wWin[wWin.length - 1].weight - wWin[0].weight;
      if (Math.abs(change) >= 2.0) {
        trends.push({
          metric: 'Weight',
          message: `${change > 0 ? 'Upward' : 'Downward'} pattern across the last ${wWin.length} measurements (${wWin[0].weight} kg -> ${wWin[wWin.length - 1].weight} kg).`,
          recordsChecked: wWin.length,
          matchedCount: wWin.length,
          dateRangeFrom: formatDate(wWin[0].recordedAt.slice(0, 10)),
          dateRangeTo: formatDate(wWin[wWin.length - 1].recordedAt.slice(0, 10)),
        });
      }
    }
    return trends;
  }

  function buildPatientProfile(patientId: number, role: Role) {
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) return null;

    const isDoctor = role === 'DOCTOR';
    const isNurse = role === 'NURSE';
    const includeVitalsAndLabs = isDoctor || isNurse;

    const pVisits = visits
      .filter((v) => v.patientId === patientId)
      .sort((a, b) => a.visitDate.localeCompare(b.visitDate) || a.id - b.id);
    const pVisitIds = new Set(pVisits.map((v) => v.id));
    const pVitals = vitalsList
      .filter((vt) => pVisitIds.has(vt.visitId))
      .sort((a, b) => a.id - b.id);
    const pPrescriptions = prescriptions
      .filter((pr) => pVisitIds.has(pr.visitId))
      .sort((a, b) => a.id - b.id);
    const pAppointments = appointments
      .filter((ap) => ap.patientId === patientId)
      .sort((a, b) => b.appointmentDate.localeCompare(a.appointmentDate) || b.id - a.id);
    const pFollowUps = followUps
      .filter((f) => f.patientId === patientId)
      .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate) || b.id - a.id)
      .map(mapFollowUp);
    const pInvestigations = investigations
      .filter((inv) => inv.patientId === patientId)
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt) || b.id - a.id)
      .map((inv) => mapInvestigation(inv, isDoctor));

    const latestVitals = pVitals[pVitals.length - 1];
    const latestVisit = pVisits[pVisits.length - 1];
    const riskFlags = buildRiskFlags(patient, pVisits, latestVitals);
    patient.riskStatus = riskFlags.some((f) => f.severity === 'High')
      ? 'Needs Review'
      : riskFlags.some((f) => f.severity === 'Moderate')
        ? 'Monitor'
        : 'Stable';

    const timelineEntries: Array<{ sortDate: string; date: string; title: string; details: string; tone: string }> = [];
    if (isDoctor) {
      for (const v of pVisits) {
        timelineEntries.push({
          sortDate: v.visitDate,
          date: formatDate(v.visitDate),
          title: `Consultation Visit${v.tokenNumber ? ` (#${v.tokenNumber})` : ''}`,
          details: `${safeText(v.diagnosis, 'Diagnosis pending')} · Dr. ${safeText(v.doctorName, 'PHC Doctor')}`,
          tone: 'info',
        });
      }
      for (const vt of pVitals) {
        const d = vt.recordedAt.slice(0, 10);
        timelineEntries.push({
          sortDate: d,
          date: formatDate(d),
          title: 'Vitals Recorded',
          details: `BP ${vt.bloodPressure} · SpO2 ${vt.oxygenSaturation}%`,
          tone: 'secondary',
        });
      }
      for (const pr of pPrescriptions) {
        const v = pVisits.find((item) => item.id === pr.visitId);
        const d = v?.visitDate ?? today;
        timelineEntries.push({
          sortDate: d,
          date: formatDate(d),
          title: 'Prescription Added',
          details: `${pr.medicineName} · ${pr.dosage} (${pr.duration})`,
          tone: 'success',
        });
      }
      for (const inv of pInvestigations) {
        const raw = investigations.find((item) => item.id === inv.id);
        const d = raw?.requestedAt.slice(0, 10) ?? today;
        timelineEntries.push({
          sortDate: d,
          date: formatDate(d),
          title: 'Lab Investigation',
          details: `${inv.testName} (${inv.status})${inv.resultValue ? ` — ${inv.resultValue}` : ''}`,
          tone:
            inv.interpretationFlag === 'ABNORMAL' || inv.interpretationFlag === 'CRITICAL'
              ? 'danger'
              : 'primary',
        });
      }
      for (const f of followUps.filter((item) => item.patientId === patientId)) {
        const mapped = mapFollowUp(f);
        timelineEntries.push({
          sortDate: f.scheduledDate,
          date: formatDate(f.scheduledDate),
          title: `Follow-up (${f.status})`,
          details: safeText(f.reason, 'Scheduled follow-up'),
          tone: mapped.bucket === 'OVERDUE' ? 'warning' : 'primary',
        });
      }
      for (const ap of pAppointments) {
        timelineEntries.push({
          sortDate: ap.appointmentDate,
          date: formatDate(ap.appointmentDate),
          title: `Appointment (${ap.status})`,
          details: safeText(ap.reason, ap.doctorName),
          tone: 'secondary',
        });
      }
      timelineEntries.sort((a, b) => b.sortDate.localeCompare(a.sortDate));
    }

    const comparison =
      isDoctor && pVitals.length >= 2
        ? (() => {
            const prev = pVitals[pVitals.length - 2];
            const curr = pVitals[pVitals.length - 1];
            const [ps, pd] = parseBp(prev.bloodPressure);
            const [cs, cd] = parseBp(curr.bloodPressure);
            const sumPrev = ps + pd;
            const sumCurr = cs + cd;
            return {
              metric: 'Blood Pressure',
              previousValue: prev.bloodPressure,
              currentValue: curr.bloodPressure,
              trend: sumCurr < sumPrev ? 'Improved' : sumCurr > sumPrev ? 'Needs review' : 'Stable',
            };
          })()
        : isDoctor
          ? { metric: 'Blood Pressure', previousValue: 'No previous visit', currentValue: 'Latest data only', trend: 'Stable' }
          : null;

    return {
      snapshot: {
        patientId: patient.id,
        patientCode: `PHC-${patient.id}`,
        name: patient.name,
        age: patient.age,
        gender: patient.gender,
        bloodGroup: patient.bloodGroup,
        phoneNumber: patient.phoneNumber,
        address: patient.address,
        lastVisit: latestVisit ? formatDate(latestVisit.visitDate) : 'No visit yet',
        primaryDoctor: safeText(patient.primaryDoctorName, 'Not assigned'),
        knownAllergies: patient.knownAllergies,
        chronicDiseases: patient.chronicDiseases,
        riskStatus: patient.riskStatus,
      },
      medicalTimeline: timelineEntries.map(({ date, title, details, tone }) => ({ date, title, details, tone })),
      visitHistory: pVisits.map((v) => ({
        id: v.id,
        date: formatDate(v.visitDate),
        symptoms: isDoctor ? v.symptoms : null,
        diagnosis: isDoctor ? v.diagnosis : null,
        medicines: isDoctor ? v.medicines : null,
        doctorName: v.doctorName,
        doctorNotes: isDoctor ? v.doctorNotes : null,
        followUpDate: v.followUpDate ? formatDate(v.followUpDate) : null,
        followUpNotes: isDoctor ? v.followUpNotes : null,
        aiSummary: isDoctor ? v.aiSummary : null,
        appointmentId: v.appointmentId,
        status: v.status,
        tokenNumber: v.tokenNumber,
      })),
      diagnosisHistory: isDoctor
        ? pVisits
            .filter((v) => v.diagnosis && v.diagnosis.trim())
            .map((v) => ({
              visitId: v.id,
              date: formatDate(v.visitDate),
              diagnosis: v.diagnosis,
              doctorName: v.doctorName,
            }))
        : [],
      prescriptionHistory: isDoctor
        ? pPrescriptions.map((pr) => {
            const v = pVisits.find((item) => item.id === pr.visitId);
            return {
              id: pr.id,
              visitId: pr.visitId,
              date: formatDate(v?.visitDate),
              medicineName: pr.medicineName,
              dosage: pr.dosage,
              duration: pr.duration,
              instructions: pr.instructions,
            };
          })
        : [],
      vitalsHistory: includeVitalsAndLabs
        ? pVitals.map((vt) => ({
            id: vt.id,
            visitId: vt.visitId,
            date: formatDateTime(vt.recordedAt),
            bloodPressure: vt.bloodPressure,
            heartRate: vt.heartRate > 0 ? vt.heartRate : vt.pulseRate,
            respiratoryRate: vt.respiratoryRate,
            temperature: vt.temperature,
            oxygenSaturation: vt.oxygenSaturation,
            heightCm: vt.heightCm,
            weight: vt.weight,
            nurseNotes: vt.nurseNotes,
          }))
        : [],
      appointmentHistory: pAppointments.map((ap) => ({
        id: ap.id,
        date: formatDate(ap.appointmentDate),
        time: ap.appointmentTime,
        patientName: ap.patientName,
        doctorName: ap.doctorName,
        reason: ap.reason,
        status: ap.status,
      })),
      followUpHistory: pFollowUps,
      investigationHistory: includeVitalsAndLabs ? pInvestigations : [],
      comparison,
      riskFlags: isDoctor ? riskFlags : [],
      clinicalTrends: isDoctor ? buildClinicalTrends(pVitals) : [],
      aiSummary: isDoctor && latestVisit ? latestVisit.aiSummary : null,
    };
  }

  function buildStructuredSummary(patientId: number, visitId?: number | null): string | null {
    const profile = buildPatientProfile(patientId, 'DOCTOR');
    if (!profile) return null;
    const lines: string[] = [
      'Patient Summary',
      `Patient Name: ${profile.snapshot.name}`,
      `Age / Gender: ${profile.snapshot.age} yrs / ${profile.snapshot.gender}`,
      `Blood Group: ${profile.snapshot.bloodGroup}`,
      `Known Allergies: ${safeText(profile.snapshot.knownAllergies, 'None recorded')}`,
      `Chronic Conditions: ${safeText(profile.snapshot.chronicDiseases, 'None recorded')}`,
      '',
      'Diagnosis History',
      profile.diagnosisHistory.length === 0
        ? 'No previous diagnoses recorded.'
        : profile.diagnosisHistory.map((d) => `${d.date} - ${d.diagnosis}`).join('\n'),
      '',
      'Latest Vitals',
    ];
    if (profile.vitalsHistory.length === 0) {
      lines.push('No vitals recorded.');
    } else {
      const latest = profile.vitalsHistory[profile.vitalsHistory.length - 1];
      lines.push(
        `BP ${safeText(latest.bloodPressure, 'n/a')}, HR ${latest.heartRate} bpm, Temp ${latest.temperature}°F, SpO2 ${latest.oxygenSaturation}%`
      );
    }
    lines.push(
      '',
      'Medicine History',
      profile.prescriptionHistory.length === 0
        ? 'No medicines recorded.'
        : profile.prescriptionHistory
            .map((p) => `${p.date} - ${p.medicineName} (${p.dosage}, ${p.duration})`)
            .join('\n'),
      '',
      'Investigations',
      profile.investigationHistory.length === 0
        ? 'No diagnostic investigations recorded.'
        : profile.investigationHistory
            .map((i) => `${i.testName} [${i.status}]${i.resultValue ? `: ${i.resultValue}` : ''}`)
            .join('\n'),
      '',
      'Current Visit'
    );
    if (visitId) {
      const v = visits.find((item) => item.id === visitId);
      if (v) {
        lines.push(
          `Symptoms: ${safeText(v.symptoms, 'n/a')}`,
          `Diagnosis: ${safeText(v.diagnosis, 'n/a')}`,
          `Medicines: ${safeText(v.medicines, 'n/a')}`
        );
      }
    } else {
      lines.push('No active visit selected.');
    }

    lines.push('', 'Attention Points');
    const attn: string[] = [];
    if (
      profile.snapshot.knownAllergies &&
      profile.snapshot.knownAllergies.toLowerCase() !== 'none'
    ) {
      attn.push(`Known allergy recorded: ${profile.snapshot.knownAllergies}.`);
    }
    if (profile.vitalsHistory.length > 0) {
      const latest = profile.vitalsHistory[profile.vitalsHistory.length - 1];
      const [s, d] = parseBp(latest.bloodPressure);
      if (s >= 140 || d >= 90) {
        attn.push(`Latest recorded BP: ${latest.bloodPressure} (elevated).`);
      }
    }
    for (const trend of profile.clinicalTrends) {
      if (trend.metric !== 'Overview' && trend.matchedCount > 0) {
        attn.push(trend.message);
      }
    }
    const overdueCount = profile.followUpHistory.filter((f) => f.bucket === 'OVERDUE').length;
    if (overdueCount > 0) {
      attn.push(`Patient has ${overdueCount} overdue scheduled follow-up(s).`);
    }
    if (attn.length === 0) {
      lines.push('No attention points identified from recorded history.');
    } else {
      lines.push(...attn);
    }
    lines.push('', `Attention Level: ${profile.snapshot.riskStatus}`);
    return lines.join('\n');
  }

  function serializeQueueVisit(v: VisitEntity, includeClinical: boolean) {
    const patient = patients.find((p) => p.id === v.patientId) ?? null;
    const doctor = doctors.find((d) => d.id === v.doctorId) ?? null;
    return {
      id: v.id,
      visitDate: v.visitDate,
      status: v.status,
      tokenNumber: v.tokenNumber,
      checkInTime: v.checkInTime,
      vitalsRecordedAt: v.vitalsRecordedAt,
      consultationStartedAt: v.consultationStartedAt,
      doctorName: v.doctorName,
      patient,
      doctor,
      symptoms: includeClinical ? v.symptoms : null,
      diagnosis: includeClinical ? v.diagnosis : null,
      medicines: includeClinical ? v.medicines : null,
    };
  }

  // Health & Auth
  app.get('/api/actuator/health', (_req, res) => res.json({ status: 'UP' }));

  app.post('/api/accounts/login', (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return errorJson(res, 400, 'Username and password are required');
    }
    const account = accounts.find((a) => a.username.toLowerCase() === String(username).trim().toLowerCase());
    if (!account || !bcrypt.compareSync(String(password), account.passwordHash)) {
      return res.status(401).json({ status: 401, error: 'Unauthorized', message: 'Invalid username or password' });
    }
    const token = jwt.sign({ sub: account.username, role: account.role }, JWT_SECRET, { expiresIn: '24h' });
    return res.json({ token, username: account.username, role: account.role });
  });

  // Staff Accounts (ADMIN only)
  app.get('/api/accounts', requireAuth, requireRoles('ADMIN'), (_req, res) => {
    res.json(accounts.map(({ id, username, email, role }) => ({ id, username, email, role })));
  });

  app.post('/api/accounts', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const { username, email, password, role } = req.body || {};
    if (!username || !email || !password || !role) {
      return errorJson(res, 400, 'Username, email, password, and role are required');
    }
    const normUser = String(username).trim();
    const normEmail = String(email).trim();
    if (accounts.some((a) => a.username.toLowerCase() === normUser.toLowerCase())) {
      return errorJson(res, 409, 'Username already exists');
    }
    if (accounts.some((a) => a.email.toLowerCase() === normEmail.toLowerCase())) {
      return errorJson(res, 409, 'Email already registered');
    }
    const upperRole = String(role).toUpperCase() as Role;
    if (!['ADMIN', 'DOCTOR', 'NURSE'].includes(upperRole)) {
      return errorJson(res, 400, 'Role must be ADMIN, DOCTOR, or NURSE');
    }
    const created: AccountEntity = {
      id: nextId.account++,
      username: normUser,
      email: normEmail,
      passwordHash: bcrypt.hashSync(String(password), 8),
      role: upperRole,
    };
    accounts.push(created);
    return res.json({ id: created.id, username: created.username, email: created.email, role: created.role });
  });

  app.delete('/api/accounts/:id', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const idx = accounts.findIndex((a) => a.id === id);
    if (idx === -1) return errorJson(res, 404, 'Account not found');
    if (accounts[idx].username.toLowerCase() === req.user?.username.toLowerCase()) {
      return errorJson(res, 409, 'Cannot delete your own active account');
    }
    accounts.splice(idx, 1);
    return res.status(204).end();
  });

  // Dashboard
  app.get('/api/dashboard/overview', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), (req: AuthedRequest, res) => {
    const role = req.user!.role;
    const isDoctor = role === 'DOCTOR';
    const isAdmin = role === 'ADMIN';

    const patientsThisWeek = Array.from({ length: 7 }, (_, i) => {
      const day = addDaysIso(today, -(6 - i));
      const d = new Date(`${day}T00:00:00Z`);
      return {
        label: DAYS[d.getUTCDay()].toUpperCase(),
        value: visits.filter((v) => v.visitDate === day).length,
      };
    });

    const diagCounts = new Map<string, number>();
    if (isDoctor) {
      for (const v of visits) {
        if (v.diagnosis && v.diagnosis.trim()) {
          const k = v.diagnosis.trim();
          diagCounts.set(k, (diagCounts.get(k) ?? 0) + 1);
        }
      }
    }
    const commonDiseases = Array.from(diagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value]) => ({ label, value }));

    const ageDistribution =
      isDoctor || isAdmin
        ? [
            { label: '0-18', value: patients.filter((p) => p.age <= 18).length },
            { label: '19-35', value: patients.filter((p) => p.age >= 19 && p.age <= 35).length },
            { label: '36-60', value: patients.filter((p) => p.age >= 36 && p.age <= 60).length },
            { label: '60+', value: patients.filter((p) => p.age > 60).length },
          ]
        : [];

    const genderDistribution =
      isDoctor || isAdmin
        ? [
            { label: 'Male', value: patients.filter((p) => p.gender.toLowerCase() === 'male').length },
            { label: 'Female', value: patients.filter((p) => p.gender.toLowerCase() === 'female').length },
            {
              label: 'Other',
              value: patients.filter(
                (p) => p.gender.toLowerCase() !== 'male' && p.gender.toLowerCase() !== 'female'
              ).length,
            },
          ]
        : [];

    const recentActivity = isDoctor
      ? [...visits]
          .sort((a, b) => b.visitDate.localeCompare(a.visitDate) || b.id - a.id)
          .slice(0, 10)
          .map((v) => ({
            title: `Visit for ${patients.find((p) => p.id === v.patientId)?.name ?? 'Patient'}`,
            subtitle: safeText(v.diagnosis, 'Diagnosis pending'),
            status: v.aiSummary ? 'Summary Generated' : 'Visit Recorded',
            timestamp: formatDate(v.visitDate),
          }))
      : [];

    const monthlyVisits = Array.from({ length: 6 }, (_, i) => {
      const ref = new Date();
      ref.setUTCMonth(ref.getUTCMonth() - (5 - i));
      const ym = ref.toISOString().slice(0, 7);
      return {
        label: MONTHS[ref.getUTCMonth()].toUpperCase(),
        value: visits.filter((v) => v.visitDate.startsWith(ym)).length,
      };
    });

    res.json({
      totalPatients: patients.length,
      totalDoctors: doctors.length,
      totalNurses: accounts.filter((a) => a.role === 'NURSE').length,
      todaysAppointments: appointments.filter((a) => a.appointmentDate === today).length,
      pendingFollowUps: followUps.filter((f) => f.status === 'SCHEDULED').length,
      overdueFollowUps: followUps.filter((f) => f.status === 'SCHEDULED' && f.scheduledDate < today).length,
      pendingInvestigations: investigations.filter((i) => i.status !== 'REVIEWED').length,
      patientsSeenToday: visits.filter((v) => v.visitDate === today).length,
      recentVisits: visits.length,
      aiSummariesGenerated: visits.filter((v) => Boolean(v.aiSummary && v.aiSummary.trim())).length,
      recentActivity,
      patientsThisWeek,
      commonDiseases,
      ageDistribution,
      genderDistribution,
      monthlyVisits,
    });
  });

  // Patients
  app.get('/api/patients', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), (_req, res) => {
    res.json(patients);
  });

  app.get('/api/patients/search', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), (req, res) => {
    const q = String(req.query.query || '').trim().toLowerCase();
    if (!q) return res.json(patients);
    const numId = Number(q);
    if (Number.isInteger(numId) && String(numId) === q) {
      return res.json(patients.filter((p) => p.id === numId));
    }
    return res.json(
      patients.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.phoneNumber.toLowerCase().includes(q) ||
          p.bloodGroup.toLowerCase().includes(q)
      )
    );
  });

  app.get('/api/patients/:id', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), (req, res) => {
    const patient = patients.find((p) => p.id === Number(req.params.id));
    if (!patient) return errorJson(res, 404, 'Patient not found');
    return res.json(patient);
  });

  app.get('/api/patients/:id/profile', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), (req: AuthedRequest, res) => {
    const profile = buildPatientProfile(Number(req.params.id), req.user!.role);
    if (!profile) return errorJson(res, 404, 'Patient not found');
    return res.json(profile);
  });

  app.post('/api/patients', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const b = req.body || {};
    if (!b.name || !b.gender || !b.age || !b.bloodGroup || !b.phoneNumber || !b.address) {
      return errorJson(res, 400, 'Name, gender, age, bloodGroup, phoneNumber, and address are required');
    }
    const phone = String(b.phoneNumber).trim();
    if (patients.some((p) => p.phoneNumber === phone)) {
      return errorJson(res, 409, 'A patient with this phone number already exists');
    }
    const created: PatientEntity = {
      id: nextId.patient++,
      name: String(b.name).trim(),
      gender: String(b.gender).trim(),
      age: Number(b.age),
      bloodGroup: String(b.bloodGroup).trim(),
      phoneNumber: phone,
      address: String(b.address).trim(),
      knownAllergies: b.knownAllergies ? String(b.knownAllergies).trim() : null,
      chronicDiseases: b.chronicDiseases ? String(b.chronicDiseases).trim() : null,
      primaryDoctorName: b.primaryDoctorName ? String(b.primaryDoctorName).trim() : null,
      riskStatus: 'Monitor',
    };
    patients.push(created);
    return res.json(created);
  });

  app.put('/api/patients/:id', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const existing = patients.find((p) => p.id === id);
    if (!existing) return errorJson(res, 404, 'Patient not found');
    const b = req.body || {};
    const phone = String(b.phoneNumber ?? existing.phoneNumber).trim();
    if (patients.some((p) => p.id !== id && p.phoneNumber === phone)) {
      return errorJson(res, 409, 'Another patient already uses this phone number');
    }
    existing.name = String(b.name ?? existing.name).trim();
    existing.gender = String(b.gender ?? existing.gender).trim();
    existing.age = Number(b.age ?? existing.age);
    existing.bloodGroup = String(b.bloodGroup ?? existing.bloodGroup).trim();
    existing.phoneNumber = phone;
    existing.address = String(b.address ?? existing.address).trim();
    existing.knownAllergies = b.knownAllergies !== undefined ? (b.knownAllergies ? String(b.knownAllergies).trim() : null) : existing.knownAllergies;
    existing.chronicDiseases = b.chronicDiseases !== undefined ? (b.chronicDiseases ? String(b.chronicDiseases).trim() : null) : existing.chronicDiseases;
    existing.primaryDoctorName = b.primaryDoctorName !== undefined ? (b.primaryDoctorName ? String(b.primaryDoctorName).trim() : null) : existing.primaryDoctorName;
    return res.json(existing);
  });

  app.delete('/api/patients/:id', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const idx = patients.findIndex((p) => p.id === id);
    if (idx === -1) return errorJson(res, 404, 'Patient not found');
    if (visits.some((v) => v.patientId === id)) {
      return errorJson(res, 409, 'Cannot delete a patient with clinical visit history');
    }
    patients.splice(idx, 1);
    return res.status(204).end();
  });

  // Doctors
  app.get('/api/doctors', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), (_req, res) => {
    res.json(doctors);
  });

  app.post('/api/doctors', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const b = req.body || {};
    if (!b.name || !b.specialization || !b.qualification || !b.phoneNumber || !b.email) {
      return errorJson(res, 400, 'All doctor fields are required');
    }
    const email = String(b.email).trim().toLowerCase();
    if (doctors.some((d) => d.email.toLowerCase() === email)) {
      return errorJson(res, 409, 'A doctor with this email already exists');
    }
    const created: DoctorEntity = {
      id: nextId.doctor++,
      name: String(b.name).trim(),
      specialization: String(b.specialization).trim(),
      qualification: String(b.qualification).trim(),
      experience: Number(b.experience ?? 0),
      phoneNumber: String(b.phoneNumber).trim(),
      email: String(b.email).trim(),
    };
    doctors.push(created);
    return res.json(created);
  });

  app.put('/api/doctors/:id', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const existing = doctors.find((d) => d.id === id);
    if (!existing) return errorJson(res, 404, 'Doctor not found');
    const b = req.body || {};
    existing.name = String(b.name ?? existing.name).trim();
    existing.specialization = String(b.specialization ?? existing.specialization).trim();
    existing.qualification = String(b.qualification ?? existing.qualification).trim();
    existing.experience = Number(b.experience ?? existing.experience);
    existing.phoneNumber = String(b.phoneNumber ?? existing.phoneNumber).trim();
    existing.email = String(b.email ?? existing.email).trim();
    return res.json(existing);
  });

  app.delete('/api/doctors/:id', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const idx = doctors.findIndex((d) => d.id === id);
    if (idx === -1) return errorJson(res, 404, 'Doctor not found');
    if (visits.some((v) => v.doctorId === id)) {
      return errorJson(res, 409, 'Cannot delete a doctor who has recorded patient visits');
    }
    doctors.splice(idx, 1);
    return res.status(204).end();
  });

  // Appointments
  app.get('/api/appointments', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), (_req, res) => {
    res.json(appointments);
  });

  app.post('/api/appointments', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const b = req.body || {};
    const patientId = Number(b.patient?.id ?? b.patientId);
    const doctorId = Number(b.doctor?.id ?? b.doctorId);
    const patient = patients.find((p) => p.id === patientId) ?? patients.find((p) => p.name === b.patientName);
    const doctor = doctors.find((d) => d.id === doctorId) ?? doctors.find((d) => d.name === b.doctorName);
    if (!patient || !doctor || !b.appointmentDate) {
      return errorJson(res, 400, 'Patient, doctor, and appointmentDate are required');
    }
    const created: AppointmentEntity = {
      id: nextId.appointment++,
      patientId: patient.id,
      doctorId: doctor.id,
      patientName: patient.name,
      doctorName: doctor.name,
      appointmentDate: String(b.appointmentDate),
      appointmentTime: b.appointmentTime ? String(b.appointmentTime) : null,
      reason: String(b.reason ?? ''),
      status: 'PENDING',
    };
    appointments.push(created);
    return res.json(created);
  });

  app.put('/api/appointments/:id/status', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const existing = appointments.find((a) => a.id === Number(req.params.id));
    if (!existing) return errorJson(res, 404, 'Appointment not found');
    const status = String(req.query.status || '').toUpperCase() as AppointmentStatus;
    if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
      return errorJson(res, 400, 'Invalid appointment status');
    }
    existing.status = status;
    return res.json(existing);
  });

  app.delete('/api/appointments/:id', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const idx = appointments.findIndex((a) => a.id === id);
    if (idx === -1) return errorJson(res, 404, 'Appointment not found');
    appointments.splice(idx, 1);
    return res.status(204).end();
  });

  // Visits & Queues
  app.post('/api/visits/checkin', requireAuth, requireRoles('ADMIN'), (req, res) => {
    const { patientId, doctorId, appointmentId } = req.body || {};
    const pId = Number(patientId);
    const dId = Number(doctorId);
    const patient = patients.find((p) => p.id === pId);
    const doctor = doctors.find((d) => d.id === dId);
    if (!patient || !doctor) return errorJson(res, 404, 'Patient or doctor not found');
    if (visits.some((v) => v.patientId === pId && v.visitDate === today && v.status !== 'COMPLETED')) {
      return errorJson(res, 409, "Patient already has an active check-in in today's queue");
    }
    const maxToken = visits
      .filter((v) => v.visitDate === today && v.tokenNumber !== null)
      .reduce((max, v) => Math.max(max, v.tokenNumber ?? 0), 0);

    let apptId: number | null = null;
    if (appointmentId) {
      const appt = appointments.find((a) => a.id === Number(appointmentId));
      if (!appt) return errorJson(res, 404, 'Appointment not found');
      appt.status = 'APPROVED';
      apptId = appt.id;
    }

    const created: VisitEntity = {
      id: nextId.visit++,
      patientId: patient.id,
      doctorId: doctor.id,
      appointmentId: apptId,
      doctorName: doctor.name,
      visitDate: today,
      status: 'VITALS_PENDING',
      tokenNumber: maxToken + 1,
      checkInTime: new Date().toISOString(),
      vitalsRecordedAt: null,
      consultationStartedAt: null,
      consultationCompletedAt: null,
      symptoms: '',
      diagnosis: '',
      medicines: '',
      doctorNotes: null,
      followUpDate: null,
      followUpNotes: null,
      aiSummary: null,
    };
    visits.push(created);
    return res.json(serializeQueueVisit(created, false));
  });

  app.get('/api/visits/queue/today', requireAuth, requireRoles('ADMIN', 'DOCTOR'), (req: AuthedRequest, res) => {
    const includeClinical = req.user!.role === 'DOCTOR';
    const list = visits
      .filter((v) => v.visitDate === today)
      .sort((a, b) => (a.tokenNumber ?? 999) - (b.tokenNumber ?? 999))
      .map((v) => serializeQueueVisit(v, includeClinical));
    res.json(list);
  });

  app.get('/api/visits/queue/vitals-pending', requireAuth, requireRoles('NURSE', 'ADMIN'), (_req, res) => {
    const list = visits
      .filter((v) => v.visitDate === today && v.status === 'VITALS_PENDING')
      .sort((a, b) => (a.tokenNumber ?? 999) - (b.tokenNumber ?? 999))
      .map((v) => serializeQueueVisit(v, false));
    res.json(list);
  });

  app.get('/api/visits/queue/ready-for-doctor', requireAuth, requireRoles('DOCTOR'), (_req, res) => {
    const list = visits
      .filter((v) => v.visitDate === today && v.status === 'READY_FOR_DOCTOR')
      .sort((a, b) => (a.tokenNumber ?? 999) - (b.tokenNumber ?? 999))
      .map((v) => serializeQueueVisit(v, true));
    res.json(list);
  });

  app.get('/api/visits/queue/in-consultation', requireAuth, requireRoles('DOCTOR'), (_req, res) => {
    const list = visits
      .filter((v) => v.visitDate === today && v.status === 'IN_CONSULTATION')
      .sort((a, b) => (a.tokenNumber ?? 999) - (b.tokenNumber ?? 999))
      .map((v) => serializeQueueVisit(v, true));
    res.json(list);
  });

  app.put('/api/visits/:id/start-consultation', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const visit = visits.find((v) => v.id === Number(req.params.id));
    if (!visit) return errorJson(res, 404, 'Visit not found');
    if (visit.status === 'IN_CONSULTATION') return res.json(serializeQueueVisit(visit, true));
    if (visit.status !== 'READY_FOR_DOCTOR') {
      return errorJson(res, 409, `Consultation can only start after vitals are recorded. Current status: ${visit.status}`);
    }
    visit.status = 'IN_CONSULTATION';
    visit.consultationStartedAt = new Date().toISOString();
    return res.json(serializeQueueVisit(visit, true));
  });

  app.put('/api/visits/:id/complete', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const visit = visits.find((v) => v.id === Number(req.params.id));
    if (!visit) return errorJson(res, 404, 'Visit not found');
    if (visit.status !== 'IN_CONSULTATION') {
      return errorJson(res, 409, `A consultation must be started before it can be completed. Current status: ${visit.status}`);
    }
    const b = req.body || {};
    if (!b.symptoms || !String(b.symptoms).trim() || !b.diagnosis || !String(b.diagnosis).trim()) {
      return errorJson(res, 400, 'Symptoms and diagnosis are required');
    }
    visit.symptoms = String(b.symptoms).trim();
    visit.diagnosis = String(b.diagnosis).trim();
    visit.medicines = b.medicines ? String(b.medicines).trim() : '';
    visit.doctorNotes = b.doctorNotes ?? null;
    visit.followUpDate = b.followUpDate ?? null;
    visit.followUpNotes = b.followUpNotes ?? null;
    visit.status = 'COMPLETED';
    visit.consultationCompletedAt = new Date().toISOString();

    if (visit.followUpDate && !followUps.some((f) => f.originVisitId === visit.id)) {
      followUps.push({
        id: nextId.followUp++,
        originVisitId: visit.id,
        patientId: visit.patientId,
        doctorId: visit.doctorId,
        scheduledDate: visit.followUpDate,
        reason: visit.followUpNotes,
        status: 'SCHEDULED',
        confirmedReturnVisitId: null,
        confirmedBy: null,
        confirmedAt: null,
        cancellationReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        outreachAttempts: [],
      });
    }
    return res.json(serializeQueueVisit(visit, true));
  });

  app.post('/api/visits', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const b = req.body || {};
    const patient = patients.find((p) => p.id === Number(b.patient?.id));
    const doctor = doctors.find((d) => d.id === Number(b.doctor?.id));
    if (!patient || !doctor) return errorJson(res, 400, 'Valid patient and doctor are required');
    const created: VisitEntity = {
      id: nextId.visit++,
      patientId: patient.id,
      doctorId: doctor.id,
      appointmentId: null,
      doctorName: doctor.name,
      visitDate: b.visitDate || today,
      status: b.status || 'COMPLETED',
      tokenNumber: null,
      checkInTime: new Date().toISOString(),
      vitalsRecordedAt: null,
      consultationStartedAt: null,
      consultationCompletedAt: new Date().toISOString(),
      symptoms: String(b.symptoms ?? ''),
      diagnosis: String(b.diagnosis ?? ''),
      medicines: String(b.medicines ?? ''),
      doctorNotes: b.doctorNotes ?? null,
      followUpDate: b.followUpDate ?? null,
      followUpNotes: b.followUpNotes ?? null,
      aiSummary: null,
    };
    visits.push(created);
    if (created.status === 'COMPLETED' && created.followUpDate && !followUps.some((f) => f.originVisitId === created.id)) {
      followUps.push({
        id: nextId.followUp++,
        originVisitId: created.id,
        patientId: created.patientId,
        doctorId: created.doctorId,
        scheduledDate: created.followUpDate,
        reason: created.followUpNotes,
        status: 'SCHEDULED',
        confirmedReturnVisitId: null,
        confirmedBy: null,
        confirmedAt: null,
        cancellationReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        outreachAttempts: [],
      });
    }
    return res.json(serializeQueueVisit(created, true));
  });

  app.get('/api/visits', requireAuth, requireRoles('DOCTOR'), (_req, res) => res.json(visits));
  app.get('/api/visits/:id', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const v = visits.find((item) => item.id === Number(req.params.id));
    if (!v) return errorJson(res, 404, 'Visit not found');
    return res.json(v);
  });

  app.post('/api/visits/:id/ai-summary', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const v = visits.find((item) => item.id === Number(req.params.id));
    if (!v) return errorJson(res, 404, 'Visit not found');
    const summary = buildStructuredSummary(v.patientId, v.id);
    v.aiSummary = summary;
    return res.json({ summary });
  });

  // Vitals
  app.get('/api/vitals', requireAuth, requireRoles('NURSE', 'DOCTOR'), (_req, res) => res.json(vitalsList));

  app.post('/api/vitals', requireAuth, requireRoles('NURSE'), (req, res) => {
    const b = req.body || {};
    const visitId = Number(b.visit?.id);
    const visit = visits.find((v) => v.id === visitId);
    if (!visit) return errorJson(res, 404, 'Visit not found');
    if (vitalsList.some((vt) => vt.visitId === visitId)) {
      return errorJson(res, 409, 'Vitals have already been recorded for this visit. Update the existing record instead.');
    }
    if (!/^\d{2,3}\/\d{2,3}$/.test(String(b.bloodPressure || '').trim())) {
      return errorJson(res, 400, 'Blood pressure must be in format systolic/diastolic (e.g., 120/80)');
    }
    const created: VitalsEntity = {
      id: nextId.vitals++,
      visitId,
      bloodPressure: String(b.bloodPressure).trim(),
      heartRate: Number(b.heartRate),
      pulseRate: Number(b.pulseRate || b.heartRate),
      respiratoryRate: Number(b.respiratoryRate),
      temperature: Number(b.temperature),
      oxygenSaturation: Number(b.oxygenSaturation),
      heightCm: Number(b.heightCm),
      weight: Number(b.weight),
      nurseNotes: b.nurseNotes ? String(b.nurseNotes) : null,
      recordedAt: new Date().toISOString(),
    };
    vitalsList.push(created);
    if (visit.status === 'VITALS_PENDING') {
      visit.status = 'READY_FOR_DOCTOR';
      visit.vitalsRecordedAt = created.recordedAt;
    }
    return res.json(created);
  });

  // Prescriptions (DOCTOR only)
  app.get('/api/prescriptions', requireAuth, requireRoles('DOCTOR'), (_req, res) => res.json(prescriptions));

  app.post('/api/prescriptions', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const b = req.body || {};
    const visitId = Number(b.visit?.id);
    const visit = visits.find((v) => v.id === visitId);
    if (!visit) return errorJson(res, 404, 'Visit not found');
    if (!b.medicineName || !b.dosage || !b.duration) {
      return errorJson(res, 400, 'Medicine name, dosage, and duration are required');
    }
    const created: PrescriptionEntity = {
      id: nextId.prescription++,
      visitId,
      medicineName: String(b.medicineName).trim(),
      dosage: String(b.dosage).trim(),
      duration: String(b.duration).trim(),
      instructions: b.instructions ? String(b.instructions).trim() : null,
    };
    prescriptions.push(created);
    return res.json(created);
  });

  app.delete('/api/prescriptions/:id', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const id = Number(req.params.id);
    const idx = prescriptions.findIndex((p) => p.id === id);
    if (idx === -1) return errorJson(res, 404, 'Prescription not found');
    prescriptions.splice(idx, 1);
    return res.status(204).end();
  });

  // Follow-ups
  app.get('/api/follow-ups', requireAuth, requireRoles('ADMIN', 'NURSE', 'DOCTOR'), (req, res) => {
    const bucket = String(req.query.bucket || 'ALL').toUpperCase();
    const mapped = [...followUps]
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.id - b.id)
      .map(mapFollowUp);
    if (!bucket || bucket === 'ALL') return res.json(mapped);
    return res.json(mapped.filter((item) => item.bucket === bucket));
  });

  app.get('/api/follow-ups/patient/:patientId', requireAuth, requireRoles('ADMIN', 'NURSE', 'DOCTOR'), (req, res) => {
    const pid = Number(req.params.patientId);
    const list = followUps
      .filter((f) => f.patientId === pid)
      .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate) || b.id - a.id)
      .map(mapFollowUp);
    res.json(list);
  });

  app.post('/api/follow-ups', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const { originVisitId, scheduledDate, reason } = req.body || {};
    const visit = visits.find((v) => v.id === Number(originVisitId));
    if (!visit) return errorJson(res, 404, 'Origin visit not found');
    if (visit.status !== 'COMPLETED') {
      return errorJson(res, 409, 'Follow-up can only be scheduled for a completed visit');
    }
    if (followUps.some((f) => f.originVisitId === visit.id)) {
      return errorJson(res, 409, 'A follow-up already exists for this visit');
    }
    if (!scheduledDate || String(scheduledDate) < visit.visitDate) {
      return errorJson(res, 400, 'Follow-up date cannot be before the visit date');
    }
    const created: FollowUpEntity = {
      id: nextId.followUp++,
      originVisitId: visit.id,
      patientId: visit.patientId,
      doctorId: visit.doctorId,
      scheduledDate: String(scheduledDate),
      reason: reason ? String(reason) : null,
      status: 'SCHEDULED',
      confirmedReturnVisitId: null,
      confirmedBy: null,
      confirmedAt: null,
      cancellationReason: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      outreachAttempts: [],
    };
    followUps.push(created);
    visit.followUpDate = created.scheduledDate;
    visit.followUpNotes = created.reason;
    return res.json(mapFollowUp(created));
  });

  app.put('/api/follow-ups/:id/reschedule', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const f = followUps.find((item) => item.id === Number(req.params.id));
    if (!f) return errorJson(res, 404, 'Follow-up not found');
    if (f.status !== 'SCHEDULED') return errorJson(res, 409, 'Only scheduled follow-ups can be rescheduled');
    const origin = visits.find((v) => v.id === f.originVisitId);
    const { scheduledDate, reason } = req.body || {};
    if (!scheduledDate || (origin && String(scheduledDate) < origin.visitDate)) {
      return errorJson(res, 400, 'Follow-up date cannot be before the original visit date');
    }
    f.scheduledDate = String(scheduledDate);
    if (reason) f.reason = String(reason);
    f.updatedAt = new Date().toISOString();
    if (origin) {
      origin.followUpDate = f.scheduledDate;
      if (reason) origin.followUpNotes = String(reason);
    }
    return res.json(mapFollowUp(f));
  });

  app.put('/api/follow-ups/:id/cancel', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const f = followUps.find((item) => item.id === Number(req.params.id));
    if (!f) return errorJson(res, 404, 'Follow-up not found');
    if (f.status !== 'SCHEDULED') return errorJson(res, 409, 'Only scheduled follow-ups can be cancelled');
    f.status = 'CANCELLED';
    f.cancellationReason = req.body?.cancellationReason?.trim() || 'Cancelled by doctor';
    f.updatedAt = new Date().toISOString();
    return res.json(mapFollowUp(f));
  });

  app.put('/api/follow-ups/:id/complete', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const f = followUps.find((item) => item.id === Number(req.params.id));
    if (!f) return errorJson(res, 404, 'Follow-up not found');
    if (f.status !== 'SCHEDULED') return errorJson(res, 409, 'Only scheduled follow-ups can be completed');
    f.status = 'COMPLETED';
    f.updatedAt = new Date().toISOString();
    return res.json(mapFollowUp(f));
  });

  app.post('/api/follow-ups/:id/outreach', requireAuth, requireRoles('NURSE', 'DOCTOR', 'ADMIN'), (req: AuthedRequest, res) => {
    const f = followUps.find((item) => item.id === Number(req.params.id));
    if (!f) return errorJson(res, 404, 'Follow-up not found');
    if (f.status !== 'SCHEDULED') return errorJson(res, 409, 'Outreach can only be recorded for scheduled follow-ups');
    const { channel, outcome, notes } = req.body || {};
    if (!channel || !outcome) return errorJson(res, 400, 'Channel and outcome are required');
    f.outreachAttempts.unshift({
      id: nextId.outreach++,
      attemptTime: new Date().toISOString(),
      channel,
      outcome,
      notes: notes ? String(notes) : null,
      recordedBy: req.user!.username,
    });
    f.updatedAt = new Date().toISOString();
    return res.json(mapFollowUp(f));
  });

  app.post('/api/follow-ups/:id/confirm-return', requireAuth, requireRoles('ADMIN', 'NURSE', 'DOCTOR'), (req: AuthedRequest, res) => {
    const f = followUps.find((item) => item.id === Number(req.params.id));
    if (!f) return errorJson(res, 404, 'Follow-up not found');
    if (f.status !== 'SCHEDULED') return errorJson(res, 409, 'Only scheduled follow-ups can confirm a return visit');
    if (f.confirmedReturnVisitId) return errorJson(res, 409, 'A return visit is already linked to this follow-up');
    const returnVisit = visits.find((v) => v.id === Number(req.body?.returnVisitId));
    if (!returnVisit) return errorJson(res, 404, 'Return visit not found');
    if (returnVisit.patientId !== f.patientId) {
      return errorJson(res, 400, 'Return visit belongs to a different patient');
    }
    if (returnVisit.id === f.originVisitId) {
      return errorJson(res, 400, 'Origin visit cannot be linked as its own return visit');
    }
    const origin = visits.find((v) => v.id === f.originVisitId);
    if (origin && returnVisit.visitDate < origin.visitDate) {
      return errorJson(res, 400, 'Return visit date cannot precede the original visit date');
    }
    if (followUps.some((other) => other.confirmedReturnVisitId === returnVisit.id)) {
      return errorJson(res, 409, 'This visit is already confirmed as the return visit for another follow-up');
    }
    f.confirmedReturnVisitId = returnVisit.id;
    f.confirmedBy = req.user!.username;
    f.confirmedAt = new Date().toISOString();
    f.status = 'COMPLETED';
    f.updatedAt = f.confirmedAt;
    return res.json(mapFollowUp(f));
  });

  // Investigations
  app.get('/api/investigations', requireAuth, requireRoles('DOCTOR', 'NURSE'), (req: AuthedRequest, res) => {
    const includeNotes = req.user!.role === 'DOCTOR';
    const statusFilter = req.query.status ? String(req.query.status).toUpperCase() : null;
    const filtered = statusFilter
      ? investigations.filter((i) => i.status === statusFilter).sort((a, b) => a.requestedAt.localeCompare(b.requestedAt))
      : [...investigations].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt) || b.id - a.id);
    res.json(filtered.map((inv) => mapInvestigation(inv, includeNotes)));
  });

  app.get('/api/investigations/patient/:patientId', requireAuth, requireRoles('DOCTOR', 'NURSE'), (req: AuthedRequest, res) => {
    const includeNotes = req.user!.role === 'DOCTOR';
    const pid = Number(req.params.patientId);
    res.json(
      investigations
        .filter((i) => i.patientId === pid)
        .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
        .map((inv) => mapInvestigation(inv, includeNotes))
    );
  });

  app.post('/api/investigations', requireAuth, requireRoles('DOCTOR'), (req: AuthedRequest, res) => {
    const b = req.body || {};
    const visit = visits.find((v) => v.id === Number(b.visitId));
    if (!visit) return errorJson(res, 404, 'Visit not found');
    if (!b.testName || !String(b.testName).trim()) {
      return errorJson(res, 400, 'Test name is required');
    }
    const created: InvestigationEntity = {
      id: nextId.investigation++,
      visitId: visit.id,
      patientId: visit.patientId,
      testName: String(b.testName).trim(),
      category: b.category ? String(b.category).trim() : 'General',
      labSource: b.labSource === 'EXTERNAL_LAB' ? 'EXTERNAL_LAB' : 'PHC_LAB',
      status: 'REQUESTED',
      requestNotes: b.requestNotes ? String(b.requestNotes).trim() : null,
      requestedBy: req.user!.username,
      requestedAt: new Date().toISOString(),
      resultValue: null,
      referenceRange: null,
      interpretationFlag: 'NORMAL',
      externalReportRef: null,
      recordedBy: null,
      recordedAt: null,
      doctorReviewNotes: null,
      reviewedBy: null,
      reviewedAt: null,
    };
    investigations.push(created);
    return res.json(mapInvestigation(created, true));
  });

  app.put('/api/investigations/:id/result', requireAuth, requireRoles('NURSE', 'DOCTOR'), (req: AuthedRequest, res) => {
    const inv = investigations.find((i) => i.id === Number(req.params.id));
    if (!inv) return errorJson(res, 404, 'Investigation not found');
    const b = req.body || {};
    if (!b.resultValue || !String(b.resultValue).trim()) {
      return errorJson(res, 400, 'Result value is required');
    }
    inv.resultValue = String(b.resultValue).trim();
    inv.referenceRange = b.referenceRange ? String(b.referenceRange).trim() : null;
    inv.interpretationFlag = b.interpretationFlag ? String(b.interpretationFlag).trim().toUpperCase() : 'NORMAL';
    inv.externalReportRef = b.externalReportRef ? String(b.externalReportRef).trim() : null;
    inv.recordedBy = req.user!.username;
    inv.recordedAt = new Date().toISOString();
    inv.status = 'RESULT_RECORDED';
    return res.json(mapInvestigation(inv, req.user!.role === 'DOCTOR'));
  });

  app.put('/api/investigations/:id/review', requireAuth, requireRoles('DOCTOR'), (req: AuthedRequest, res) => {
    const inv = investigations.find((i) => i.id === Number(req.params.id));
    if (!inv) return errorJson(res, 404, 'Investigation not found');
    if (inv.status === 'REQUESTED') {
      return errorJson(res, 409, 'Cannot review an investigation before a result is recorded');
    }
    inv.doctorReviewNotes = req.body?.doctorReviewNotes ? String(req.body.doctorReviewNotes).trim() : null;
    inv.reviewedBy = req.user!.username;
    inv.reviewedAt = new Date().toISOString();
    inv.status = 'REVIEWED';
    return res.json(mapInvestigation(inv, true));
  });

  // Clinical Summary & PDF Exports (DOCTOR only)
  app.post('/api/ai/patient-summary/:patientId', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const patientId = Number(req.params.patientId);
    const visitId = req.query.visitId ? Number(req.query.visitId) : null;
    const summary = buildStructuredSummary(patientId, visitId);
    if (!summary) return errorJson(res, 404, 'Patient not found');
    if (visitId) {
      const visit = visits.find((v) => v.id === visitId);
      if (visit) visit.aiSummary = summary;
    }
    return res.json({ summary });
  });

  app.get('/api/exports/patients/:patientId/history.pdf', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const patientId = Number(req.params.patientId);
    const summary = buildStructuredSummary(patientId, null);
    if (!summary) return errorJson(res, 404, 'Patient not found');
    const pdf = buildMinimalPdf('PHC Longitudinal Patient Summary', summary.split('\n'));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=patient-history-${patientId}.pdf`);
    return res.send(pdf);
  });

  app.get('/api/exports/visits/:visitId/prescription.pdf', requireAuth, requireRoles('DOCTOR'), (req, res) => {
    const visitId = Number(req.params.visitId);
    const visit = visits.find((v) => v.id === visitId);
    if (!visit) return errorJson(res, 404, 'Visit not found');
    const patient = patients.find((p) => p.id === visit.patientId);
    const visitPrescriptions = prescriptions.filter((p) => p.visitId === visitId);
    const lines = [
      `Patient: ${patient?.name ?? 'Unknown'} (${patient?.age ?? '-'} yrs / ${patient?.gender ?? '-'})`,
      `Visit Date: ${formatDate(visit.visitDate)}`,
      `Doctor: ${visit.doctorName}`,
      `Known Allergies: ${safeText(patient?.knownAllergies, 'None recorded')}`,
      '',
      `Diagnosis: ${safeText(visit.diagnosis, 'n/a')}`,
      `Symptoms: ${safeText(visit.symptoms, 'n/a')}`,
      '',
      'Prescribed Medicines:',
      ...(visitPrescriptions.length > 0
        ? visitPrescriptions.map((p) => `- ${p.medicineName} | ${p.dosage} | ${p.duration} (${safeText(p.instructions, 'As directed')})`)
        : [safeText(visit.medicines, 'No structured prescription items recorded.')]),
    ];
    const pdf = buildMinimalPdf('PHC Outpatient Prescription', lines);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=prescription-${visitId}.pdf`);
    return res.send(pdf);
  });

  // Catch unknown /api routes with JSON 404
  app.use('/api', (_req, res) => {
    errorJson(res, 404, 'API endpoint not found');
  });

  return app;
}

async function startServer() {
  const app = createPhcApp();
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'));
  const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.CONTROL_PLANE_PORT);

  app.get('/favicon.ico', (_req, res) => {
    const svgIcon = path.resolve(__dirname, 'frontend', 'public', 'favicon.svg');
    if (fs.existsSync(svgIcon)) {
      res.type('image/svg+xml');
      return res.sendFile(svgIcon);
    }
    return res.status(204).end();
  });

  app.get('/phc-continuity-system.zip', (_req, res) => {
    const zipPath = path.resolve(__dirname, 'frontend', 'public', 'phc-continuity-system.zip');
    if (fs.existsSync(zipPath)) {
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="phc-continuity-system.zip"');
      return res.sendFile(zipPath);
    }
    return res.status(404).json({ status: 404, error: 'Not Found', message: 'Archive not generated yet' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(__dirname, 'vite.config.ts'),
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`PHC Continuity System running at http://0.0.0.0:${port}`);
  });
}

const isEntryPoint =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === __filename;

if (isEntryPoint) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
