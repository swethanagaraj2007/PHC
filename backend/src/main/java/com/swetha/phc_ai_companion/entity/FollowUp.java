package com.swetha.phc_ai_companion.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(
    name = "follow_ups",
    indexes = {
        @Index(name = "idx_followups_status_date", columnList = "status, scheduledDate"),
        @Index(name = "idx_followups_patient", columnList = "patient_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
public class FollowUp {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // One origin visit can have at most one follow-up
    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "origin_visit_id", nullable = false, unique = true)
    @NotNull
    private Visit originVisit;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "patient_id", nullable = false)
    @NotNull
    private Patient patient;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "doctor_id", nullable = false)
    @NotNull
    private Doctor doctor;

    @Column(nullable = false)
    @NotNull
    private LocalDate scheduledDate;

    @Size(max = 500)
    @Column(length = 500)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private FollowUpStatus status = FollowUpStatus.SCHEDULED;

    // Explicit return-visit confirmation: at most one confirmed return visit per follow-up,
    // and each visit can confirm at most one follow-up.
    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "confirmed_return_visit_id", unique = true)
    private Visit confirmedReturnVisit;

    @Size(max = 100)
    private String confirmedBy;

    private LocalDateTime confirmedAt;

    @Size(max = 500)
    private String cancellationReason;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @OneToMany(mappedBy = "followUp", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("attemptTime DESC")
    private List<FollowUpOutreach> outreachAttempts = new ArrayList<>();
}
