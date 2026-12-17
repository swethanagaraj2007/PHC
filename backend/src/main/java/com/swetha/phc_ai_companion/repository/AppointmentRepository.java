package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.Appointment;
import com.swetha.phc_ai_companion.entity.AppointmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {
    List<Appointment> findByAppointmentDateOrderByIdAsc(LocalDate appointmentDate);
    List<Appointment> findByPatientIdOrderByAppointmentDateDescIdDesc(Long patientId);
    long countByAppointmentDate(LocalDate appointmentDate);
    long countByStatus(AppointmentStatus status);
    long countByDoctorId(Long doctorId);
    long countByPatientId(Long patientId);
}
