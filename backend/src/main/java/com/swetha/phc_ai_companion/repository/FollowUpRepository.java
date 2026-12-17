package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.FollowUp;
import com.swetha.phc_ai_companion.entity.FollowUpStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface FollowUpRepository extends JpaRepository<FollowUp, Long> {
    Optional<FollowUp> findByOriginVisitId(Long originVisitId);
    boolean existsByOriginVisitId(Long originVisitId);
    boolean existsByConfirmedReturnVisitId(Long returnVisitId);
    List<FollowUp> findByPatientIdOrderByScheduledDateDescIdDesc(Long patientId);
    List<FollowUp> findAllByOrderByScheduledDateAscIdAsc();
    List<FollowUp> findByStatusOrderByScheduledDateAscIdAsc(FollowUpStatus status);
    long countByStatusAndScheduledDateLessThanEqual(FollowUpStatus status, LocalDate date);
    long countByStatus(FollowUpStatus status);
}
