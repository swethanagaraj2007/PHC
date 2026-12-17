import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ClinicalService from '../services/ClinicalService.js';

const STATUS_LABEL = {
  VITALS_PENDING: 'Vitals Pending',
  READY_FOR_DOCTOR: 'Ready for Doctor',
  IN_CONSULTATION: 'In Consultation',
  COMPLETED: 'Completed',
};

export default function TodaysQueue() {
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setQueue(await ClinicalService.getTodaysQueue());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load today's queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-1">Today&apos;s Visit Queue</h1>
          <p className="small text-secondary mb-0">
            Live queue across intake check-in, nurse vitals, and doctor consultation.
          </p>
        </div>
        <button type="button" onClick={load} className="btn btn-outline-secondary btn-sm fw-semibold">
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger py-2 px-3 small mb-0" role="alert">
          {error}
        </div>
      )}

      <div className="card-phc overflow-hidden">
        {loading ? (
          <div className="p-5 text-center small text-secondary">Loading today&apos;s queue...</div>
        ) : queue.length === 0 ? (
          <div className="p-5 text-center small text-secondary">
            No patients checked in today yet. Check in a patient from the Patients directory.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th className="py-2 px-3">Token</th>
                  <th className="py-2 px-3">Patient</th>
                  <th className="py-2 px-3">Assigned Doctor</th>
                  <th className="py-2 px-3">Workflow Stage</th>
                  <th className="py-2 px-3">Check-in Time</th>
                  <th className="py-2 px-3 text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((visit) => (
                  <tr key={visit.id}>
                    <td className="px-3 font-mono-data fw-semibold text-dark">#{visit.tokenNumber}</td>
                    <td className="px-3">
                      <div className="fw-semibold text-dark">{visit.patient?.name}</div>
                      <div className="text-secondary tabular-nums" style={{ fontSize: '0.75rem' }}>
                        {visit.patient?.age} yrs · {visit.patient?.gender}
                      </div>
                    </td>
                    <td className="px-3 text-dark">{visit.doctor?.name || visit.doctorName || 'Unassigned'}</td>
                    <td className="px-3 fw-semibold" style={{ fontSize: '0.75rem' }}>
                      <span
                        className={
                          visit.status === 'COMPLETED'
                            ? 'text-success'
                            : visit.status === 'IN_CONSULTATION'
                            ? 'text-phc'
                            : visit.status === 'READY_FOR_DOCTOR'
                            ? 'text-primary'
                            : 'text-warning-emphasis'
                        }
                      >
                        {STATUS_LABEL[visit.status] || visit.status}
                      </span>
                    </td>
                    <td className="px-3 font-mono-data text-secondary" style={{ fontSize: '0.75rem' }}>
                      {visit.checkInTime
                        ? new Date(visit.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '—'}
                    </td>
                    <td className="px-3 text-end">
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${visit.patient?.id}?visit=${visit.id}`)}
                        className="btn btn-phc-outline btn-sm"
                      >
                        Open
                      </button>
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
