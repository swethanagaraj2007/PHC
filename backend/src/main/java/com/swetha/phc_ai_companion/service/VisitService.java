package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.dto.CompleteConsultationRequest;
import com.swetha.phc_ai_companion.dto.FollowUpDtos;
import com.swetha.phc_ai_companion.entity.*;
import com.swetha.phc_ai_companion.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class VisitService {
    private static final Logger logger = LoggerFactory.getLogger(VisitService.class);

    private final VisitRepository visitRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final AppointmentRepository appointmentRepository;
    private final FollowUpRepository followUpRepository;
    private final FollowUpService followUpService;

    public VisitService(VisitRepository visitRepository,
                        PatientRepository patientRepository,
                        DoctorRepository doctorRepository,
                        AppointmentRepository appointmentRepository,
                        FollowUpRepository followUpRepository,
                        FollowUpService followUpService) {
        this.visitRepository = visitRepository;
        this.patientRepository = patientRepository;
        this.doctorRepository = doctorRepository;
        this.appointmentRepository = appointmentRepository;
        this.followUpRepository = followUpRepository;
        this.followUpService = followUpService;
    }

    @Transactional
    public Visit saveVisit(Visit visit) {
        Patient patient = resolvePatient(visit);
        Doctor doctor = resolveDoctor(visit);
        visit.setPatient(patient);
        visit.setDoctor(doctor);
        visit.setAppointment(resolveAppointment(visit));
        if (visit.getVisitDate() == null) {
            visit.setVisitDate(LocalDate.now());
        }
        if (visit.getDoctorName() == null || visit.getDoctorName().isBlank()) {
            visit.setDoctorName(doctor.getName());
        }
        Visit saved = visitRepository.save(visit);
        if (saved.getStatus() == VisitStatus.COMPLETED && saved.getFollowUpDate() != null
                && !followUpRepository.existsByOriginVisitId(saved.getId())) {
            followUpService.createFollowUp(new FollowUpDtos.CreateFollowUpRequest(
                    saved.getId(), saved.getFollowUpDate(), saved.getFollowUpNotes()
            ));
        }
        return saved;
    }

    public List<Visit> getAllVisits() {
        return visitRepository.findAll();
    }

    public List<Visit> getVisitsByPatient(Long patientId) {
        return visitRepository.findByPatientIdOrderByIdAsc(patientId);
    }

    public Visit getVisitById(Long id) {
        return visitRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit not found"));
    }

    @Transactional
    public Visit updateVisit(Long id, Visit visit) {
        Visit existing = getVisitById(id);
        existing.setSymptoms(visit.getSymptoms());
        existing.setDiagnosis(visit.getDiagnosis());
        existing.setMedicines(visit.getMedicines());
        existing.setDoctorNotes(visit.getDoctorNotes());
        existing.setFollowUpDate(visit.getFollowUpDate());
        existing.setFollowUpNotes(visit.getFollowUpNotes());
        existing.setPatient(resolvePatient(visit));
        Doctor doctor = resolveDoctor(visit);
        existing.setDoctor(doctor);
        existing.setDoctorName(doctor.getName());
        return visitRepository.save(existing);
    }

    @Transactional
    public void deleteVisit(Long id) {
        if (!visitRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit not found");
        }
        visitRepository.deleteById(id);
    }

    @Transactional
    public Visit checkInPatient(Long patientId, Long doctorId, Long appointmentId) {
        if (patientId == null || doctorId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient and doctor are required to check in");
        }
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found"));

        LocalDate today = LocalDate.now();
        if (visitRepository.existsByPatientIdAndVisitDateAndStatusNot(patientId, today, VisitStatus.COMPLETED)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Patient already has an active check-in in today's queue"
            );
        }

        int nextToken = visitRepository.findByVisitDateOrderByTokenNumberAsc(today).stream()
                .map(Visit::getTokenNumber)
                .filter(t -> t != null && t > 0)
                .max(Integer::compareTo)
                .orElse(0) + 1;

        Visit visit = new Visit();
        visit.setPatient(patient);
        visit.setDoctor(doctor);
        visit.setDoctorName(doctor.getName());
        visit.setVisitDate(today);
        visit.setCheckInTime(LocalDateTime.now());
        visit.setStatus(VisitStatus.VITALS_PENDING);
        visit.setTokenNumber(nextToken);
        visit.setSymptoms("");
        visit.setDiagnosis("");
        visit.setMedicines("");

        if (appointmentId != null) {
            Appointment appointment = appointmentRepository.findById(appointmentId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
            appointment.setStatus(AppointmentStatus.APPROVED);
            visit.setAppointment(appointment);
        }

        logger.info("Checked in patient {} for doctor {} with token #{}", patient.getName(), doctor.getName(), nextToken);
        return visitRepository.save(visit);
    }

    public List<Visit> getTodaysQueue() {
        return visitRepository.findByVisitDateOrderByTokenNumberAsc(LocalDate.now());
    }

    public List<Visit> getVitalsPendingQueue() {
        return visitRepository.findByVisitDateAndStatusOrderByTokenNumberAsc(LocalDate.now(), VisitStatus.VITALS_PENDING);
    }

    public List<Visit> getReadyForDoctorQueue() {
        return visitRepository.findByVisitDateAndStatusOrderByTokenNumberAsc(LocalDate.now(), VisitStatus.READY_FOR_DOCTOR);
    }

    public List<Visit> getInConsultationQueue() {
        return visitRepository.findByVisitDateAndStatusOrderByTokenNumberAsc(LocalDate.now(), VisitStatus.IN_CONSULTATION);
    }

    @Transactional
    public Visit startConsultation(Long visitId) {
        Visit visit = getVisitById(visitId);
        if (visit.getStatus() == VisitStatus.IN_CONSULTATION) {
            return visit;
        }
        if (visit.getStatus() != VisitStatus.READY_FOR_DOCTOR) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Consultation can only start after vitals are recorded. Current status: " + visit.getStatus()
            );
        }
        visit.setStatus(VisitStatus.IN_CONSULTATION);
        visit.setConsultationStartedAt(LocalDateTime.now());
        return visitRepository.save(visit);
    }

    @Transactional
    public Visit completeConsultation(Long visitId, CompleteConsultationRequest clinicalData) {
        Visit visit = getVisitById(visitId);
        if (visit.getStatus() != VisitStatus.IN_CONSULTATION) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A consultation must be started before it can be completed. Current status: " + visit.getStatus()
            );
        }

        visit.setSymptoms(clinicalData.symptoms().trim());
        visit.setDiagnosis(clinicalData.diagnosis().trim());
        visit.setMedicines(clinicalData.medicines() == null ? "" : clinicalData.medicines().trim());
        visit.setDoctorNotes(clinicalData.doctorNotes());
        visit.setFollowUpDate(clinicalData.followUpDate());
        visit.setFollowUpNotes(clinicalData.followUpNotes());
        visit.setStatus(VisitStatus.COMPLETED);
        visit.setConsultationCompletedAt(LocalDateTime.now());

        Visit saved = visitRepository.save(visit);

        if (clinicalData.followUpDate() != null && !followUpRepository.existsByOriginVisitId(saved.getId())) {
            followUpService.createFollowUp(new FollowUpDtos.CreateFollowUpRequest(
                    saved.getId(),
                    clinicalData.followUpDate(),
                    clinicalData.followUpNotes()
            ));
        }

        logger.info("Completed consultation for visit {}", visitId);
        return saved;
    }

    private Patient resolvePatient(Visit visit) {
        if (visit.getPatient() != null && visit.getPatient().getId() != null) {
            return patientRepository.findById(visit.getPatient().getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient is required");
    }

    private Doctor resolveDoctor(Visit visit) {
        if (visit.getDoctor() != null && visit.getDoctor().getId() != null) {
            return doctorRepository.findById(visit.getDoctor().getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found"));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doctor is required");
    }

    private Appointment resolveAppointment(Visit visit) {
        if (visit.getAppointment() != null && visit.getAppointment().getId() != null) {
            return appointmentRepository.findById(visit.getAppointment().getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
        }
        return null;
    }
}
