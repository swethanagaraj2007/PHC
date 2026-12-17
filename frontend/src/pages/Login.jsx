import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import AuthService from '../services/AuthService.js';

const DEMO_USERS = [
  { label: 'Doctor', username: 'doctor1', pass: 'doctor123', desc: 'Consultations, prescriptions, investigations, follow-ups' },
  { label: 'Nurse', username: 'nurse1', pass: 'nurse123', desc: 'Vitals intake, lab results, follow-up outreach' },
  { label: 'Admin', username: 'admin', pass: 'admin123', desc: 'Patient registration, check-ins, appointments, staff' },
];

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    const result = await AuthService.login(username, password);
    setLoading(false);
    if (!result.success) {
      setError(result.error || 'Sign in failed');
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  const quickLogin = async (u, p) => {
    setUsername(u);
    setPassword(p);
    setLoading(true);
    setError('');
    const result = await AuthService.login(u, p);
    setLoading(false);
    if (!result.success) {
      setError(result.error || 'Sign in failed');
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="card-phc p-4 p-sm-5 w-100" style={{ maxWidth: '440px' }}>
        <div className="mb-4">
          <div
            className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3 text-phc"
            style={{ width: '40px', height: '40px', backgroundColor: '#f0fdfa' }}
          >
            <ShieldCheck size={20} />
          </div>
          <h1 className="h5 fw-bold text-dark mb-1">Primary Healthcare Management</h1>
          <p className="small text-secondary mb-0">
            Longitudinal patient records and continuity of care across PHC visits.
          </p>
        </div>

        {error && (
          <div className="alert alert-danger py-2 px-3 small" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label small fw-medium" htmlFor="login-username">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="form-control form-control-sm"
              placeholder="Enter staff username"
            />
          </div>

          <div className="mb-3">
            <label className="form-label small fw-medium" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="form-control form-control-sm"
              placeholder="Enter password"
            />
          </div>

          <button type="submit" disabled={loading} className="btn btn-phc w-100 btn-sm py-2">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-4 pt-3 border-top">
          <p className="small fw-medium text-secondary mb-2">Demo Staff Accounts</p>
          <div className="d-grid gap-2">
            {DEMO_USERS.map((item) => (
              <button
                key={item.username}
                type="button"
                disabled={loading}
                onClick={() => quickLogin(item.username, item.pass)}
                className="btn btn-light border text-start p-2 d-flex align-items-center justify-content-between gap-2"
              >
                <div>
                  <div className="small fw-semibold text-dark">
                    {item.label} <span className="font-mono-data text-secondary">({item.username})</span>
                  </div>
                  <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                    {item.desc}
                  </div>
                </div>
                <span className="small fw-semibold text-phc text-nowrap">Sign in</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
