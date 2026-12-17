package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.Patient;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PatientRepository extends JpaRepository<Patient, Long> {
    Optional<Patient> findFirstByNameOrderByIdAsc(String name);
    Optional<Patient> findByPhoneNumber(String phoneNumber);
    List<Patient> findByNameContainingIgnoreCaseOrPhoneNumberContainingIgnoreCaseOrBloodGroupContainingIgnoreCase(
            String name, String phoneNumber, String bloodGroup);
}
