package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.Doctor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {
    Optional<Doctor> findFirstByNameOrderByIdAsc(String name);
    Optional<Doctor> findByEmailIgnoreCase(String email);
    List<Doctor> findByNameContainingIgnoreCaseOrSpecializationContainingIgnoreCase(String name, String specialization);
}
