import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Download, FileText } from 'lucide-react';
import ClinicalService from '../services/ClinicalService.js';
import AuthService from '../services/AuthService.js';

const emptyVisitForm = {
  symptoms: '',
  diagnosis: '',
  medicines: '',
  doctorNotes: '',
  followUpDate: '',
  followUpNotes: '',
  doctorId: '',
};

const emptyVitalsForm = {
  bloodPressure: '',
  heartRate: '',
  respiratoryRate: '',
  temperature: '',
  oxygenSaturation: '',
  heightCm: '',
  weight: '',
  nurseNotes: '',
};

const emptyPrescriptionForm = {
  medicineName: '',
  dosage: '',
  duration: '',
  instructions: '',
};

const emptyInvestigationForm = {
  testName: '',
  category: 'Biochemistry',
  labSource: 'PHC_LAB',
  requestNotes: '',
};

export default function PatientDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queuedVisitId = searchParams.get('visit');

  const role = AuthService.getRole() || 'NURSE';
  const isDoctor = role === 'DOCTOR';
  const isNurse = role === 'NURSE';
  const isAdmin = role === 'ADMIN';

  const [profile, setProfile] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [selectedVisitId, setSelectedVisitId] = useState('');
  const [activeTab, setActiveTab] = useState(isDoctor ? 'overview' : isNurse ? 'vitals' : 'visits');

  const [visitForm, setVisitForm] = useState(emptyVisitForm);
  const [vitalsForm, setVitalsForm] = useState(emptyVitalsForm);
  const [prescriptionForm, setPrescriptionForm] = useState(emptyPrescriptionForm);
  const [investigationForm, setInvestigationForm] = useState(emptyInvestigationForm);
  const [standaloneFollowUp, setStandaloneFollowUp] = useState({ scheduledDate: '', reason: '' });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [startingConsultation, setStartingConsultation] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [prof, docList] = await Promise.all([
        ClinicalService.getPatientProfile(id),
        ClinicalService.getDoctors(),
      ]);
      setProfile(prof);
      setDoctors(docList);
      const latestVisitId =
        prof.visitHistory.length > 0 ? String(prof.visitHistory[prof.visitHistory.length - 1].id) : '';
      setSelectedVisitId((current) => queuedVisitId || current || latestVisitId);
      setVisitForm((prev) => ({
        ...prev,
        doctorId: prev.doctorId || (docList[0] ? String(docList[0].id) : ''),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patient profile');
    } finally {
      setLoading(false);
    }
  }, [id, queuedVisitId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedVisit = useMemo(
    () => profile?.visitHistory.find((v) => String(v.id) === String(selectedVisitId)),
    [profile, selectedVisitId]
  );

  // Auto-transition READY_FOR_DOCTOR -> IN_CONSULTATION when opened by a Doctor
  useEffect(() => {
    if (!isDoctor || selectedVisit?.status !== 'READY_FOR_DOCTOR' || startingConsultation) return;
    setStartingConsultation(true);
    ClinicalService.startConsultation(selectedVisit.id)
      .then(() => loadData())
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to start consultation'))
      .finally(() => setStartingConsultation(false));
  }, [isDoctor, selectedVisit?.id, selectedVisit?.status, startingConsultation, loadData]);

  const handleCompleteOrCreateVisit = async (e) => {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      if (selectedVisit?.status === 'IN_CONSULTATION') {
        await ClinicalService.completeConsultation(selectedVisit.id, {
          symptoms: visitForm.symptoms.trim(),
          diagnosis: visitForm.diagnosis.trim(),
          medicines: visitForm.medicines.trim(),
          doctorNotes: visitForm.doctorNotes.trim(),
          followUpDate: visitForm.followUpDate || null,
          followUpNotes: visitForm.followUpNotes.trim(),
        });
        setMessage('Consultation completed and recorded in patient history.');
      } else {
        if (!visitForm.doctorId) {
          setError('Select a doctor for the visit.');
          setSaving(false);
          return;
        }
        await ClinicalService.createVisit({
          symptoms: visitForm.symptoms.trim(),
          diagnosis: visitForm.diagnosis.trim(),
          medicines: visitForm.medicines.trim(),
          doctorNotes: visitForm.doctorNotes.trim(),
          followUpDate: visitForm.followUpDate || null,
          followUpNotes: visitForm.followUpNotes.trim(),
          status: 'COMPLETED',
          patient: { id: Number(id) },
          doctor: { id: Number(visitForm.doctorId) },
        });
        setMessage('Completed visit added to longitudinal history.');
      }
      setVisitForm((prev) => ({ ...emptyVisitForm, doctorId: prev.doctorId }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save consultation');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordVitals = async (e) => {
    e.preventDefault();
    if (!selectedVisitId) {
      setError('Select a visit before recording vitals.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.createVitals({
        bloodPressure: vitalsForm.bloodPressure.trim(),
        heartRate: Number(vitalsForm.heartRate),
        pulseRate: Number(vitalsForm.heartRate),
        respiratoryRate: Number(vitalsForm.respiratoryRate),
        temperature: Number(vitalsForm.temperature),
        oxygenSaturation: Number(vitalsForm.oxygenSaturation),
        heightCm: Number(vitalsForm.heightCm),
        weight: Number(vitalsForm.weight),
        nurseNotes: vitalsForm.nurseNotes.trim(),
        visit: { id: Number(selectedVisitId) },
      });
      setVitalsForm(emptyVitalsForm);
      setMessage('Vitals saved. Patient moved to Ready for Doctor queue.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save vitals');
    } finally {
      setSaving(false);
    }
  };

  const handleAddPrescription = async (e) => {
    e.preventDefault();
    if (!selectedVisitId) {
      setError('Select a visit before adding a prescription.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.createPrescription({
        ...prescriptionForm,
        visit: { id: Number(selectedVisitId) },
      });
      setPrescriptionForm(emptyPrescriptionForm);
      setMessage('Prescription added to visit.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add prescription');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestInvestigation = async (e) => {
    e.preventDefault();
    if (!selectedVisitId) {
      setError('Select a visit before requesting an investigation.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.requestInvestigation({
        visitId: Number(selectedVisitId),
        testName: investigationForm.testName.trim(),
        category: investigationForm.category,
        labSource: investigationForm.labSource,
        requestNotes: investigationForm.requestNotes.trim(),
      });
      setInvestigationForm(emptyInvestigationForm);
      setMessage('Diagnostic investigation requested.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request investigation');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFollowUp = async (e) => {
    e.preventDefault();
    if (!selectedVisitId || !standaloneFollowUp.scheduledDate) {
      setError('Select a completed visit and scheduled follow-up date.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.createFollowUp({
        originVisitId: Number(selectedVisitId),
        scheduledDate: standaloneFollowUp.scheduledDate,
        reason: standaloneFollowUp.reason.trim(),
      });
      setStandaloneFollowUp({ scheduledDate: '', reason: '' });
      setMessage('Follow-up scheduled for this visit.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule follow-up');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReturnVisit = async (followUpId, returnVisitId) => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.confirmReturnVisit(followUpId, returnVisitId);
      setMessage('Return visit explicitly confirmed and linked.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm return visit');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateBrief = async () => {
    if (!selectedVisitId) {
      setError('Select a visit to generate the longitudinal clinical brief.');
      return;
    }
    setSummaryLoading(true);
    setError('');
    try {
      await ClinicalService.generateVisitSummary(selectedVisitId);
      setMessage('Structured patient brief updated.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate brief');
    } finally {
      setSummaryLoading(false);
    }
  };

  const downloadPdf = async (type) => {
    if (!id) return;
    try {
      const blob =
        type === 'history'
          ? await ClinicalService.downloadPatientHistoryPdf(id)
          : await ClinicalService.downloadPrescriptionPdf(selectedVisitId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = type === 'history' ? `patient-history-${id}.pdf` : `prescription-${selectedVisitId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download PDF');
    }
  };

  if (loading) {
    return <div className="p-5 text-center small text-secondary">Loading longitudinal patient profile...</div>;
  }

  if (!profile) {
    return (
      <div className="alert alert-danger small" role="alert">
        {error || 'Patient record not found.'}
      </div>
    );
  }

  const { snapshot } = profile;
  const hasAllergy = Boolean(snapshot.knownAllergies && snapshot.knownAllergies.toLowerCase() !== 'none');
  const hasChronic = Boolean(snapshot.chronicDiseases && snapshot.chronicDiseases.toLowerCase() !== 'none');

  const tabs = isDoctor
    ? [
        { key: 'overview', label: 'Overview & Timeline' },
        { key: 'consultation', label: 'Consultation & Visits' },
        { key: 'vitals', label: 'Vitals & Trends' },
        { key: 'prescriptions', label: `Prescriptions (${profile.prescriptionHistory.length})` },
        { key: 'investigations', label: `Investigations (${profile.investigationHistory.length})` },
        { key: 'followups', label: `Follow-ups (${profile.followUpHistory.length})` },
      ]
    : isNurse
    ? [
        { key: 'vitals', label: 'Vitals Intake & History' },
        { key: 'investigations', label: `Investigations (${profile.investigationHistory.length})` },
        { key: 'followups', label: `Follow-ups (${profile.followUpHistory.length})` },
      ]
    : [
        { key: 'visits', label: `Visit Log (${profile.visitHistory.length})` },
        { key: 'followups', label: `Follow-ups (${profile.followUpHistory.length})` },
      ];

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header Bar */}
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="no-print btn btn-link btn-sm p-0 text-secondary text-decoration-none d-inline-flex align-items-center gap-1 mb-2"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
          <h1 className="h4 fw-bold text-dark mb-1">{snapshot.name}</h1>
          <div className="d-flex flex-wrap align-items-center gap-2 small text-secondary">
            <span className="font-mono-data fw-semibold text-dark">{snapshot.patientCode}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{snapshot.age} yrs</span>
            <span aria-hidden="true">·</span>
            <span>{snapshot.gender}</span>
            <span aria-hidden="true">·</span>
            <span>Blood Group: {snapshot.bloodGroup}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-data">{snapshot.phoneNumber}</span>
            <span aria-hidden="true">·</span>
            <span>Last Visit: {snapshot.lastVisit}</span>
          </div>
        </div>

        <div className="no-print d-flex flex-wrap align-items-center gap-2">
          {isDoctor && (
            <>
              <button
                type="button"
                onClick={() => downloadPdf('history')}
                className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1 fw-semibold"
              >
                <Download size={14} />
                <span>Patient History PDF</span>
              </button>
              <button
                type="button"
                disabled={!selectedVisitId}
                onClick={() => downloadPdf('prescription')}
                className="btn btn-phc btn-sm d-inline-flex align-items-center gap-1"
              >
                <FileText size={14} />
                <span>Prescription PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Patient Safety Banner */}
      <div className="row g-3">
        <div className="col-12 col-md-4">
          <div className={`p-3 rounded-3 border h-100 ${hasAllergy ? 'bg-danger-subtle border-danger-subtle' : 'bg-white'}`}>
            <div className="d-flex align-items-center gap-1 small fw-semibold text-dark">
              {hasAllergy && <AlertTriangle size={14} className="text-danger" />}
              <span>Known Allergies</span>
            </div>
            <div className={`small fw-bold mt-1 ${hasAllergy ? 'text-danger' : 'text-dark'}`}>
              {snapshot.knownAllergies || 'None recorded'}
            </div>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="card-phc p-3 h-100">
            <div className="small fw-semibold text-secondary">Chronic Conditions</div>
            <div className="small fw-bold text-dark mt-1">
              {hasChronic ? snapshot.chronicDiseases : 'None recorded'}
            </div>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="card-phc p-3 h-100">
            <div className="small fw-semibold text-secondary">Primary Doctor &amp; Attention Level</div>
            <div className="small fw-bold text-dark mt-1">
              {snapshot.primaryDoctor} · {snapshot.riskStatus}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger py-2 px-3 small mb-0" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="alert alert-success py-2 px-3 small mb-0" role="alert">
          {message}
        </div>
      )}

      {/* Active Visit Selector */}
      {profile.visitHistory.length > 0 && (
        <div className="card-phc p-3 d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2">
          <div className="small fw-semibold text-secondary">Selected Visit Context</div>
          <select
            value={selectedVisitId}
            onChange={(e) => setSelectedVisitId(e.target.value)}
            className="form-select form-select-sm"
            style={{ maxWidth: '380px' }}
          >
            {profile.visitHistory.map((v) => (
              <option key={v.id} value={v.id}>
                Visit #{v.id} · {v.date} · {v.status || 'RECORDED'}
                {isDoctor && v.diagnosis ? ` — ${v.diagnosis}` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Workspace Tabs */}
      <ul className="no-print nav nav-tabs">
        {tabs.map((tab) => (
          <li className="nav-item" key={tab.key}>
            <button
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`nav-link small fw-semibold ${activeTab === tab.key ? 'active text-dark' : 'text-secondary'}`}
            >
              {tab.label}
            </button>
          </li>
        ))}
      </ul>

      {/* TAB: DOCTOR OVERVIEW & TIMELINE */}
      {isDoctor && activeTab === 'overview' && (
        <div className="row g-4">
          <div className="col-12 col-lg-8 d-flex flex-column gap-4">
            <div className="card-phc p-4">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <div>
                  <h2 className="h6 fw-semibold text-dark mb-0">Longitudinal History Brief</h2>
                  <p className="text-secondary mb-0" style={{ fontSize: '0.75rem' }}>
                    Compiled strictly from stored records to support doctor review. Clinical judgement stays with the doctor.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateBrief}
                  disabled={summaryLoading || !selectedVisitId}
                  className="btn btn-phc btn-sm"
                >
                  {summaryLoading ? 'Generating...' : 'Generate Brief'}
                </button>
              </div>
              <pre
                className="bg-light border rounded p-3 small mb-0 text-dark"
                style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}
              >
                {profile.aiSummary || 'Click "Generate Brief" to compile a structured summary for the selected visit.'}
              </pre>
            </div>

            <div className="card-phc p-4">
              <h2 className="h6 fw-semibold text-dark mb-3">Chronological Medical Timeline</h2>
              {profile.medicalTimeline.length === 0 ? (
                <p className="small text-secondary mb-0">No medical timeline events yet.</p>
              ) : (
                <ul className="list-group list-group-flush">
                  {profile.medicalTimeline.map((item, idx) => (
                    <li
                      key={`${item.title}-${idx}`}
                      className="list-group-item px-0 d-flex flex-column flex-sm-row justify-content-between gap-2"
                    >
                      <div>
                        <div className="small fw-semibold text-dark">{item.title}</div>
                        <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                          {item.details}
                        </div>
                      </div>
                      <span className="font-mono-data text-secondary text-nowrap" style={{ fontSize: '0.75rem' }}>
                        {item.date}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="col-12 col-lg-4 d-flex flex-column gap-4">
            <div className="card-phc p-4">
              <h2 className="h6 fw-semibold text-dark mb-3">Attention Flags</h2>
              <div className="d-flex flex-column gap-2">
                {profile.riskFlags.map((flag) => (
                  <div key={flag.label} className="p-3 rounded border bg-light small">
                    <div className="d-flex justify-content-between fw-semibold">
                      <span className="text-dark">{flag.label}</span>
                      <span
                        className={
                          flag.severity === 'High'
                            ? 'text-danger'
                            : flag.severity === 'Moderate'
                            ? 'text-warning-emphasis'
                            : 'text-success'
                        }
                      >
                        {flag.severity}
                      </span>
                    </div>
                    <div className="text-secondary mt-1" style={{ fontSize: '0.75rem' }}>
                      {flag.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-phc p-4">
              <h2 className="h6 fw-semibold text-dark mb-3">Multi-Visit Vitals Trends</h2>
              {profile.comparison && (
                <div className="p-3 rounded border bg-light small mb-2">
                  <div className="fw-semibold text-dark">{profile.comparison.metric} Comparison</div>
                  <div className="text-secondary mt-1" style={{ fontSize: '0.75rem' }}>
                    Previous: <span className="font-mono-data">{profile.comparison.previousValue}</span> · Current:{' '}
                    <span className="font-mono-data">{profile.comparison.currentValue}</span>
                  </div>
                  <div className="fw-medium text-phc mt-1" style={{ fontSize: '0.75rem' }}>
                    Status: {profile.comparison.trend}
                  </div>
                </div>
              )}
              <div className="d-flex flex-column gap-2">
                {profile.clinicalTrends.map((t) => (
                  <div key={t.metric} className="p-3 rounded border bg-light small">
                    <div className="fw-semibold text-dark">{t.metric}</div>
                    <div className="text-secondary mt-1" style={{ fontSize: '0.75rem' }}>
                      {t.message}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: DOCTOR CONSULTATION & VISITS */}
      {isDoctor && activeTab === 'consultation' && (
        <div className="row g-4">
          <div className="col-12 col-lg-6">
            <div className="card-phc p-4">
              <h2 className="h6 fw-semibold text-dark mb-1">
                {selectedVisit?.status === 'IN_CONSULTATION'
                  ? `Complete Active Consultation (Token #${selectedVisit.tokenNumber || selectedVisit.id})`
                  : 'Record New Consultation Visit'}
              </h2>
              <p className="text-secondary mb-3" style={{ fontSize: '0.75rem' }}>
                {selectedVisit?.status === 'IN_CONSULTATION'
                  ? 'Completing this consultation saves clinical notes and optionally schedules a linked follow-up.'
                  : 'Log a completed consultation directly into patient history.'}
              </p>
              <form onSubmit={handleCompleteOrCreateVisit} className="d-flex flex-column gap-3">
                {selectedVisit?.status !== 'IN_CONSULTATION' && (
                  <div>
                    <label className="form-label small fw-medium mb-1">Consulting Doctor *</label>
                    <select
                      required
                      value={visitForm.doctorId}
                      onChange={(e) => setVisitForm({ ...visitForm, doctorId: e.target.value })}
                      className="form-select form-select-sm"
                    >
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="form-label small fw-medium mb-1">Presenting Symptoms *</label>
                  <input
                    required
                    value={visitForm.symptoms}
                    onChange={(e) => setVisitForm({ ...visitForm, symptoms: e.target.value })}
                    placeholder="e.g., Headache, dizziness for 3 days"
                    className="form-control form-control-sm"
                  />
                </div>
                <div>
                  <label className="form-label small fw-medium mb-1">Diagnosis *</label>
                  <input
                    required
                    value={visitForm.diagnosis}
                    onChange={(e) => setVisitForm({ ...visitForm, diagnosis: e.target.value })}
                    placeholder="e.g., Essential Hypertension"
                    className="form-control form-control-sm"
                  />
                </div>
                <div>
                  <label className="form-label small fw-medium mb-1">Medicines Summary</label>
                  <input
                    value={visitForm.medicines}
                    onChange={(e) => setVisitForm({ ...visitForm, medicines: e.target.value })}
                    placeholder="e.g., Amlodipine 5mg OD"
                    className="form-control form-control-sm"
                  />
                </div>
                <div>
                  <label className="form-label small fw-medium mb-1">Doctor Notes</label>
                  <textarea
                    rows={2}
                    value={visitForm.doctorNotes}
                    onChange={(e) => setVisitForm({ ...visitForm, doctorNotes: e.target.value })}
                    placeholder="Clinical observations and counseling"
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="row g-2 pt-2 border-top">
                  <div className="col-12 col-sm-6">
                    <label className="form-label small fw-medium mb-1">Follow-up Date (Optional)</label>
                    <input
                      type="date"
                      value={visitForm.followUpDate}
                      onChange={(e) => setVisitForm({ ...visitForm, followUpDate: e.target.value })}
                      className="form-control form-control-sm"
                    />
                  </div>
                  <div className="col-12 col-sm-6">
                    <label className="form-label small fw-medium mb-1">Follow-up Reason</label>
                    <input
                      value={visitForm.followUpNotes}
                      onChange={(e) => setVisitForm({ ...visitForm, followUpNotes: e.target.value })}
                      placeholder="e.g., BP recheck"
                      className="form-control form-control-sm"
                    />
                  </div>
                </div>
                <button type="submit" disabled={saving} className="btn btn-phc btn-sm w-100 py-2">
                  {saving
                    ? 'Saving...'
                    : selectedVisit?.status === 'IN_CONSULTATION'
                    ? 'Complete Consultation'
                    : 'Save Visit'}
                </button>
              </form>
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div className="card-phc p-4">
              <h2 className="h6 fw-semibold text-dark mb-3">Previous Visits</h2>
              {profile.visitHistory.length === 0 ? (
                <p className="small text-secondary mb-0">No visits recorded yet.</p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {profile.visitHistory.map((v) => (
                    <div
                      key={v.id}
                      onClick={() => setSelectedVisitId(String(v.id))}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedVisitId(String(v.id));
                      }}
                      className={`p-3 rounded border ${
                        String(v.id) === String(selectedVisitId) ? 'border-success bg-light' : 'bg-white'
                      }`}
                    >
                      <div className="d-flex justify-content-between small text-secondary">
                        <span className="font-mono-data fw-semibold text-dark">{v.date}</span>
                        <span>{v.status}</span>
                      </div>
                      <div className="small fw-semibold text-dark mt-1">
                        {v.diagnosis || 'Consultation in progress'}
                      </div>
                      {v.symptoms && (
                        <div className="text-secondary mt-1" style={{ fontSize: '0.75rem' }}>
                          Symptoms: {v.symptoms}
                        </div>
                      )}
                      {v.doctorNotes && (
                        <div className="text-secondary mt-1" style={{ fontSize: '0.75rem' }}>
                          Notes: {v.doctorNotes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: VITALS (Nurse & Doctor) */}
      {(isNurse || isDoctor) && activeTab === 'vitals' && (
        <div className="row g-4">
          {isNurse && (
            <div className="col-12 col-lg-4">
              <div className="card-phc p-4">
                <h2 className="h6 fw-semibold text-dark mb-1">Record Intake Vitals</h2>
                <p className="text-secondary mb-3" style={{ fontSize: '0.75rem' }}>
                  Saving vitals for a waiting visit automatically moves it to the Doctor Consultation Queue.
                </p>
                <form onSubmit={handleRecordVitals} className="d-flex flex-column gap-2">
                  <div>
                    <label className="form-label small fw-medium mb-1">Blood Pressure (mmHg) *</label>
                    <input
                      required
                      pattern="\d{2,3}/\d{2,3}"
                      placeholder="120/80"
                      value={vitalsForm.bloodPressure}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, bloodPressure: e.target.value })}
                      className="form-control form-control-sm font-mono-data"
                    />
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-medium mb-1">Heart Rate (bpm) *</label>
                      <input
                        required
                        type="number"
                        min={20}
                        max={250}
                        value={vitalsForm.heartRate}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, heartRate: e.target.value })}
                        className="form-control form-control-sm font-mono-data"
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-medium mb-1">Resp. Rate (/min) *</label>
                      <input
                        required
                        type="number"
                        min={5}
                        max={80}
                        value={vitalsForm.respiratoryRate}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, respiratoryRate: e.target.value })}
                        className="form-control form-control-sm font-mono-data"
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-medium mb-1">Temp (°F) *</label>
                      <input
                        required
                        type="number"
                        step="0.1"
                        value={vitalsForm.temperature}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, temperature: e.target.value })}
                        className="form-control form-control-sm font-mono-data"
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-medium mb-1">SpO2 (%) *</label>
                      <input
                        required
                        type="number"
                        min={50}
                        max={100}
                        value={vitalsForm.oxygenSaturation}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, oxygenSaturation: e.target.value })}
                        className="form-control form-control-sm font-mono-data"
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-medium mb-1">Height (cm) *</label>
                      <input
                        required
                        type="number"
                        step="0.1"
                        value={vitalsForm.heightCm}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, heightCm: e.target.value })}
                        className="form-control form-control-sm font-mono-data"
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-medium mb-1">Weight (kg) *</label>
                      <input
                        required
                        type="number"
                        step="0.1"
                        value={vitalsForm.weight}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, weight: e.target.value })}
                        className="form-control form-control-sm font-mono-data"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label small fw-medium mb-1">Intake / Triage Notes</label>
                    <textarea
                      rows={2}
                      value={vitalsForm.nurseNotes}
                      onChange={(e) => setVitalsForm({ ...vitalsForm, nurseNotes: e.target.value })}
                      className="form-control form-control-sm"
                    />
                  </div>
                  <button type="submit" disabled={saving || !selectedVisitId} className="btn btn-phc btn-sm w-100 mt-2">
                    {saving ? 'Saving...' : 'Save Vitals'}
                  </button>
                </form>
              </div>
            </div>
          )}

          <div className={isNurse ? 'col-12 col-lg-8' : 'col-12'}>
            <div className="card-phc overflow-hidden">
              <div className="p-3 border-bottom">
                <h2 className="h6 fw-semibold text-dark mb-0">Recorded Vitals Across Visits</h2>
              </div>
              {profile.vitalsHistory.length === 0 ? (
                <div className="p-5 text-center small text-secondary">No vitals recorded yet.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 small">
                    <thead className="table-light">
                      <tr>
                        <th className="py-2 px-3">Recorded</th>
                        <th className="py-2 px-3">BP</th>
                        <th className="py-2 px-3">HR</th>
                        <th className="py-2 px-3">Temp</th>
                        <th className="py-2 px-3">SpO2</th>
                        <th className="py-2 px-3">Weight</th>
                        <th className="py-2 px-3">Nurse Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.vitalsHistory.map((v) => (
                        <tr key={v.id}>
                          <td className="px-3 font-mono-data text-secondary" style={{ fontSize: '0.75rem' }}>
                            {v.date}
                          </td>
                          <td className="px-3 font-mono-data fw-semibold text-dark">{v.bloodPressure}</td>
                          <td className="px-3 font-mono-data">{v.heartRate} bpm</td>
                          <td className="px-3 font-mono-data">{v.temperature}°F</td>
                          <td className="px-3 font-mono-data">{v.oxygenSaturation}%</td>
                          <td className="px-3 font-mono-data">{v.weight} kg</td>
                          <td className="px-3 text-secondary" style={{ fontSize: '0.75rem' }}>
                            {v.nurseNotes || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: PRESCRIPTIONS (Doctor only) */}
      {isDoctor && activeTab === 'prescriptions' && (
        <div className="row g-4">
          <div className="col-12 col-lg-4">
            <div className="card-phc p-4">
              <h2 className="h6 fw-semibold text-dark mb-3">Add Prescription Item</h2>
              {hasAllergy && (
                <div className="alert alert-danger py-2 px-3 small fw-medium">
                  Check Allergy Before Prescribing: {snapshot.knownAllergies}
                </div>
              )}
              <form onSubmit={handleAddPrescription} className="d-flex flex-column gap-2">
                <input
                  required
                  placeholder="Medicine Name (e.g., Amlodipine 5mg)"
                  value={prescriptionForm.medicineName}
                  onChange={(e) => setPrescriptionForm({ ...prescriptionForm, medicineName: e.target.value })}
                  className="form-control form-control-sm"
                />
                <input
                  required
                  placeholder="Dosage (e.g., 1 tab once daily)"
                  value={prescriptionForm.dosage}
                  onChange={(e) => setPrescriptionForm({ ...prescriptionForm, dosage: e.target.value })}
                  className="form-control form-control-sm"
                />
                <input
                  required
                  placeholder="Duration (e.g., 30 days)"
                  value={prescriptionForm.duration}
                  onChange={(e) => setPrescriptionForm({ ...prescriptionForm, duration: e.target.value })}
                  className="form-control form-control-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Instructions (e.g., After breakfast)"
                  value={prescriptionForm.instructions}
                  onChange={(e) => setPrescriptionForm({ ...prescriptionForm, instructions: e.target.value })}
                  className="form-control form-control-sm"
                />
                <button type="submit" disabled={saving || !selectedVisitId} className="btn btn-phc btn-sm w-100 mt-1">
                  Save Prescription
                </button>
              </form>
            </div>
          </div>

          <div className="col-12 col-lg-8">
            <div className="card-phc overflow-hidden">
              <div className="p-3 border-bottom">
                <h2 className="h6 fw-semibold text-dark mb-0">Prescription History</h2>
              </div>
              {profile.prescriptionHistory.length === 0 ? (
                <div className="p-5 text-center small text-secondary">No prescriptions recorded yet.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 small">
                    <thead className="table-light">
                      <tr>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Medicine</th>
                        <th className="py-2 px-3">Dosage</th>
                        <th className="py-2 px-3">Duration</th>
                        <th className="py-2 px-3">Instructions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.prescriptionHistory.map((rx) => (
                        <tr key={rx.id}>
                          <td className="px-3 font-mono-data text-secondary" style={{ fontSize: '0.75rem' }}>
                            {rx.date}
                          </td>
                          <td className="px-3 fw-semibold text-dark">{rx.medicineName}</td>
                          <td className="px-3 text-dark">{rx.dosage}</td>
                          <td className="px-3 text-dark">{rx.duration}</td>
                          <td className="px-3 text-secondary" style={{ fontSize: '0.75rem' }}>
                            {rx.instructions || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: INVESTIGATIONS (Doctor & Nurse) */}
      {(isDoctor || isNurse) && activeTab === 'investigations' && (
        <div className="row g-4">
          {isDoctor && (
            <div className="col-12 col-lg-4">
              <div className="card-phc p-4">
                <h2 className="h6 fw-semibold text-dark mb-3">Request Diagnostic Test</h2>
                <form onSubmit={handleRequestInvestigation} className="d-flex flex-column gap-2">
                  <input
                    required
                    placeholder="Test Name (e.g., CBC, Fasting Glucose)"
                    value={investigationForm.testName}
                    onChange={(e) => setInvestigationForm({ ...investigationForm, testName: e.target.value })}
                    className="form-control form-control-sm"
                  />
                  <div className="row g-2">
                    <div className="col-6">
                      <select
                        value={investigationForm.category}
                        onChange={(e) => setInvestigationForm({ ...investigationForm, category: e.target.value })}
                        className="form-select form-select-sm"
                      >
                        <option value="Biochemistry">Biochemistry</option>
                        <option value="Hematology">Hematology</option>
                        <option value="Microbiology">Microbiology</option>
                        <option value="Rapid Test">Rapid Test</option>
                        <option value="Imaging">Imaging</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <select
                        value={investigationForm.labSource}
                        onChange={(e) => setInvestigationForm({ ...investigationForm, labSource: e.target.value })}
                        className="form-select form-select-sm"
                      >
                        <option value="PHC_LAB">PHC Lab</option>
                        <option value="EXTERNAL_LAB">External Lab</option>
                      </select>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Clinical indication / notes"
                    value={investigationForm.requestNotes}
                    onChange={(e) => setInvestigationForm({ ...investigationForm, requestNotes: e.target.value })}
                    className="form-control form-control-sm"
                  />
                  <button type="submit" disabled={saving || !selectedVisitId} className="btn btn-phc btn-sm w-100 mt-1">
                    Request Investigation
                  </button>
                </form>
              </div>
            </div>
          )}

          <div className={isDoctor ? 'col-12 col-lg-8' : 'col-12'}>
            <div className="card-phc overflow-hidden">
              <div className="p-3 border-bottom d-flex align-items-center justify-content-between">
                <h2 className="h6 fw-semibold text-dark mb-0">Patient Investigations</h2>
                <button
                  type="button"
                  onClick={() => navigate('/investigations')}
                  className="btn btn-link btn-sm p-0 text-phc fw-semibold text-decoration-none"
                >
                  Open Lab Queue
                </button>
              </div>
              {profile.investigationHistory.length === 0 ? (
                <div className="p-5 text-center small text-secondary">No investigations recorded yet.</div>
              ) : (
                <ul className="list-group list-group-flush">
                  {profile.investigationHistory.map((inv) => (
                    <li
                      key={inv.id}
                      className="list-group-item d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2"
                    >
                      <div>
                        <div className="small fw-semibold text-dark">
                          {inv.testName}{' '}
                          <span className="fw-normal text-secondary">
                            · {inv.labSource === 'PHC_LAB' ? 'PHC Lab' : 'External Lab'}
                          </span>
                        </div>
                        <div className="text-secondary mt-1" style={{ fontSize: '0.75rem' }}>
                          Status: <span className="fw-semibold">{inv.status}</span>
                          {inv.resultValue ? ` · Result: ${inv.resultValue} (${inv.interpretationFlag})` : ''}
                        </div>
                        {isDoctor && inv.doctorReviewNotes && (
                          <div className="text-phc mt-1" style={{ fontSize: '0.75rem' }}>
                            Review: {inv.doctorReviewNotes}
                          </div>
                        )}
                      </div>
                      <span className="font-mono-data text-secondary" style={{ fontSize: '0.75rem' }}>
                        {inv.visitDate}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: FOLLOW-UPS */}
      {activeTab === 'followups' && (
        <div className="row g-4">
          {isDoctor && (
            <div className="col-12 col-lg-4">
              <div className="card-phc p-4">
                <h2 className="h6 fw-semibold text-dark mb-1">Schedule Follow-up</h2>
                <p className="text-secondary mb-3" style={{ fontSize: '0.75rem' }}>
                  At most one follow-up can be linked to each completed visit.
                </p>
                <form onSubmit={handleCreateFollowUp} className="d-flex flex-column gap-2">
                  <div>
                    <label className="form-label small fw-medium mb-1">Scheduled Date *</label>
                    <input
                      required
                      type="date"
                      value={standaloneFollowUp.scheduledDate}
                      onChange={(e) => setStandaloneFollowUp({ ...standaloneFollowUp, scheduledDate: e.target.value })}
                      className="form-control form-control-sm"
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-medium mb-1">Reason</label>
                    <textarea
                      rows={2}
                      value={standaloneFollowUp.reason}
                      onChange={(e) => setStandaloneFollowUp({ ...standaloneFollowUp, reason: e.target.value })}
                      placeholder="Reason for follow-up visit"
                      className="form-control form-control-sm"
                    />
                  </div>
                  <button type="submit" disabled={saving || !selectedVisitId} className="btn btn-phc btn-sm w-100 mt-1">
                    Schedule Follow-up
                  </button>
                </form>
              </div>
            </div>
          )}

          <div className={isDoctor ? 'col-12 col-lg-8' : 'col-12'}>
            <div className="card-phc p-4">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="h6 fw-semibold text-dark mb-0">Patient Follow-up History</h2>
                <button
                  type="button"
                  onClick={() => navigate('/follow-ups')}
                  className="btn btn-link btn-sm p-0 text-phc fw-semibold text-decoration-none"
                >
                  Open Follow-up Board
                </button>
              </div>
              {profile.followUpHistory.length === 0 ? (
                <p className="small text-secondary mb-0">No follow-ups scheduled for this patient.</p>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {profile.followUpHistory.map((f) => (
                    <div key={f.id} className="p-3 rounded border">
                      <div className="d-flex flex-wrap justify-content-between gap-2 small">
                        <span className="fw-semibold text-dark">
                          Scheduled: <span className="font-mono-data">{f.scheduledDate}</span> · {f.bucket}
                        </span>
                        <span className="text-secondary font-mono-data">Origin Visit: {f.originVisitDate}</span>
                      </div>
                      <div className="small text-dark mt-1">{f.reason || 'Follow-up review'}</div>
                      {f.confirmedReturnVisitId && (
                        <div className="small fw-medium text-success mt-1">
                          Return Visit #{f.confirmedReturnVisitId} ({f.confirmedReturnVisitDate}) confirmed by{' '}
                          {f.confirmedBy}
                        </div>
                      )}
                      {f.outreachAttempts.length > 0 && (
                        <div className="text-secondary mt-1" style={{ fontSize: '0.75rem' }}>
                          Latest Outreach: {f.outreachAttempts[0].channel} · {f.outreachAttempts[0].outcome} (
                          {f.outreachAttempts[0].attemptTime})
                        </div>
                      )}
                      {f.status === 'SCHEDULED' && f.candidateReturnVisits.length > 0 && (
                        <div className="pt-2 d-flex flex-wrap gap-2">
                          {f.candidateReturnVisits.map((cv) => (
                            <button
                              key={cv.visitId}
                              type="button"
                              disabled={saving}
                              onClick={() => handleConfirmReturnVisit(f.id, cv.visitId)}
                              className="btn btn-phc btn-sm"
                            >
                              Confirm Return Visit #{cv.visitId} ({cv.visitDate})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ADMIN VISIT LOG */}
      {isAdmin && activeTab === 'visits' && (
        <div className="card-phc p-4">
          <h2 className="h6 fw-semibold text-dark mb-1">Operational Visit &amp; Appointment Log</h2>
          <p className="text-secondary mb-3" style={{ fontSize: '0.75rem' }}>
            Clinical consultation notes, diagnoses, and prescriptions are restricted to the clinical care team.
          </p>
          {profile.visitHistory.length === 0 ? (
            <p className="small text-secondary mb-0">No visits recorded yet.</p>
          ) : (
            <ul className="list-group list-group-flush">
              {profile.visitHistory.map((v) => (
                <li key={v.id} className="list-group-item px-0 d-flex justify-content-between small">
                  <div>
                    <span className="font-mono-data text-secondary me-2">Visit #{v.id}</span>
                    <span className="fw-medium text-dark">{v.date}</span>
                    <span className="text-secondary ms-2">· {v.doctorName || 'Doctor'}</span>
                  </div>
                  <span className="fw-semibold text-dark">{v.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
