package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.Prescription;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PrescriptionRepository extends JpaRepository<Prescription, Long> {
    List<Prescription> findByVisitPatientIdOrderByIdAsc(Long patientId);
    List<Prescription> findByVisitIdOrderByIdAsc(Long visitId);
}
