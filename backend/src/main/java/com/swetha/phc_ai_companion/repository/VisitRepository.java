package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.Visit;
import com.swetha.phc_ai_companion.entity.VisitStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface VisitRepository extends JpaRepository<Visit, Long> {
    List<Visit> findByPatientIdOrderByIdAsc(Long patientId);
    List<Visit> findByPatientIdOrderByVisitDateAscIdAsc(Long patientId);
    List<Visit> findTop10ByOrderByVisitDateDescIdDesc();
    long countByVisitDate(LocalDate visitDate);
    List<Visit> findByVisitDateOrderByTokenNumberAsc(LocalDate visitDate);
    List<Visit> findByVisitDateAndStatusOrderByTokenNumberAsc(LocalDate visitDate, VisitStatus status);
    long countByVisitDateAndStatus(LocalDate visitDate, VisitStatus status);
    long countByPatientIdAndVisitDate(Long patientId, LocalDate visitDate);
    boolean existsByPatientIdAndVisitDateAndStatusNot(Long patientId, LocalDate visitDate, VisitStatus status);
    long countByDoctorId(Long doctorId);
    long countByPatientId(Long patientId);
}
