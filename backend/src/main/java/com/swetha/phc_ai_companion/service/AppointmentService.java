package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.entity.Appointment;
import com.swetha.phc_ai_companion.entity.AppointmentStatus;
import com.swetha.phc_ai_companion.entity.Doctor;
import com.swetha.phc_ai_companion.entity.Patient;
import com.swetha.phc_ai_companion.repository.AppointmentRepository;
import com.swetha.phc_ai_companion.repository.DoctorRepository;
import com.swetha.phc_ai_companion.repository.PatientRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class AppointmentService {
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;

    public AppointmentService(AppointmentRepository appointmentRepository,
                              PatientRepository patientRepository,
                              DoctorRepository doctorRepository) {
        this.appointmentRepository = appointmentRepository;
        this.patientRepository = patientRepository;
        this.doctorRepository = doctorRepository;
    }

    @Transactional
    public Appointment bookAppointment(Appointment appointment) {
        Patient patient = resolvePatient(appointment);
        Doctor doctor = resolveDoctor(appointment);
        appointment.setPatient(patient);
        appointment.setDoctor(doctor);
        appointment.setPatientName(patient.getName());
        appointment.setDoctorName(doctor.getName());
        if (appointment.getStatus() == null) {
            appointment.setStatus(AppointmentStatus.PENDING);
        }
        return appointmentRepository.save(appointment);
    }

    public List<Appointment> getAllAppointments() {
        return appointmentRepository.findAll();
    }

    public Appointment getAppointmentById(Long id) {
        return appointmentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found"));
    }

    @Transactional
    public Appointment updateAppointment(Long id, Appointment appointment) {
        Appointment existing = getAppointmentById(id);
        Patient patient = resolvePatient(appointment);
        Doctor doctor = resolveDoctor(appointment);
        existing.setPatient(patient);
        existing.setDoctor(doctor);
        existing.setPatientName(patient.getName());
        existing.setDoctorName(doctor.getName());
        existing.setAppointmentDate(appointment.getAppointmentDate());
        existing.setAppointmentTime(appointment.getAppointmentTime());
        existing.setReason(appointment.getReason());
        if (appointment.getStatus() != null) {
            existing.setStatus(appointment.getStatus());
        }
        return appointmentRepository.save(existing);
    }

    @Transactional
    public Appointment updateStatus(Long id, AppointmentStatus status) {
        Appointment existing = getAppointmentById(id);
        existing.setStatus(status);
        return appointmentRepository.save(existing);
    }

    @Transactional
    public void deleteAppointment(Long id) {
        if (!appointmentRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found");
        }
        appointmentRepository.deleteById(id);
    }

    private Patient resolvePatient(Appointment appointment) {
        if (appointment.getPatient() != null && appointment.getPatient().getId() != null) {
            return patientRepository.findById(appointment.getPatient().getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));
        }
        if (appointment.getPatientName() != null && !appointment.getPatientName().isBlank()) {
            return patientRepository.findFirstByNameOrderByIdAsc(appointment.getPatientName().trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Patient is required");
    }

    private Doctor resolveDoctor(Appointment appointment) {
        if (appointment.getDoctor() != null && appointment.getDoctor().getId() != null) {
            return doctorRepository.findById(appointment.getDoctor().getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found"));
        }
        if (appointment.getDoctorName() != null && !appointment.getDoctorName().isBlank()) {
            return doctorRepository.findFirstByNameOrderByIdAsc(appointment.getDoctorName().trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found"));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doctor is required");
    }
}
