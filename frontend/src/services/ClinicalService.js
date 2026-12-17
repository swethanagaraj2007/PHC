import { apiRequest } from './api.js';

const ClinicalService = {
  // Dashboard
  getDashboardOverview: () => apiRequest('GET', '/dashboard/overview'),

  // Patients
  getAllPatients: () => apiRequest('GET', '/patients'),
  searchPatients: (query) =>
    apiRequest('GET', `/patients/search?query=${encodeURIComponent(query)}`),
  getPatientProfile: (id) => apiRequest('GET', `/patients/${id}/profile`),
  createPatient: (payload) => apiRequest('POST', '/patients', payload),
  updatePatient: (id, payload) => apiRequest('PUT', `/patients/${id}`, payload),
  deletePatient: (id) => apiRequest('DELETE', `/patients/${id}`),

  // Doctors & Staff Accounts
  getDoctors: () => apiRequest('GET', '/doctors'),
  createDoctor: (payload) => apiRequest('POST', '/doctors', payload),
  updateDoctor: (id, payload) => apiRequest('PUT', `/doctors/${id}`, payload),
  deleteDoctor: (id) => apiRequest('DELETE', `/doctors/${id}`),

  getAccounts: () => apiRequest('GET', '/accounts'),
  createAccount: (payload) => apiRequest('POST', '/accounts', payload),
  deleteAccount: (id) => apiRequest('DELETE', `/accounts/${id}`),

  // Appointments
  getAppointments: () => apiRequest('GET', '/appointments'),
  createAppointment: (payload) => apiRequest('POST', '/appointments', payload),
  updateAppointmentStatus: (id, status) =>
    apiRequest('PUT', `/appointments/${id}/status?status=${encodeURIComponent(status)}`),
  deleteAppointment: (id) => apiRequest('DELETE', `/appointments/${id}`),

  // Visits & Daily Queues
  checkInPatient: (patientId, doctorId, appointmentId) =>
    apiRequest('POST', '/visits/checkin', { patientId, doctorId, appointmentId }),
  getTodaysQueue: () => apiRequest('GET', '/visits/queue/today'),
  getVitalsPendingQueue: () => apiRequest('GET', '/visits/queue/vitals-pending'),
  getReadyForDoctorQueue: () => apiRequest('GET', '/visits/queue/ready-for-doctor'),
  getInConsultationQueue: () => apiRequest('GET', '/visits/queue/in-consultation'),
  startConsultation: (visitId) => apiRequest('PUT', `/visits/${visitId}/start-consultation`),
  completeConsultation: (visitId, payload) => apiRequest('PUT', `/visits/${visitId}/complete`, payload),
  createVisit: (payload) => apiRequest('POST', '/visits', payload),

  // Vitals
  createVitals: (payload) => apiRequest('POST', '/vitals', payload),
  updateVitals: (id, payload) => apiRequest('PUT', `/vitals/${id}`, payload),

  // Prescriptions
  createPrescription: (payload) => apiRequest('POST', '/prescriptions', payload),
  deletePrescription: (id) => apiRequest('DELETE', `/prescriptions/${id}`),

  // Follow-ups & Outreach
  getFollowUps: (bucket = 'ALL') =>
    apiRequest('GET', `/follow-ups?bucket=${encodeURIComponent(bucket)}`),
  getPatientFollowUps: (patientId) => apiRequest('GET', `/follow-ups/patient/${patientId}`),
  createFollowUp: (payload) => apiRequest('POST', '/follow-ups', payload),
  rescheduleFollowUp: (id, payload) => apiRequest('PUT', `/follow-ups/${id}/reschedule`, payload),
  cancelFollowUp: (id, cancellationReason) =>
    apiRequest('PUT', `/follow-ups/${id}/cancel`, { cancellationReason }),
  completeFollowUp: (id) => apiRequest('PUT', `/follow-ups/${id}/complete`),
  recordOutreach: (followUpId, payload) =>
    apiRequest('POST', `/follow-ups/${followUpId}/outreach`, payload),
  confirmReturnVisit: (followUpId, returnVisitId) =>
    apiRequest('POST', `/follow-ups/${followUpId}/confirm-return`, { returnVisitId }),

  // Investigations / Lab Records
  getInvestigations: (status) =>
    apiRequest(
      'GET',
      status && status !== 'ALL' ? `/investigations?status=${encodeURIComponent(status)}` : '/investigations'
    ),
  requestInvestigation: (payload) => apiRequest('POST', '/investigations', payload),
  recordInvestigationResult: (id, payload) =>
    apiRequest('PUT', `/investigations/${id}/result`, payload),
  reviewInvestigation: (id, doctorReviewNotes) =>
    apiRequest('PUT', `/investigations/${id}/review`, { doctorReviewNotes }),

  // Clinical Summary & Exports
  generateVisitSummary: (visitId) => apiRequest('POST', `/visits/${visitId}/ai-summary`),
  generatePatientSummary: (patientId, visitId) => {
    const suffix = visitId ? `?visitId=${encodeURIComponent(String(visitId))}` : '';
    return apiRequest('POST', `/ai/patient-summary/${patientId}${suffix}`);
  },
  downloadPatientHistoryPdf: (patientId) =>
    apiRequest('GET', `/exports/patients/${patientId}/history.pdf`, undefined, { isBlob: true }),
  downloadPrescriptionPdf: (visitId) =>
    apiRequest('GET', `/exports/visits/${visitId}/prescription.pdf`, undefined, { isBlob: true }),
};

export default ClinicalService;
