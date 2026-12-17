package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.entity.Patient;
import com.swetha.phc_ai_companion.repository.AppointmentRepository;
import com.swetha.phc_ai_companion.repository.PatientRepository;
import com.swetha.phc_ai_companion.repository.VisitRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PatientService {
    private static final Logger logger = LoggerFactory.getLogger(PatientService.class);

    private final PatientRepository patientRepository;
    private final VisitRepository visitRepository;
    private final AppointmentRepository appointmentRepository;

    public PatientService(PatientRepository patientRepository,
                          VisitRepository visitRepository,
                          AppointmentRepository appointmentRepository) {
        this.patientRepository = patientRepository;
        this.visitRepository = visitRepository;
        this.appointmentRepository = appointmentRepository;
    }

    @Transactional
    public Patient savePatient(Patient patient) {
        patientRepository.findByPhoneNumber(patient.getPhoneNumber().trim()).ifPresent(existing -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A patient with this phone number already exists");
        });
        patient.setPhoneNumber(patient.getPhoneNumber().trim());
        logger.info("Registering patient: {}", patient.getName());
        return patientRepository.save(patient);
    }

    public List<Patient> getAllPatients() {
        return patientRepository.findAll();
    }

    public Patient getPatientById(Long id) {
        return patientRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));
    }

    @Transactional
    public Patient updatePatient(Long id, Patient patient) {
        Patient existing = getPatientById(id);
        String trimmedPhone = patient.getPhoneNumber().trim();
        patientRepository.findByPhoneNumber(trimmedPhone).ifPresent(other -> {
            if (!other.getId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Another patient already uses this phone number");
            }
        });

        existing.setName(patient.getName());
        existing.setGender(patient.getGender());
        existing.setAge(patient.getAge());
        existing.setBloodGroup(patient.getBloodGroup());
        existing.setPhoneNumber(trimmedPhone);
        existing.setAddress(patient.getAddress());
        existing.setKnownAllergies(patient.getKnownAllergies());
        existing.setChronicDiseases(patient.getChronicDiseases());
        existing.setPrimaryDoctorName(patient.getPrimaryDoctorName());
        return patientRepository.save(existing);
    }

    @Transactional
    public void deletePatient(Long id) {
        Patient existing = getPatientById(id);
        if (visitRepository.countByPatientId(id) > 0 || appointmentRepository.countByPatientId(id) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete patient with existing visits or appointments. Preserve clinical records."
            );
        }
        patientRepository.delete(existing);
    }
}
