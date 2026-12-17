package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.Vitals;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VitalsRepository extends JpaRepository<Vitals, Long> {
    Optional<Vitals> findFirstByVisitPatientIdOrderByIdDesc(Long patientId);
    Optional<Vitals> findByVisitId(Long visitId);
    boolean existsByVisitId(Long visitId);
    List<Vitals> findByVisitPatientIdOrderByIdAsc(Long patientId);
    List<Vitals> findTop10ByOrderByRecordedAtDescIdDesc();
    long countByRecordedAtBetween(LocalDateTime start, LocalDateTime end);
}
