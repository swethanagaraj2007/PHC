import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CalendarCheck,
  ClipboardList,
  FlaskConical,
  RefreshCw,
  Stethoscope,
  Users,
} from 'lucide-react';
import ClinicalService from '../services/ClinicalService.js';
import AuthService from '../services/AuthService.js';

const QUICK_ACTIONS = {
  ADMIN: [
    { label: 'Register & Check In Patient', to: '/patients', icon: Users },
    { label: "Today's Queue", to: '/queue/today', icon: ClipboardList },
    { label: 'Manage Appointments', to: '/appointments', icon: CalendarCheck },
    { label: 'Follow-up Confirmation', to: '/follow-ups', icon: RefreshCw },
  ],
  NURSE: [
    { label: 'Open Vitals Queue', to: '/queue/vitals', icon: Activity },
    { label: 'Follow-up Outreach', to: '/follow-ups', icon: RefreshCw },
    { label: 'Lab Test Results', to: '/investigations', icon: FlaskConical },
  ],
  DOCTOR: [
    { label: 'Open Consultation Queue', to: '/queue/consultation', icon: Stethoscope },
    { label: 'Search Patient History', to: '/patients', icon: Users },
    { label: 'Follow-up Schedule', to: '/follow-ups', icon: RefreshCw },
    { label: 'Pending Lab Reviews', to: '/investigations', icon: FlaskConical },
  ],
};

