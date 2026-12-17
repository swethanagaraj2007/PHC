import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CheckCircle2, PhoneCall, XCircle } from 'lucide-react';
import ClinicalService from '../services/ClinicalService.js';
import AuthService from '../services/AuthService.js';

const BUCKET_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'OVERDUE', label: 'Overdue' },
  { key: 'DUE_TODAY', label: 'Due Today' },
  { key: 'UPCOMING', label: 'Upcoming' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export default function FollowUps() {
  const navigate = useNavigate();
  const role = AuthService.getRole();
  const isDoctor = role === 'DOCTOR';

  const [bucket, setBucket] = useState('ALL');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [outreachTarget, setOutreachTarget] = useState(null);
  const [outreachForm, setOutreachForm] = useState({
    channel: 'PHONE_CALL',
    outcome: 'REACHED_CONFIRMED',
    notes: '',
  });

  const [confirmTarget, setConfirmTarget] = useState(null);
  const [selectedReturnVisitId, setSelectedReturnVisitId] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({ scheduledDate: '', reason: '' });

  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await ClinicalService.getFollowUps(bucket));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load follow-ups');
    } finally {
      setLoading(false);
    }
  }, [bucket]);

  useEffect(() => {
    load();
  }, [load]);

  const submitOutreach = async (e) => {
    e.preventDefault();
    if (!outreachTarget) return;
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.recordOutreach(outreachTarget.id, outreachForm);
      setMessage(`Outreach recorded for ${outreachTarget.patientName}.`);
      setOutreachTarget(null);
      setOutreachForm({ channel: 'PHONE_CALL', outcome: 'REACHED_CONFIRMED', notes: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record outreach');
    } finally {
      setSubmitting(false);
    }
  };

  const submitConfirmReturn = async (e) => {
    e.preventDefault();
    if (!confirmTarget || !selectedReturnVisitId) return;
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.confirmReturnVisit(confirmTarget.id, Number(selectedReturnVisitId));
      setMessage(`Return visit #${selectedReturnVisitId} explicitly confirmed and linked.`);
      setConfirmTarget(null);
      setSelectedReturnVisitId('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm return visit');
    } finally {
      setSubmitting(false);
    }
  };

  const submitReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleForm.scheduledDate) return;
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      await ClinicalService.rescheduleFollowUp(rescheduleTarget.id, {
        scheduledDate: rescheduleForm.scheduledDate,
        reason: rescheduleForm.reason,
      });
      setMessage(`Follow-up rescheduled for ${rescheduleTarget.patientName}.`);
      setRescheduleTarget(null);
      setRescheduleForm({ scheduledDate: '', reason: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reschedule follow-up');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDoctorComplete = async (id) => {
    setError('');
    setMessage('');
    try {
      await ClinicalService.completeFollowUp(id);
      setMessage('Follow-up marked as completed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete follow-up');
    }
  };

  const handleDoctorCancel = async (id) => {
    setError('');
    setMessage('');
    try {
      await ClinicalService.cancelFollowUp(id, 'Cancelled during follow-up review');
      setMessage('Follow-up cancelled.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel follow-up');
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-1">Follow-up Continuity &amp; Outreach</h1>
          <p className="small text-secondary mb-0">
            Track scheduled, due-today, and overdue follow-ups, record outreach attempts, and explicitly confirm return visits.
          </p>
        </div>
        <button type="button" onClick={load} className="btn btn-outline-secondary btn-sm fw-semibold">
          Refresh
        </button>
      </div>

      {/* Filter Tabs */}
      <div>
        <div className="btn-group btn-group-sm flex-wrap" role="group" aria-label="Follow-up buckets">
          {BUCKET_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setBucket(tab.key)}
              className={`btn fw-semibold ${bucket === tab.key ? 'btn-dark' : 'btn-outline-secondary'}`}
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

      {loading ? (
        <div className="card-phc p-5 text-center small text-secondary">Loading follow-ups...</div>
      ) : items.length === 0 ? (
        <div className="card-phc p-5 text-center small text-secondary">No follow-ups in this category.</div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {items.map((item) => (
            <div key={item.id} className="card-phc p-4 d-flex flex-column gap-3">
              <div className="d-flex flex-column flex-lg-row justify-content-between gap-3">
                <div>
                  <div className="d-flex flex-wrap align-items-center gap-2 small text-secondary mb-1">
                    <BucketLabel bucket={item.bucket} daysOverdue={item.daysOverdue} />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-data">Scheduled: {item.scheduledDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-data">Origin Visit: {item.originVisitDate}</span>
                  </div>
                  <h2 className="h6 fw-bold text-dark mb-1">
                    {item.patientName}{' '}
                    <span className="font-mono-data small fw-normal text-secondary">({item.phoneNumber})</span>
                  </h2>
                  <p className="small text-dark mb-1">
                    Reason: {item.reason || 'Routine follow-up'} · Ordered by {item.doctorName}
                  </p>
                  {item.confirmedReturnVisitId && (
                    <p className="small fw-medium text-success mb-0">
                      Confirmed Return Visit #{item.confirmedReturnVisitId} ({item.confirmedReturnVisitDate}) by{' '}
                      {item.confirmedBy}
                    </p>
                  )}
                  {item.cancellationReason && (
                    <p className="small text-secondary mb-0">Cancelled: {item.cancellationReason}</p>
                  )}
                </div>

                <div className="d-flex flex-wrap align-items-start gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/patients/${item.patientId}`)}
                    className="btn btn-outline-secondary btn-sm text-nowrap"
                  >
                    Open Patient
                  </button>

                  {item.status === 'SCHEDULED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setOutreachTarget(item)}
                        className="btn btn-phc-outline btn-sm d-inline-flex align-items-center gap-1 text-nowrap"
                      >
                        <PhoneCall size={14} />
                        <span>Log Outreach ({item.outreachAttempts.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setConfirmTarget(item);
                          setSelectedReturnVisitId(
                            item.candidateReturnVisits[0] ? String(item.candidateReturnVisits[0].visitId) : ''
                          );
                        }}
                        className="btn btn-phc btn-sm d-inline-flex align-items-center gap-1 text-nowrap"
                      >
                        <CheckCircle2 size={14} />
                        <span>
                          Confirm Return Visit
                          {item.candidateReturnVisits.length > 0 ? ` (${item.candidateReturnVisits.length})` : ''}
                        </span>
                      </button>

                      {isDoctor && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(item);
                              setRescheduleForm({ scheduledDate: '', reason: item.reason || '' });
                            }}
                            className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1 text-nowrap"
                          >
                            <CalendarClock size={14} />
                            <span>Reschedule</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDoctorComplete(item.id)}
                            className="btn btn-outline-success btn-sm text-nowrap"
                          >
                            Mark Completed
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDoctorCancel(item.id)}
                            className="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-1 text-nowrap"
                          >
                            <XCircle size={14} />
                            <span>Cancel</span>
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {item.outreachAttempts.length > 0 && (
                <div className="pt-3 border-top">
                  <div className="small fw-semibold text-secondary mb-2">Outreach Attempts</div>
                  <div className="d-flex flex-column gap-1">
                    {item.outreachAttempts.map((o) => (
                      <div key={o.id} className="small text-secondary d-flex flex-wrap align-items-center gap-2">
                        <span className="font-mono-data">{o.attemptTime}</span>
                        <span aria-hidden="true">·</span>
                        <span className="fw-semibold text-dark">{o.channel.replace('_', ' ')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="fw-medium text-phc">{o.outcome.replace('_', ' ')}</span>
                        {o.notes && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{o.notes}</span>
                          </>
                        )}
                        <span className="text-muted">({o.recordedBy})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Outreach Modal */}
      {outreachTarget && (
        <div className="phc-modal-backdrop">
          <div className="phc-modal-card">
            <h2 className="h6 fw-bold text-dark mb-3">Record Outreach · {outreachTarget.patientName}</h2>
            <form onSubmit={submitOutreach} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-medium mb-1">Channel</label>
                <select
                  value={outreachForm.channel}
                  onChange={(e) => setOutreachForm({ ...outreachForm, channel: e.target.value })}
                  className="form-select form-select-sm"
                >
                  <option value="PHONE_CALL">Phone Call</option>
                  <option value="SMS">SMS</option>
                  <option value="HOME_VISIT">Home Visit</option>
                  <option value="IN_PERSON">In Person</option>
                </select>
              </div>
              <div>
                <label className="form-label small fw-medium mb-1">Outcome</label>
                <select
                  value={outreachForm.outcome}
                  onChange={(e) => setOutreachForm({ ...outreachForm, outcome: e.target.value })}
                  className="form-select form-select-sm"
                >
                  <option value="REACHED_CONFIRMED">Reached — Confirmed Visit</option>
                  <option value="NO_ANSWER">No Answer</option>
                  <option value="RESCHEDULE_REQUESTED">Reschedule Requested</option>
                  <option value="WRONG_NUMBER">Wrong / Unreachable Number</option>
                  <option value="DECLINED">Patient Declined</option>
                </select>
              </div>
              <div>
                <label className="form-label small fw-medium mb-1">Outreach Notes</label>
                <textarea
                  rows={3}
                  value={outreachForm.notes}
                  onChange={(e) => setOutreachForm({ ...outreachForm, notes: e.target.value })}
                  placeholder="Summary of call or message..."
                  className="form-control form-control-sm"
                />
              </div>
              <div className="d-flex justify-content-end gap-2 pt-2">
                <button type="button" onClick={() => setOutreachTarget(null)} className="btn btn-outline-secondary btn-sm">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn btn-phc btn-sm">
                  {submitting ? 'Saving...' : 'Save Outreach'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Explicit Return Visit Confirmation Modal */}
      {confirmTarget && (
        <div className="phc-modal-backdrop">
          <div className="phc-modal-card">
            <h2 className="h6 fw-bold text-dark mb-2">Confirm Return Visit · {confirmTarget.patientName}</h2>
            <p className="small text-secondary mb-3">
              Return visits are never linked automatically. Select the verified visit that satisfies this follow-up
              (scheduled {confirmTarget.scheduledDate}).
            </p>
            {confirmTarget.candidateReturnVisits.length === 0 ? (
              <div>
                <div className="alert alert-warning small py-2 px-3">
                  No unlinked return visits exist for this patient yet. Check in the patient for today first, then
                  confirm their return visit here.
                </div>
                <div className="d-flex justify-content-end">
                  <button type="button" onClick={() => setConfirmTarget(null)} className="btn btn-outline-secondary btn-sm">
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitConfirmReturn} className="d-flex flex-column gap-3">
                <div>
                  <label className="form-label small fw-medium mb-1">Select Return Visit</label>
                  <select
                    required
                    value={selectedReturnVisitId}
                    onChange={(e) => setSelectedReturnVisitId(e.target.value)}
                    className="form-select form-select-sm"
                  >
                    {confirmTarget.candidateReturnVisits.map((cv) => (
                      <option key={cv.visitId} value={cv.visitId}>
                        Visit #{cv.visitId} · {cv.visitDate} · {cv.status} ({cv.doctorName || 'Doctor'})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="d-flex justify-content-end gap-2 pt-2">
                  <button type="button" onClick={() => setConfirmTarget(null)} className="btn btn-outline-secondary btn-sm">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="btn btn-phc btn-sm">
                    {submitting ? 'Confirming...' : 'Confirm & Link Visit'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Doctor Reschedule Modal */}
      {rescheduleTarget && (
        <div className="phc-modal-backdrop">
          <div className="phc-modal-card">
            <h2 className="h6 fw-bold text-dark mb-3">Reschedule Follow-up · {rescheduleTarget.patientName}</h2>
            <form onSubmit={submitReschedule} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-medium mb-1">New Follow-up Date *</label>
                <input
                  type="date"
                  required
                  value={rescheduleForm.scheduledDate}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, scheduledDate: e.target.value })}
                  className="form-control form-control-sm"
                />
              </div>
              <div>
                <label className="form-label small fw-medium mb-1">Reason / Notes</label>
                <textarea
                  rows={2}
                  value={rescheduleForm.reason}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, reason: e.target.value })}
                  className="form-control form-control-sm"
                />
              </div>
              <div className="d-flex justify-content-end gap-2 pt-2">
                <button type="button" onClick={() => setRescheduleTarget(null)} className="btn btn-outline-secondary btn-sm">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn btn-phc btn-sm">
                  {submitting ? 'Saving...' : 'Save New Date'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function BucketLabel({ bucket, daysOverdue }) {
  switch (bucket) {
    case 'OVERDUE':
      return <span className="fw-semibold text-danger">OVERDUE ({daysOverdue}d)</span>;
    case 'DUE_TODAY':
      return <span className="fw-semibold text-warning-emphasis">DUE TODAY</span>;
    case 'UPCOMING':
      return <span className="fw-semibold text-primary">UPCOMING</span>;
    case 'COMPLETED':
      return <span className="fw-semibold text-success">COMPLETED</span>;
    default:
      return <span className="fw-semibold text-secondary">CANCELLED</span>;
  }
}
