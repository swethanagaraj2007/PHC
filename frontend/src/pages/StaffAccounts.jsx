import { useCallback, useEffect, useState } from 'react';
import ClinicalService from '../services/ClinicalService.js';
import AuthService from '../services/AuthService.js';

export default function StaffAccounts() {
  const currentUsername = AuthService.getUsername();
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState({ username: '', email: '', password: '', role: 'NURSE' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setAccounts(await ClinicalService.getAccounts());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await ClinicalService.createAccount({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      setForm({ username: '', email: '', password: '', role: 'NURSE' });
      setMessage('Staff account created.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account');
    }
  };

  const handleDelete = async (id) => {
    setError('');
    setMessage('');
    try {
      await ClinicalService.deleteAccount(id);
      setMessage('Staff account removed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove account');
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h1 className="h4 fw-bold text-dark mb-1">Staff Accounts</h1>
        <p className="small text-secondary mb-0">
          Manage ADMIN, DOCTOR, and NURSE user accounts with backend role-based access control.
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

      <div className="card-phc p-4">
        <h2 className="h6 fw-semibold text-dark mb-3">Create Staff Account</h2>
        <form onSubmit={handleCreate} className="row g-3 align-items-end">
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">Username *</label>
            <input
              required
              minLength={3}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="form-control form-control-sm"
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">Email *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="form-control form-control-sm"
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">Password (min 6) *</label>
            <input
              required
              type="password"
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="form-control form-control-sm"
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">Role *</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="form-select form-select-sm"
            >
              <option value="NURSE">NURSE</option>
              <option value="DOCTOR">DOCTOR</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>
          <div className="col-12">
            <button type="submit" className="btn btn-phc btn-sm">
              Create Account
            </button>
          </div>
        </form>
      </div>

      <div className="card-phc overflow-hidden">
        {loading ? (
          <div className="p-5 text-center small text-secondary">Loading accounts...</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th className="py-2 px-3">Username</th>
                  <th className="py-2 px-3">Email</th>
                  <th className="py-2 px-3">Role</th>
                  <th className="py-2 px-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((acc) => (
                  <tr key={acc.id}>
                    <td className="px-3 fw-semibold text-dark">{acc.username}</td>
                    <td className="px-3 text-secondary">{acc.email}</td>
                    <td className="px-3 fw-semibold text-dark" style={{ fontSize: '0.75rem' }}>
                      {acc.role}
                    </td>
                    <td className="px-3 text-end">
                      {acc.username.toLowerCase() !== currentUsername?.toLowerCase() && (
                        <button
                          type="button"
                          onClick={() => handleDelete(acc.id)}
                          className="btn btn-outline-danger btn-sm"
                        >
                          Remove
                        </button>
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
