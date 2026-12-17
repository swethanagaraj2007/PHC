package com.swetha.phc_ai_companion.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "investigations",
    indexes = {
        @Index(name = "idx_investigations_patient", columnList = "patient_id"),
        @Index(name = "idx_investigations_visit", columnList = "visit_id"),
        @Index(name = "idx_investigations_status", columnList = "status")
    }
)
@Getter
@Setter
@NoArgsConstructor
public class Investigation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "patient_id", nullable = false)
    @NotNull
    private Patient patient;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "visit_id", nullable = false)
    @NotNull
    private Visit visit;

    @NotBlank(message = "Test name is required")
    @Size(max = 150)
    @Column(nullable = false, length = 150)
    private String testName;

    @Size(max = 80)
    @Column(length = 80)
    private String category = "General";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private LabSource labSource = LabSource.PHC_LAB;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 25)
    private InvestigationStatus status = InvestigationStatus.REQUESTED;

    @Size(max = 500)
    @Column(length = 500)
    private String requestNotes;

    @Size(max = 100)
    @Column(length = 100)
    private String requestedBy;

    @Column(nullable = false)
    private LocalDateTime requestedAt = LocalDateTime.now();

    @Size(max = 255)
    @Column(length = 255)
    private String resultValue;

    @Size(max = 120)
    @Column(length = 120)
    private String referenceRange;

    @Size(max = 30)
    @Column(length = 30)
    private String interpretationFlag = "NORMAL";

    @Size(max = 255)
    @Column(length = 255)
    private String externalReportRef;

    @Size(max = 100)
    @Column(length = 100)
    private String recordedBy;

    private LocalDateTime recordedAt;

    @Size(max = 500)
    @Column(length = 500)
    private String doctorReviewNotes;

    @Size(max = 100)
    @Column(length = 100)
    private String reviewedBy;

    private LocalDateTime reviewedAt;
}
