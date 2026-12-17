import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ClinicalService from '../services/ClinicalService.js';
import AuthService from '../services/AuthService.js';

const STATUS_TABS = [
  { key: 'ALL', label: 'All Investigations' },
  { key: 'REQUESTED', label: 'Requested (Pending Result)' },
  { key: 'RESULT_RECORDED', label: 'Awaiting Doctor Review' },
  { key: 'REVIEWED', label: 'Reviewed' },
];

export default function Investigations() {
  const navigate = useNavigate();
  const role = AuthService.getRole();
  const isDoctor = role === 'DOCTOR';

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [resultTarget, setResultTarget] = useState(null);
  const [resultForm, setResultForm] = useState({
    resultValue: '',
    referenceRange: '',
    interpretationFlag: 'NORMAL',
    externalReportRef: '',
  });

  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await ClinicalService.getInvestigations(statusFilter));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load investigations');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const submitResult = async (e) => {
    e.preventDefault();
    if (!resultTarget) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.recordInvestigationResult(resultTarget.id, resultForm);
      setMessage(`Recorded result for ${resultTarget.testName}.`);
      setResultTarget(null);
      setResultForm({ resultValue: '', referenceRange: '', interpretationFlag: 'NORMAL', externalReportRef: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record result');
    } finally {
      setSaving(false);
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.reviewInvestigation(reviewTarget.id, reviewNotes);
      setMessage(`Marked ${reviewTarget.testName} as reviewed.`);
      setReviewTarget(null);
      setReviewNotes('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-1">Laboratory &amp; Diagnostic Investigations</h1>
          <p className="small text-secondary mb-0">
            Track PHC lab and external diagnostic requests, record test results, and complete doctor reviews.
          </p>
        </div>
        <button type="button" onClick={load} className="btn btn-outline-secondary btn-sm fw-semibold">
          Refresh
        </button>
      </div>

      <div>
        <div className="btn-group btn-group-sm flex-wrap" role="group" aria-label="Investigation statuses">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`btn fw-semibold ${statusFilter === tab.key ? 'btn-dark' : 'btn-outline-secondary'}`}
            >
              {tab.label}
            </button>
          ))}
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

      <div className="card-phc overflow-hidden">
        {loading ? (
          <div className="p-5 text-center small text-secondary">Loading investigations...</div>
        ) : items.length === 0 ? (
          <div className="p-5 text-center small text-secondary">
            No investigations found in this status. Doctors can request tests directly from a patient consultation.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th className="py-2 px-3">Patient</th>
                  <th className="py-2 px-3">Test &amp; Source</th>
                  <th className="py-2 px-3">Result</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-3">
                      <div className="fw-semibold text-dark">{inv.patientName}</div>
                      <div className="text-secondary font-mono-data" style={{ fontSize: '0.75rem' }}>
                        Visit #{inv.visitId} · {inv.visitDate}
                      </div>
                    </td>
                    <td className="px-3">
                      <div className="fw-semibold text-dark">{inv.testName}</div>
                      <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                        {inv.category} · {inv.labSource === 'PHC_LAB' ? 'PHC Lab' : 'External Lab'}
                      </div>
                      {inv.requestNotes && (
                        <div className="text-secondary mt-1" style={{ fontSize: '0.75rem' }}>
                          {inv.requestNotes}
                        </div>
                      )}
                    </td>
                    <td className="px-3">
                      {inv.resultValue ? (
                        <div>
                          <div
                            className={`font-mono-data fw-semibold ${
                              inv.interpretationFlag === 'CRITICAL' || inv.interpretationFlag === 'ABNORMAL'
                                ? 'text-danger'
                                : 'text-dark'
                            }`}
                          >
                            {inv.resultValue} ({inv.interpretationFlag})
                          </div>
                          {inv.referenceRange && (
                            <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                              Ref: {inv.referenceRange}
                            </div>
                          )}
                          {inv.externalReportRef && (
                            <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                              Report Ref: {inv.externalReportRef}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-secondary" style={{ fontSize: '0.75rem' }}>
                          Pending result
                        </span>
                      )}
                    </td>
                    <td className="px-3 fw-semibold" style={{ fontSize: '0.75rem' }}>
                      <span
                        className={
                          inv.status === 'REVIEWED'
                            ? 'text-success'
                            : inv.status === 'RESULT_RECORDED'
                            ? 'text-warning-emphasis'
                            : 'text-primary'
                        }
                      >
                        {inv.status.replace('_', ' ')}
                      </span>
                      {inv.doctorReviewNotes && isDoctor && (
                        <div className="fw-normal text-secondary mt-1">{inv.doctorReviewNotes}</div>
                      )}
                    </td>
                    <td className="px-3 text-end">
                      <div className="d-inline-flex align-items-center gap-2 justify-content-end">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${inv.patientId}`)}
                          className="btn btn-outline-secondary btn-sm text-nowrap"
                        >
                          Patient
                        </button>
                        {inv.status !== 'REVIEWED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setResultTarget(inv);
                              setResultForm({
                                resultValue: inv.resultValue || '',
                                referenceRange: inv.referenceRange || '',
                                interpretationFlag: inv.interpretationFlag || 'NORMAL',
                                externalReportRef: inv.externalReportRef || '',
                              });
                            }}
                            className="btn btn-phc-outline btn-sm text-nowrap"
                          >
                            {inv.resultValue ? 'Update Result' : 'Record Result'}
                          </button>
                        )}
                        {isDoctor && inv.status === 'RESULT_RECORDED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewTarget(inv);
                              setReviewNotes('');
                            }}
                            className="btn btn-phc btn-sm text-nowrap"
                          >
                            Review Result
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Result Modal */}
      {resultTarget && (
        <div className="phc-modal-backdrop">
          <div className="phc-modal-card">
            <h2 className="h6 fw-bold text-dark mb-3">Record Result · {resultTarget.testName}</h2>
            <form onSubmit={submitResult} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-medium mb-1">Result Value *</label>
                <input
                  required
                  value={resultForm.resultValue}
                  onChange={(e) => setResultForm({ ...resultForm, resultValue: e.target.value })}
                  placeholder="e.g., 156 mg/dL or Negative"
                  className="form-control form-control-sm"
                />
              </div>
              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small fw-medium mb-1">Reference Range</label>
                  <input
                    value={resultForm.referenceRange}
                    onChange={(e) => setResultForm({ ...resultForm, referenceRange: e.target.value })}
                    placeholder="e.g., 70 - 100 mg/dL"
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-medium mb-1">Interpretation Flag</label>
                  <select
                    value={resultForm.interpretationFlag}
                    onChange={(e) => setResultForm({ ...resultForm, interpretationFlag: e.target.value })}
                    className="form-select form-select-sm"
                  >
                    <option value="NORMAL">NORMAL</option>
                    <option value="ABNORMAL">ABNORMAL</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="form-label small fw-medium mb-1">External Report Reference</label>
                <input
                  value={resultForm.externalReportRef}
                  onChange={(e) => setResultForm({ ...resultForm, externalReportRef: e.target.value })}
                  placeholder="Optional report number or lab slip ID"
                  className="form-control form-control-sm"
                />
              </div>
              <div className="d-flex justify-content-end gap-2 pt-2">
                <button type="button" onClick={() => setResultTarget(null)} className="btn btn-outline-secondary btn-sm">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn btn-phc btn-sm">
                  {saving ? 'Saving...' : 'Save Result'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Doctor Review Modal */}
      {reviewTarget && (
        <div className="phc-modal-backdrop">
          <div className="phc-modal-card">
            <h2 className="h6 fw-bold text-dark mb-3">Doctor Review · {reviewTarget.testName}</h2>
            <div className="p-2 bg-light border rounded small mb-3">
              <div>
                <span className="fw-semibold">Patient:</span> {reviewTarget.patientName}
              </div>
              <div>
                <span className="fw-semibold">Result:</span> {reviewTarget.resultValue} ({reviewTarget.interpretationFlag})
              </div>
            </div>
            <form onSubmit={submitReview} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-medium mb-1">Doctor Review Notes</label>
                <textarea
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Clinical interpretation or next steps..."
                  className="form-control form-control-sm"
                />
              </div>
              <div className="d-flex justify-content-end gap-2 pt-2">
                <button type="button" onClick={() => setReviewTarget(null)} className="btn btn-outline-secondary btn-sm">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn btn-phc btn-sm">
                  {saving ? 'Saving...' : 'Complete Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
