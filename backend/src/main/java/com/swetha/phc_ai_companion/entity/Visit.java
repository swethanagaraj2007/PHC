package com.swetha.phc_ai_companion.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "visits",
    indexes = {
        @Index(name = "idx_visits_date_status", columnList = "visitDate, status"),
        @Index(name = "idx_visits_patient", columnList = "patient_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
public class Visit {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Size(max = 500)
    @Column(length = 500)
    private String symptoms = "";

    @Size(max = 500)
    @Column(length = 500)
    private String diagnosis = "";

    @Size(max = 500)
    @Column(length = 500)
    private String medicines = "";

    @Size(max = 100)
    @Column(length = 100)
    private String doctorName = "";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private VisitStatus status = VisitStatus.VITALS_PENDING;

    private Integer tokenNumber;

    private LocalDateTime checkInTime = LocalDateTime.now();
    private LocalDateTime vitalsRecordedAt;
    private LocalDateTime consultationStartedAt;
    private LocalDateTime consultationCompletedAt;

    @Size(max = 2000)
    @Column(length = 2000)
    private String doctorNotes;

    @Size(max = 2000)
    @Column(length = 2000)
    private String followUpNotes;

    private LocalDate visitDate = LocalDate.now();
    private LocalDate followUpDate;

    @Column(columnDefinition = "TEXT")
    private String aiSummary;

    @JsonIgnore
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "appointment_id", unique = true)
    private Appointment appointment;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "patient_id", nullable = false)
    @NotNull
    private Patient patient;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "doctor_id", nullable = false)
    @NotNull
    private Doctor doctor;
}
