import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createPhcApp } from '../server.ts';

let server: http.Server;
let baseUrl = '';

async function req(
  method: string,
  path: string,
  token?: string,
  body?: unknown
): Promise<{ status: number; json: any; text: string; contentType: string | null }> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json, text, contentType: res.headers.get('content-type') };
}

async function login(username: string, password: string): Promise<string> {
  const r = await req('POST', '/api/accounts/login', undefined, { username, password });
  assert.equal(r.status, 200);
  assert.ok(r.json.token);
  return r.json.token;
}

describe('PHC Continuity System API & RBAC Workflow', () => {
  before(async () => {
    const app = createPhcApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('rejects unauthenticated requests and invalid passwords', async () => {
    const unauth = await req('GET', '/api/patients');
    assert.equal(unauth.status, 401);

    const badLogin = await req('POST', '/api/accounts/login', undefined, {
      username: 'doctor1',
      password: 'wrong-password',
    });
    assert.equal(badLogin.status, 401);
  });

  it('enforces backend RBAC across ADMIN, NURSE, and DOCTOR', async () => {
    const adminToken = await login('admin', 'admin123');
    const nurseToken = await login('nurse1', 'nurse123');
    const doctorToken = await login('doctor1', 'doctor123');

    // Nurse cannot prescribe, complete consultations, or export clinical PDFs
    assert.equal(
      (
        await req('POST', '/api/prescriptions', nurseToken, {
          medicineName: 'Paracetamol',
          dosage: '500mg',
          duration: '3 days',
          visit: { id: 1 },
        })
      ).status,
      403
    );
    assert.equal((await req('GET', '/api/exports/patients/1/history.pdf', nurseToken)).status, 403);
    assert.equal((await req('GET', '/api/accounts', nurseToken)).status, 403);

    // Admin cannot access clinical endpoints or record vitals
    assert.equal((await req('GET', '/api/prescriptions', adminToken)).status, 403);
    assert.equal((await req('GET', '/api/investigations', adminToken)).status, 403);
    assert.equal((await req('GET', '/api/accounts', doctorToken)).status, 403);

    // Role-based patient profile projection
    const nurseProfile = await req('GET', '/api/patients/1/profile', nurseToken);
    assert.equal(nurseProfile.status, 200);
    assert.equal(nurseProfile.json.diagnosisHistory.length, 0);
    assert.equal(nurseProfile.json.prescriptionHistory.length, 0);
    assert.equal(nurseProfile.json.aiSummary, null);
    assert.ok(nurseProfile.json.vitalsHistory.length > 0);
    assert.equal(nurseProfile.json.visitHistory[0].diagnosis, null);

    const adminProfile = await req('GET', '/api/patients/1/profile', adminToken);
    assert.equal(adminProfile.status, 200);
    assert.equal(adminProfile.json.vitalsHistory.length, 0);
    assert.equal(adminProfile.json.diagnosisHistory.length, 0);
    assert.equal(adminProfile.json.investigationHistory.length, 0);

    const doctorProfile = await req('GET', '/api/patients/1/profile', doctorToken);
    assert.equal(doctorProfile.status, 200);
    assert.ok(doctorProfile.json.diagnosisHistory.length > 0);
    assert.ok(doctorProfile.json.prescriptionHistory.length >= 2);
  });

  it('persists allergies & chronic conditions on patient edit and guards duplicate phone numbers', async () => {
    const adminToken = await login('admin', 'admin123');
    const created = await req('POST', '/api/patients', adminToken, {
      name: 'Sita Verma',
      gender: 'Female',
      age: 41,
      bloodGroup: 'A-',
      phoneNumber: '+919900110011',
      address: 'Ward 2',
      knownAllergies: 'Ibuprofen',
      chronicDiseases: 'Hypothyroidism',
      primaryDoctorName: 'Dr. Meena Iyer',
    });
    assert.equal(created.status, 200);
    assert.equal(created.json.knownAllergies, 'Ibuprofen');

    const dup = await req('POST', '/api/patients', adminToken, {
      name: 'Duplicate Phone',
      gender: 'Male',
      age: 30,
      bloodGroup: 'O+',
      phoneNumber: '+919900110011',
      address: 'Ward 2',
    });
    assert.equal(dup.status, 409);

    const updated = await req('PUT', `/api/patients/${created.json.id}`, adminToken, {
      ...created.json,
      knownAllergies: 'Ibuprofen, Sulfa',
      chronicDiseases: 'Hypothyroidism, Anemia',
      primaryDoctorName: 'Dr. Arjun Nair',
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.knownAllergies, 'Ibuprofen, Sulfa');
    assert.equal(updated.json.chronicDiseases, 'Hypothyroidism, Anemia');
    assert.equal(updated.json.primaryDoctorName, 'Dr. Arjun Nair');
  });

  it('runs complete OPD check-in -> vitals -> consultation -> multi-prescription -> follow-up & return link lifecycle', async () => {
    const adminToken = await login('admin', 'admin123');
    const nurseToken = await login('nurse1', 'nurse123');
    const doctorToken = await login('doctor1', 'doctor123');

    // Patient 2 (Ramesh) check-in by Admin
    const checkin = await req('POST', '/api/visits/checkin', adminToken, { patientId: 2, doctorId: 1 });
    assert.equal(checkin.status, 200);
    assert.equal(checkin.json.status, 'VITALS_PENDING');
    const visitId = checkin.json.id;

    // Duplicate active check-in today is blocked with 409
    const dupCheckin = await req('POST', '/api/visits/checkin', adminToken, { patientId: 2, doctorId: 1 });
    assert.equal(dupCheckin.status, 409);

    // Nurse records vitals -> transitions to READY_FOR_DOCTOR
    const vitals = await req('POST', '/api/vitals', nurseToken, {
      bloodPressure: '132/84',
      heartRate: 76,
      pulseRate: 76,
      respiratoryRate: 18,
      temperature: 98.4,
      oxygenSaturation: 98,
      heightCm: 168,
      weight: 75.5,
      nurseNotes: 'Fasting sample brought.',
      visit: { id: visitId },
    });
    assert.equal(vitals.status, 200);

    // Duplicate vitals for same visit blocked with 409
    const dupVitals = await req('POST', '/api/vitals', nurseToken, {
      bloodPressure: '130/80',
      heartRate: 74,
      pulseRate: 74,
      respiratoryRate: 18,
      temperature: 98.2,
      oxygenSaturation: 98,
      heightCm: 168,
      weight: 75.5,
      visit: { id: visitId },
    });
    assert.equal(dupVitals.status, 409);

    // Doctor starts & completes consultation with follow-up
    const started = await req('PUT', `/api/visits/${visitId}/start-consultation`, doctorToken);
    assert.equal(started.status, 200);
    assert.equal(started.json.status, 'IN_CONSULTATION');

    const followDate = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
    const completed = await req('PUT', `/api/visits/${visitId}/complete`, doctorToken, {
      symptoms: 'Mild fatigue',
      diagnosis: 'Type 2 Diabetes - Stable',
      medicines: 'Continue Metformin 500mg BD',
      doctorNotes: 'Repeat fasting sugar in 2 weeks.',
      followUpDate: followDate,
      followUpNotes: '2-week glycemic review',
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.json.status, 'COMPLETED');

    // Doctor adds 2 structured prescriptions to the same visit
    const rx1 = await req('POST', '/api/prescriptions', doctorToken, {
      medicineName: 'Metformin 500mg',
      dosage: '1 tab BD',
      duration: '14 days',
      instructions: 'After meals',
      visit: { id: visitId },
    });
    const rx2 = await req('POST', '/api/prescriptions', doctorToken, {
      medicineName: 'Vitamin B12',
      dosage: '1 tab OD',
      duration: '14 days',
      instructions: 'Morning',
      visit: { id: visitId },
    });
    assert.equal(rx1.status, 200);
    assert.equal(rx2.status, 200);

    // Duplicate follow-up for same origin visit blocked with 409
    const dupFollow = await req('POST', '/api/follow-ups', doctorToken, {
      originVisitId: visitId,
      scheduledDate: followDate,
      reason: 'Duplicate attempt',
    });
    assert.equal(dupFollow.status, 409);

    // Ramesh's earlier DUE_TODAY follow-up (#2) still requires explicit confirmation (never auto-linked)
    const rameshFollowUps = await req('GET', '/api/follow-ups/patient/2', nurseToken);
    assert.equal(rameshFollowUps.status, 200);
    const dueFollowUp = rameshFollowUps.json.find((f: any) => f.bucket === 'DUE_TODAY');
    assert.ok(dueFollowUp);
    assert.equal(dueFollowUp.status, 'SCHEDULED');

    // Nurse logs outreach on DUE_TODAY follow-up
    const outreachRes = await req('POST', `/api/follow-ups/${dueFollowUp.id}/outreach`, nurseToken, {
      channel: 'PHONE_CALL',
      outcome: 'REACHED_CONFIRMED',
      notes: 'Patient arrived at clinic today.',
    });
    assert.equal(outreachRes.status, 200);
    assert.equal(outreachRes.json.outreachAttempts.length, 1);

    // Confirm today's visit as explicit return visit for that DUE_TODAY follow-up
    const confirmed = await req('POST', `/api/follow-ups/${dueFollowUp.id}/confirm-return`, nurseToken, {
      returnVisitId: visitId,
    });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.json.status, 'COMPLETED');
    assert.equal(confirmed.json.confirmedReturnVisitId, visitId);

    // Clinical PDF export works for doctor
    const pdf = await req('GET', `/api/exports/visits/${visitId}/prescription.pdf`, doctorToken);
    assert.equal(pdf.status, 200);
    assert.ok(pdf.text.startsWith('%PDF-1.4'));
  });

  it('supports laboratory investigation request -> result entry -> doctor review', async () => {
    const nurseToken = await login('nurse1', 'nurse123');
    const doctorToken = await login('doctor1', 'doctor123');

    const created = await req('POST', '/api/investigations', doctorToken, {
      visitId: 1,
      testName: 'Serum Creatinine',
      category: 'Renal Function',
      labSource: 'PHC_LAB',
      requestNotes: 'Baseline renal check for hypertension',
    });
    assert.equal(created.status, 200);
    assert.equal(created.json.status, 'REQUESTED');

    // Doctor cannot review before result is recorded
    const earlyReview = await req('PUT', `/api/investigations/${created.json.id}/review`, doctorToken, {
      doctorReviewNotes: 'Too early',
    });
    assert.equal(earlyReview.status, 409);

    // Nurse records result
    const recorded = await req('PUT', `/api/investigations/${created.json.id}/result`, nurseToken, {
      resultValue: '0.9 mg/dL',
      referenceRange: '0.6 - 1.2 mg/dL',
      interpretationFlag: 'NORMAL',
      externalReportRef: '',
    });
    assert.equal(recorded.status, 200);
    assert.equal(recorded.json.status, 'RESULT_RECORDED');

    // Doctor reviews result
    const reviewed = await req('PUT', `/api/investigations/${created.json.id}/review`, doctorToken, {
      doctorReviewNotes: 'Renal function within normal limits.',
    });
    assert.equal(reviewed.status, 200);
    assert.equal(reviewed.json.status, 'REVIEWED');

    // Nurse does not see doctorReviewNotes
    const nurseList = await req('GET', '/api/investigations', nurseToken);
    const nurseItem = nurseList.json.find((i: any) => i.id === created.json.id);
    assert.equal(nurseItem.doctorReviewNotes, null);
  });
});
