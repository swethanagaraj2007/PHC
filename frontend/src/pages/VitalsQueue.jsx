import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ClinicalService from '../services/ClinicalService.js';

export default function VitalsQueue() {
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setQueue(await ClinicalService.getVitalsPendingQueue());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vitals queue');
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
          <h1 className="h4 fw-bold text-dark mb-1">Nurse Vitals Queue</h1>
          <p className="small text-secondary mb-0 tabular-nums">
            {queue.length} patient{queue.length === 1 ? '' : 's'} waiting for intake vitals recording.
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

      {loading ? (
        <div className="card-phc p-5 text-center small text-secondary">Loading vitals queue...</div>
      ) : queue.length === 0 ? (
        <div className="card-phc p-5 text-center small text-secondary">No patients currently waiting for vitals.</div>
      ) : (
        <div className="row g-3">
          {queue.map((visit) => (
            <div key={visit.id} className="col-12 col-md-6 col-lg-4">
              <div className="card-phc p-4 h-100 d-flex flex-column justify-content-between gap-3">
                <div>
                  <div className="d-flex align-items-center justify-content-between small text-secondary mb-2">
                    <span className="font-mono-data fw-semibold text-dark">Token #{visit.tokenNumber}</span>
                    <span>Vitals Pending</span>
                  </div>
                  <h2 className="h6 fw-bold text-dark mb-1">{visit.patient?.name}</h2>
                  <p className="small text-secondary tabular-nums mb-0">
                    {visit.patient?.age} yrs · {visit.patient?.gender} · {visit.patient?.bloodGroup}
                  </p>

                  {visit.patient?.knownAllergies && visit.patient.knownAllergies !== 'None' && (
                    <div className="alert alert-danger py-1 px-2 mt-3 mb-0 small fw-medium">
                      Allergy: {visit.patient.knownAllergies}
                    </div>
                  )}
                  {visit.patient?.chronicDiseases && visit.patient.chronicDiseases !== 'None' && (
                    <div className="small text-secondary mt-2">
                      Chronic conditions: {visit.patient.chronicDiseases}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/patients/${visit.patient?.id}?visit=${visit.id}`)}
                  className="btn btn-phc btn-sm w-100"
                >
                  Record Vitals
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
