package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.Investigation;
import com.swetha.phc_ai_companion.entity.InvestigationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InvestigationRepository extends JpaRepository<Investigation, Long> {
    List<Investigation> findByPatientIdOrderByRequestedAtDescIdDesc(Long patientId);
    List<Investigation> findByVisitIdOrderByRequestedAtDescIdDesc(Long visitId);
    List<Investigation> findByStatusOrderByRequestedAtAsc(InvestigationStatus status);
    List<Investigation> findAllByOrderByRequestedAtDescIdDesc();
}
