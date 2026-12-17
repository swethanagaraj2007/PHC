import { useCallback, useEffect, useState } from 'react';
import ClinicalService from '../services/ClinicalService.js';
import AuthService from '../services/AuthService.js';

const emptyDoctor = {
  name: '',
  specialization: '',
  qualification: '',
  experience: '',
  phoneNumber: '',
  email: '',
};

export default function Doctors() {
  const isAdmin = AuthService.getRole() === 'ADMIN';
  const [doctors, setDoctors] = useState([]);
  const [form, setForm] = useState(emptyDoctor);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setDoctors(await ClinicalService.getDoctors());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load doctors');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const payload = {
        name: form.name.trim(),
        specialization: form.specialization.trim(),
        qualification: form.qualification.trim(),
        experience: Number(form.experience || 0),
        phoneNumber: form.phoneNumber.trim(),
        email: form.email.trim(),
      };
      if (editingId) {
        await ClinicalService.updateDoctor(editingId, payload);
        setMessage('Doctor updated.');
      } else {
        await ClinicalService.createDoctor(payload);
        setMessage('Doctor added to roster.');
      }
      setForm(emptyDoctor);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save doctor');
    }
  };

  const startEdit = (doc) => {
    setEditingId(doc.id);
    setForm({
      name: doc.name,
      specialization: doc.specialization,
      qualification: doc.qualification,
      experience: String(doc.experience),
      phoneNumber: doc.phoneNumber,
      email: doc.email,
    });
  };

  const handleDelete = async (id) => {
    setError('');
    setMessage('');
    try {
      await ClinicalService.deleteDoctor(id);
      setMessage('Doctor removed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete doctor');
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h1 className="h4 fw-bold text-dark mb-1">Doctors Roster</h1>
        <p className="small text-secondary mb-0">Primary Health Centre physicians and specializations.</p>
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
          <h2 className="h6 fw-semibold text-dark mb-3">{editingId ? 'Edit Doctor' : 'Add Doctor'}</h2>
          <form onSubmit={handleSubmit} className="row g-3">
            <div className="col-12 col-md-4">
              <input
                required
                placeholder="Doctor Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-12 col-md-4">
              <input
                required
                placeholder="Specialization"
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-12 col-md-4">
              <input
                required
                placeholder="Qualification (e.g., MBBS, MD)"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-12 col-md-4">
              <input
                required
                type="number"
                min={0}
                placeholder="Years of experience"
                value={form.experience}
                onChange={(e) => setForm({ ...form, experience: e.target.value })}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-12 col-md-4">
              <input
                required
                placeholder="Phone number"
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                className="form-control form-control-sm font-mono-data"
              />
            </div>
            <div className="col-12 col-md-4">
              <input
                required
                type="email"
                placeholder="Email address"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-12 d-flex gap-2">
              <button type="submit" className="btn btn-phc btn-sm">
                {editingId ? 'Update Doctor' : 'Save Doctor'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(emptyDoctor);
                  }}
                  className="btn btn-outline-secondary btn-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <div className="card-phc overflow-hidden">
        {loading ? (
          <div className="p-5 text-center small text-secondary">Loading doctors...</div>
        ) : doctors.length === 0 ? (
          <div className="p-5 text-center small text-secondary">No doctors registered yet.</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Specialization</th>
                  <th className="py-2 px-3">Qualification</th>
                  <th className="py-2 px-3">Experience</th>
                  <th className="py-2 px-3">Contact</th>
                  {isAdmin && <th className="py-2 px-3 text-end">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc.id}>
                    <td className="px-3 fw-semibold text-dark">{doc.name}</td>
                    <td className="px-3 text-dark">{doc.specialization}</td>
                    <td className="px-3 text-secondary">{doc.qualification}</td>
                    <td className="px-3 tabular-nums text-dark">{doc.experience} yrs</td>
                    <td className="px-3 text-secondary" style={{ fontSize: '0.75rem' }}>
                      <div className="font-mono-data">{doc.phoneNumber}</div>
                      <div>{doc.email}</div>
                    </td>
                    {isAdmin && (
                      <td className="px-3 text-end">
                        <div className="d-inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(doc)}
                            className="btn btn-outline-secondary btn-sm"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(doc.id)}
                            className="btn btn-outline-danger btn-sm"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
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
