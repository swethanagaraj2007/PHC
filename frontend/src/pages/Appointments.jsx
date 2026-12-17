import { useCallback, useEffect, useState } from 'react';
import ClinicalService from '../services/ClinicalService.js';
import AuthService from '../services/AuthService.js';

export default function Appointments() {
  const role = AuthService.getRole();
  const isAdmin = role === 'ADMIN';

  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [form, setForm] = useState({
    patientId: '',
    doctorId: '',
    appointmentDate: new Date().toISOString().slice(0, 10),
    appointmentTime: '10:00',
    reason: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [appts, patientList, doctorList] = await Promise.all([
        ClinicalService.getAppointments(),
        ClinicalService.getAllPatients(),
        ClinicalService.getDoctors(),
      ]);
      setAppointments(appts);
      setPatients(patientList);
      setDoctors(doctorList);
      setForm((prev) => ({
        ...prev,
        patientId: prev.patientId || (patientList[0] ? String(patientList[0].id) : ''),
        doctorId: prev.doctorId || (doctorList[0] ? String(doctorList[0].id) : ''),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load appointments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const patient = patients.find((p) => String(p.id) === form.patientId);
    const doctor = doctors.find((d) => String(d.id) === form.doctorId);
    if (!patient || !doctor) {
      setError('Select both a patient and a doctor.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.createAppointment({
        patient: { id: patient.id },
        doctor: { id: doctor.id },
        patientName: patient.name,
        doctorName: doctor.name,
        appointmentDate: form.appointmentDate,
        appointmentTime: form.appointmentTime || null,
        reason: form.reason.trim(),
      });
      setForm((prev) => ({ ...prev, reason: '' }));
      setMessage('Appointment booked.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to book appointment');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id, status) => {
    setError('');
    setMessage('');
    try {
      await ClinicalService.updateAppointmentStatus(id, status);
      setMessage(`Appointment marked ${status.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleCheckInFromAppointment = async (appt) => {
    const patient = patients.find((p) => p.id === appt.patientId || p.name === appt.patientName);
    const doctor = doctors.find((d) => d.id === appt.doctorId || d.name === appt.doctorName);
    if (!patient || !doctor) {
      setError('Unable to resolve patient or doctor for check-in.');
      return;
    }
    setError('');
    setMessage('');
    try {
      const visit = await ClinicalService.checkInPatient(patient.id, doctor.id, appt.id);
      setMessage(`Checked in ${patient.name} from appointment as Token #${visit.tokenNumber}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed');
    }
  };

  const handleDelete = async (id) => {
    setError('');
    setMessage('');
    try {
      await ClinicalService.deleteAppointment(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete appointment');
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h1 className="h4 fw-bold text-dark mb-1">Appointments</h1>
        <p className="small text-secondary mb-0">
          Schedule patient visits, manage approvals, and check patients directly into today&apos;s queue.
        </p>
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

      {isAdmin && (
        <div className="card-phc p-4">
          <h2 className="h6 fw-semibold text-dark mb-3">Book Appointment</h2>
          <form onSubmit={handleCreate} className="row g-3 align-items-end">
            <div className="col-12 col-md-3">
              <label className="form-label small fw-medium mb-1">Patient</label>
              <select
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                className="form-select form-select-sm"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-3">
              <label className="form-label small fw-medium mb-1">Doctor</label>
              <select
                value={form.doctorId}
                onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
                className="form-select form-select-sm"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small fw-medium mb-1">Date</label>
              <input
                type="date"
                required
                value={form.appointmentDate}
                onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small fw-medium mb-1">Time</label>
              <input
                type="time"
                value={form.appointmentTime}
                onChange={(e) => setForm({ ...form, appointmentTime: e.target.value })}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-12 col-md-2">
              <label className="form-label small fw-medium mb-1">Reason</label>
              <input
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Visit reason"
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-12">
              <button type="submit" disabled={saving} className="btn btn-phc btn-sm">
                {saving ? 'Booking...' : 'Book Appointment'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card-phc overflow-hidden">
        {loading ? (
          <div className="p-5 text-center small text-secondary">Loading appointments...</div>
        ) : appointments.length === 0 ? (
          <div className="p-5 text-center small text-secondary">No appointments booked yet.</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th className="py-2 px-3">Date &amp; Time</th>
                  <th className="py-2 px-3">Patient</th>
                  <th className="py-2 px-3">Doctor</th>
                  <th className="py-2 px-3">Reason</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
                  <tr key={appt.id}>
                    <td className="px-3 font-mono-data text-secondary" style={{ fontSize: '0.75rem' }}>
                      {appt.appointmentDate} {appt.appointmentTime ? `· ${appt.appointmentTime.slice(0, 5)}` : ''}
                    </td>
                    <td className="px-3 fw-semibold text-dark">{appt.patientName}</td>
                    <td className="px-3 text-dark">{appt.doctorName}</td>
                    <td className="px-3 text-secondary">{appt.reason || '—'}</td>
                    <td className="px-3 fw-semibold" style={{ fontSize: '0.75rem' }}>
                      <span
                        className={
                          appt.status === 'APPROVED'
                            ? 'text-success'
                            : appt.status === 'REJECTED'
                            ? 'text-danger'
                            : 'text-warning-emphasis'
                        }
                      >
                        {appt.status}
                      </span>
                    </td>
                    <td className="px-3 text-end">
                      {isAdmin && (
                        <div className="d-inline-flex align-items-center gap-2 justify-content-end">
                          {appt.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStatus(appt.id, 'APPROVED')}
                                className="btn btn-outline-success btn-sm"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatus(appt.id, 'REJECTED')}
                                className="btn btn-outline-danger btn-sm"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {appt.status === 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => handleCheckInFromAppointment(appt)}
                              className="btn btn-phc btn-sm"
                            >
                              Check In
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(appt.id)}
                            className="btn btn-outline-secondary btn-sm"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