export default function Dashboard() {
  const role = AuthService.getRole() || 'NURSE';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await ClinicalService.getDashboardOverview());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = data
    ? role === 'ADMIN'
      ? [
          { label: 'Registered Patients', value: data.totalPatients },
          { label: 'Doctors on Roster', value: data.totalDoctors },
          { label: "Today's Appointments", value: data.todaysAppointments },
          { label: 'Patients Checked In Today', value: data.patientsSeenToday },
          { label: 'Scheduled Follow-ups', value: data.pendingFollowUps },
          { label: 'Overdue Follow-ups', value: data.overdueFollowUps },
        ]
      : role === 'NURSE'
      ? [
          { label: 'Patients Seen Today', value: data.patientsSeenToday },
          { label: "Today's Appointments", value: data.todaysAppointments },
          { label: 'Scheduled Follow-ups', value: data.pendingFollowUps },
          { label: 'Overdue Follow-ups', value: data.overdueFollowUps },
          { label: 'Pending Lab Results', value: data.pendingInvestigations },
        ]
      : [
          { label: 'Registered Patients', value: data.totalPatients },
          { label: 'Patients Seen Today', value: data.patientsSeenToday },
          { label: 'Scheduled Follow-ups', value: data.pendingFollowUps },
          { label: 'Overdue Follow-ups', value: data.overdueFollowUps },
          { label: 'Pending Investigations', value: data.pendingInvestigations },
          { label: 'Clinical Briefs Generated', value: data.aiSummariesGenerated },
        ]
    : [];

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-1">Primary Health Centre Overview</h1>
          <p className="small text-secondary mb-0">
            Daily clinical operations, follow-up continuity, and patient care metrics.
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="btn btn-outline-secondary btn-sm fw-semibold"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger py-2 px-3 small mb-0" role="alert">
          {error}
        </div>
      )}

      {/* Quick Actions */}
      <div className="row g-3">
        {(QUICK_ACTIONS[role] || []).map((action) => {
          const Icon = action.icon;
          return (
            <div key={action.to} className="col-12 col-sm-6 col-lg-3">
              <Link
                to={action.to}
                className="card-phc p-3 d-flex align-items-center gap-3 text-decoration-none text-dark h-100"
              >
                <div
                  className="d-flex align-items-center justify-content-center rounded-3 text-phc flex-shrink-0"
                  style={{ width: '36px', height: '36px', backgroundColor: '#f0fdfa' }}
                >
                  <Icon size={16} />
                </div>
                <span className="small fw-semibold">{action.label}</span>
              </Link>
            </div>
          );
        })}
      </div>

      {loading ? (
        <div className="card-phc p-5 text-center small text-secondary">Loading dashboard metrics...</div>
      ) : (
        <>
          {/* KPI Metrics */}
          <div className="row g-3">
            {stats.map((stat) => (
              <div key={stat.label} className="col-6 col-md-4 col-lg-2">
                <div className="card-phc p-3 h-100">
                  <div className="text-secondary fw-medium" style={{ fontSize: '0.75rem' }}>
                    {stat.label}
                  </div>
                  <div className="fs-4 fw-bold text-dark tabular-nums mt-1">{stat.value}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Analytics & Activity */}
          <div className="row g-4">
            <div className="col-12 col-lg-6">
              <div className="card-phc p-4 h-100">
                <h2 className="h6 fw-semibold text-dark mb-3">Visits This Week</h2>
                <BarList points={data?.patientsThisWeek || []} />
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="card-phc p-4 h-100">
                <h2 className="h6 fw-semibold text-dark mb-3">Monthly Consultation Trend</h2>
                <BarList points={data?.monthlyVisits || []} />
              </div>
            </div>

            {role === 'DOCTOR' && (
              <>
                <div className="col-12 col-lg-6">
                  <div className="card-phc p-4 h-100">
                    <h2 className="h6 fw-semibold text-dark mb-3">Common Recorded Diagnoses</h2>
                    <BarList points={data?.commonDiseases || []} emptyText="No diagnoses recorded yet." />
                  </div>
                </div>

                <div className="col-12 col-lg-6">
                  <div className="card-phc p-4 h-100">
                    <h2 className="h6 fw-semibold text-dark mb-3">Recent Consultations</h2>
                    {(data?.recentActivity || []).length === 0 ? (
                      <p className="small text-secondary mb-0">No consultations recorded yet.</p>
                    ) : (
                      <ul className="list-group list-group-flush">
                        {data?.recentActivity.slice(0, 6).map((item, idx) => (
                          <li
                            key={`${item.title}-${idx}`}
                            className="list-group-item px-0 d-flex align-items-start justify-content-between gap-3"
                          >
                            <div>
                              <div className="small fw-semibold text-dark">{item.title}</div>
                              <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                                {item.subtitle}
                              </div>
                            </div>
                            <span className="text-secondary tabular-nums text-nowrap" style={{ fontSize: '0.75rem' }}>
                              {item.timestamp}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </>
            )}

            {(role === 'ADMIN' || role === 'DOCTOR') && (
              <>
                <div className="col-12 col-lg-6">
                  <div className="card-phc p-4 h-100">
                    <h2 className="h6 fw-semibold text-dark mb-3">Patient Age Distribution</h2>
                    <BarList points={data?.ageDistribution || []} />
                  </div>
                </div>

                <div className="col-12 col-lg-6">
                  <div className="card-phc p-4 h-100">
                    <h2 className="h6 fw-semibold text-dark mb-3">Patient Gender Distribution</h2>
                    <BarList points={data?.genderDistribution || []} />
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function BarList({ points, emptyText = 'No data available.' }) {
  if (!points.length) {
    return <p className="small text-secondary mb-0">{emptyText}</p>;
  }
  const max = Math.max(1, ...points.map((p) => Number(p.value || 0)));
  return (
    <div className="d-flex flex-column gap-2">
      {points.map((pt) => {
        const pct = Math.round((Number(pt.value || 0) / max) * 100);
        return (
          <div key={pt.label} className="d-flex align-items-center gap-3 small">
            <div
              className="text-secondary fw-medium text-truncate"
              style={{ width: '112px', fontSize: '0.75rem' }}
              title={pt.label}
            >
              {pt.label}
            </div>
            <div className="progress flex-grow-1" style={{ height: '8px' }}>
              <div
                className="progress-bar"
                role="progressbar"
                style={{ width: `${pct}%`, backgroundColor: '#0f766e' }}
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
            <div className="font-mono-data fw-semibold text-dark text-end" style={{ width: '36px', fontSize: '0.75rem' }}>
              {pt.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
