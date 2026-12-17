import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, UserCheck } from 'lucide-react';
import ClinicalService from '../services/ClinicalService.js';
import AuthService from '../services/AuthService.js';

const emptyPatient = {
  name: '',
  gender: 'Female',
  age: '',
  bloodGroup: 'O+',
  phoneNumber: '',
  address: '',
  knownAllergies: '',
  chronicDiseases: '',
  primaryDoctorName: '',
};

export default function Patients() {
  const navigate = useNavigate();
  const role = AuthService.getRole();
  const isAdmin = role === 'ADMIN';

  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [checkInDoctorId, setCheckInDoctorId] = useState('');
  const [checkingInId, setCheckingInId] = useState(null);
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyPatient);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadPatients = useCallback(async (search = '') => {
    setLoading(true);
    setError('');
    try {
      const list = search.trim()
        ? await ClinicalService.searchPatients(search.trim())
        : await ClinicalService.getAllPatients();
      setPatients(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
    if (isAdmin) {
      ClinicalService.getDoctors()
        .then((list) => {
          setDoctors(list);
          if (list.length > 0) {
            setCheckInDoctorId(String(list[0].id));
          }
        })
        .catch(() => {});
    }
  }, [isAdmin, loadPatients]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadPatients(query);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        name: form.name.trim(),
        gender: form.gender,
        age: Number(form.age),
        bloodGroup: form.bloodGroup.trim(),
        phoneNumber: form.phoneNumber.trim(),
        address: form.address.trim(),
        knownAllergies: form.knownAllergies.trim() || 'None',
        chronicDiseases: form.chronicDiseases.trim() || 'None',
        primaryDoctorName: form.primaryDoctorName.trim(),
      };
      if (editingId) {
        await ClinicalService.updatePatient(editingId, payload);
        setMessage('Patient record updated.');
      } else {
        await ClinicalService.createPatient(payload);
        setMessage('New patient registered.');
      }
      setForm(emptyPatient);
      setEditingId(null);
      setShowForm(false);
      await loadPatients(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save patient');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (patient) => {
    setEditingId(patient.id);
    setForm({
      name: patient.name || '',
      gender: patient.gender || 'Female',
      age: String(patient.age || ''),
      bloodGroup: patient.bloodGroup || 'O+',
      phoneNumber: patient.phoneNumber || '',
      address: patient.address || '',
      knownAllergies: patient.knownAllergies || '',
      chronicDiseases: patient.chronicDiseases || '',
      primaryDoctorName: patient.primaryDoctorName || '',
    });
    setShowForm(true);
    setError('');
    setMessage('');
  };

  const handleDelete = async (id) => {
    setError('');
    setMessage('');
    try {
      await ClinicalService.deletePatient(id);
      setMessage('Patient record deleted.');
      await loadPatients(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete patient');
    }
  };

  const handleCheckIn = async (patientId) => {
    if (!checkInDoctorId) {
      setError('Select a doctor before checking in the patient.');
      return;
    }
    setCheckingInId(patientId);
    setError('');
    setMessage('');
    try {
      const visit = await ClinicalService.checkInPatient(patientId, Number(checkInDoctorId));
      setMessage(`Checked in successfully as Token #${visit.tokenNumber}. Added to Nurse Vitals Queue.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setCheckingInId(null);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-1">Patients</h1>
          <p className="small text-secondary mb-0">
            Search longitudinal patient records, manage allergies/chronic history, and check in visits.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(emptyPatient);
              setShowForm((prev) => !prev);
            }}
            className="btn btn-phc btn-sm d-inline-flex align-items-center gap-1"
          >
            <Plus size={16} />
            <span>{showForm && !editingId ? 'Close Form' : 'Register Patient'}</span>
          </button>
        )}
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

      {/* Search & Check-in Doctor Selector */}
      <div className="card-phc p-3">
        <div className="row g-3 align-items-end">
          <div className="col-12 col-lg">
            <form onSubmit={handleSearch} className="d-flex flex-wrap flex-sm-nowrap gap-2">
              <div className="input-group input-group-sm flex-grow-1">
                <span className="input-group-text bg-white">
                  <Search size={14} className="text-secondary" />
                </span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by patient name, phone number, blood group, or ID..."
                  className="form-control"
                />
              </div>
              <button type="submit" className="btn btn-dark btn-sm fw-semibold text-nowrap">
                Search
              </button>
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    loadPatients('');
                  }}
                  className="btn btn-outline-secondary btn-sm text-nowrap"
                >
                  Reset
                </button>
              )}
            </form>
          </div>

          {isAdmin && doctors.length > 0 && (
            <div className="col-12 col-lg-4">
              <label className="form-label small fw-medium text-secondary mb-1">Check-in Doctor</label>
              <select
                value={checkInDoctorId}
                onChange={(e) => setCheckInDoctorId(e.target.value)}
                className="form-select form-select-sm"
              >
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} ({doc.specialization})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Registration / Edit Form */}
      {isAdmin && showForm && (
        <div className="card-phc p-4">
          <h2 className="h6 fw-semibold text-dark mb-3">
            {editingId ? 'Edit Patient Record' : 'Register New Patient'}
          </h2>
          <form onSubmit={handleSubmit} className="row g-3">
            <div className="col-12 col-md-4">
              <label className="form-label small fw-medium mb-1">Full Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="form-control form-control-sm"
                placeholder="e.g., Anita Sharma"
              />
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label small fw-medium mb-1">Gender *</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="form-select form-select-sm"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label small fw-medium mb-1">Age *</label>
              <input
                required
                type="number"
                min={1}
                max={130}
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label small fw-medium mb-1">Blood Group *</label>
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="form-select form-select-sm"
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label small fw-medium mb-1">Phone Number (10-15 digits) *</label>
              <input
                required
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                className="form-control form-control-sm font-mono-data"
                placeholder="+919812345678"
              />
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label small fw-medium mb-1">Primary Doctor</label>
              <input
                value={form.primaryDoctorName}
                onChange={(e) => setForm({ ...form, primaryDoctorName: e.target.value })}
                className="form-control form-control-sm"
                placeholder="Optional"
              />
            </div>
            <div className="col-12">
              <label className="form-label small fw-medium mb-1">Address *</label>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="form-control form-control-sm"
                placeholder="Ward / Village / Street"
              />
            </div>
            <div className="col-12 col-md-5">
              <label className="form-label small fw-medium mb-1">Known Allergies</label>
              <input
                value={form.knownAllergies}
                onChange={(e) => setForm({ ...form, knownAllergies: e.target.value })}
                className="form-control form-control-sm"
                placeholder="e.g., Penicillin, Sulfa drugs, or None"
              />
            </div>
            <div className="col-12 col-md-7">
              <label className="form-label small fw-medium mb-1">Chronic Conditions</label>
              <input
                value={form.chronicDiseases}
                onChange={(e) => setForm({ ...form, chronicDiseases: e.target.value })}
                className="form-control form-control-sm"
                placeholder="e.g., Hypertension, Type 2 Diabetes, Asthma, or None"
              />
            </div>
            <div className="col-12 d-flex gap-2 pt-2">
              <button type="submit" disabled={saving} className="btn btn-phc btn-sm">
                {saving ? 'Saving...' : editingId ? 'Update Patient' : 'Save Patient'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setForm(emptyPatient);
                }}
                className="btn btn-outline-secondary btn-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Patient Directory Table */}
      <div className="card-phc overflow-hidden">
        {loading ? (
          <div className="p-5 text-center small text-secondary">Loading patients...</div>
        ) : patients.length === 0 ? (
          <div className="p-5 text-center small text-secondary">No patients match your search.</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th className="py-2 px-3">Code</th>
                  <th className="py-2 px-3">Patient</th>
                  <th className="py-2 px-3">Phone</th>
                  <th className="py-2 px-3">Allergies / Chronic</th>
                  <th className="py-2 px-3">Attention</th>
                  <th className="py-2 px-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient) => (
                  <tr key={patient.id}>
                    <td className="px-3 font-mono-data text-secondary" style={{ fontSize: '0.75rem' }}>
                      PHC-{patient.id}
                    </td>
                    <td className="px-3">
                      <div className="fw-semibold text-dark">{patient.name}</div>
                      <div className="text-secondary tabular-nums" style={{ fontSize: '0.75rem' }}>
                        {patient.age} yrs · {patient.gender} · {patient.bloodGroup}
                      </div>
                    </td>
                    <td className="px-3 font-mono-data text-dark" style={{ fontSize: '0.75rem' }}>
                      {patient.phoneNumber}
                    </td>
                    <td className="px-3" style={{ fontSize: '0.75rem', maxWidth: '240px' }}>
                      {patient.knownAllergies && patient.knownAllergies !== 'None' ? (
                        <div className="text-danger fw-medium">Allergy: {patient.knownAllergies}</div>
                      ) : (
                        <div className="text-secondary">No allergies</div>
                      )}
                      {patient.chronicDiseases && patient.chronicDiseases !== 'None' && (
                        <div className="text-secondary">Chronic: {patient.chronicDiseases}</div>
                      )}
                    </td>
                    <td className="px-3" style={{ fontSize: '0.75rem' }}>
                      <AttentionText status={patient.riskStatus || 'Stable'} />
                    </td>
                    <td className="px-3 text-end">
                      <div className="d-inline-flex align-items-center gap-2 justify-content-end">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${patient.id}`)}
                          className="btn btn-phc-outline btn-sm text-nowrap"
                        >
                          Open Profile
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              disabled={checkingInId === patient.id}
                              onClick={() => handleCheckIn(patient.id)}
                              className="btn btn-phc btn-sm d-inline-flex align-items-center gap-1 text-nowrap"
                            >
                              <UserCheck size={14} />
                              <span>{checkingInId === patient.id ? 'Checking in...' : 'Check In'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(patient)}
                              className="btn btn-outline-secondary btn-sm text-nowrap"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(patient.id)}
                              className="btn btn-outline-danger btn-sm text-nowrap"
                            >
                              Delete
                            </button>
                          </>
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
    </div>
  );
}

function AttentionText({ status }) {
  if (status.includes('Needs Review')) {
    return <span className="text-danger fw-semibold">Needs Review</span>;
  }
  if (status.includes('Monitor')) {
    return <span className="text-warning-emphasis fw-semibold">Monitor</span>;
  }
  return <span className="text-success fw-medium">Stable</span>;
}
