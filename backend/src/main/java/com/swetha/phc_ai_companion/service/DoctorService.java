package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.entity.Doctor;
import com.swetha.phc_ai_companion.repository.AppointmentRepository;
import com.swetha.phc_ai_companion.repository.DoctorRepository;
import com.swetha.phc_ai_companion.repository.VisitRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class DoctorService {
    private final DoctorRepository doctorRepository;
    private final VisitRepository visitRepository;
    private final AppointmentRepository appointmentRepository;

    public DoctorService(DoctorRepository doctorRepository,
                         VisitRepository visitRepository,
                         AppointmentRepository appointmentRepository) {
        this.doctorRepository = doctorRepository;
        this.visitRepository = visitRepository;
        this.appointmentRepository = appointmentRepository;
    }

    @Transactional
    public Doctor saveDoctor(Doctor doctor) {
        doctorRepository.findByEmailIgnoreCase(doctor.getEmail().trim()).ifPresent(existing -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A doctor with this email already exists");
        });
        doctor.setEmail(doctor.getEmail().trim());
        return doctorRepository.save(doctor);
    }

    public List<Doctor> getAllDoctors() {
        return doctorRepository.findAll();
    }

    public Doctor getDoctorById(Long id) {
        return doctorRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found"));
    }

    @Transactional
    public Doctor updateDoctor(Long id, Doctor doctor) {
        Doctor existing = getDoctorById(id);
        String trimmedEmail = doctor.getEmail().trim();
        doctorRepository.findByEmailIgnoreCase(trimmedEmail).ifPresent(other -> {
            if (!other.getId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Another doctor already uses this email");
            }
        });
        existing.setName(doctor.getName());
        existing.setSpecialization(doctor.getSpecialization());
        existing.setQualification(doctor.getQualification());
        existing.setExperience(doctor.getExperience());
        existing.setPhoneNumber(doctor.getPhoneNumber());
        existing.setEmail(trimmedEmail);
        return doctorRepository.save(existing);
    }

    @Transactional
    public void deleteDoctor(Long id) {
        Doctor existing = getDoctorById(id);
        if (visitRepository.countByDoctorId(id) > 0 || appointmentRepository.countByDoctorId(id) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete doctor referenced by existing visits or appointments."
            );
        }
        doctorRepository.delete(existing);
    }
}
