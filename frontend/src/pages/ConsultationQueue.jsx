import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ClinicalService from '../services/ClinicalService.js';

export default function ConsultationQueue() {
  const navigate = useNavigate();
  const [readyQueue, setReadyQueue] = useState([]);
  const [activeQueue, setActiveQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ready, active] = await Promise.all([
        ClinicalService.getReadyForDoctorQueue(),
        ClinicalService.getInConsultationQueue(),
      ]);
      setReadyQueue(ready);
      setActiveQueue(active);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load consultation queue');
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
          <h1 className="h4 fw-bold text-dark mb-1">Doctor Consultation Queue</h1>
          <p className="small text-secondary mb-0">
            Patients with recorded vitals ready for clinical review and consultation.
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

      {activeQueue.length > 0 && (
        <section>
          <h2 className="h6 fw-semibold text-secondary mb-3">Currently In Consultation</h2>
          <div className="row g-3">
            {activeQueue.map((visit) => (
              <div key={visit.id} className="col-12 col-md-6 col-lg-4">
                <div className="card-phc border-success p-4 h-100 d-flex flex-column justify-content-between gap-3">
                  <div>
                    <div className="d-flex align-items-center justify-content-between small text-phc fw-semibold mb-1">
                      <span className="font-mono-data">Token #{visit.tokenNumber}</span>
                      <span>In Consultation</span>
                    </div>
                    <div className="fw-bold text-dark">{visit.patient?.name}</div>
                    <div className="small text-secondary tabular-nums">
                      {visit.patient?.age} yrs · {visit.patient?.gender} · {visit.patient?.bloodGroup}
                    </div>
                    {visit.patient?.knownAllergies && visit.patient.knownAllergies !== 'None' && (
                      <div className="alert alert-danger py-1 px-2 mt-2 mb-0 small fw-medium">
                        Allergy: {visit.patient.knownAllergies}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/patients/${visit.patient?.id}?visit=${visit.id}`)}
                    className="btn btn-phc btn-sm w-100"
                  >
                    Continue Consultation
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="h6 fw-semibold text-secondary mb-3">Ready for Doctor ({readyQueue.length})</h2>
        {loading ? (
          <div className="card-phc p-5 text-center small text-secondary">Loading consultation queue...</div>
        ) : readyQueue.length === 0 ? (
          <div className="card-phc p-5 text-center small text-secondary">
            No patients currently waiting for consultation.
          </div>
        ) : (
          <div className="row g-3">
            {readyQueue.map((visit) => (
              <div key={visit.id} className="col-12 col-md-6 col-lg-4">
                <div className="card-phc p-4 h-100 d-flex flex-column justify-content-between gap-3">
                  <div>
                    <div className="d-flex align-items-center justify-content-between small text-secondary mb-1">
                      <span className="font-mono-data fw-semibold text-dark">Token #{visit.tokenNumber}</span>
                      <span>Ready for Doctor</span>
                    </div>
                    <div className="fw-bold text-dark">{visit.patient?.name}</div>
                    <div className="small text-secondary tabular-nums">
                      {visit.patient?.age} yrs · {visit.patient?.gender} · {visit.patient?.bloodGroup}
                    </div>
                    {visit.vitalsRecordedAt && (
                      <div className="small text-secondary mt-2 font-mono-data">
                        Vitals recorded at{' '}
                        {new Date(visit.vitalsRecordedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    )}
                    {visit.patient?.knownAllergies && visit.patient.knownAllergies !== 'None' && (
                      <div className="alert alert-danger py-1 px-2 mt-2 mb-0 small fw-medium">
                        Allergy: {visit.patient.knownAllergies}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/patients/${visit.patient?.id}?visit=${visit.id}`)}
                    className="btn btn-dark btn-sm w-100"
                  >
                    Start Consultation
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
