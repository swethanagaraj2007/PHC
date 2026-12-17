package com.swetha.phc_ai_companion.entity;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "vitals")
@Getter
@Setter
@NoArgsConstructor
public class Vitals {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Blood pressure is required")
    @Size(min = 3, max = 20)
    @Pattern(regexp = "^\\d{2,3}/\\d{2,3}$", message = "Blood pressure must be in format systolic/diastolic (e.g., 120/80)")
    @Column(nullable = false, length = 20)
    private String bloodPressure;

    @Positive(message = "Temperature must be positive")
    private double temperature;

    @Positive(message = "Heart rate must be positive")
    private int heartRate;

    @Positive(message = "Pulse rate must be positive")
    private int pulseRate;

    @Positive(message = "Respiratory rate must be positive")
    private int respiratoryRate;

    @Positive(message = "Height must be positive")
    private double heightCm;

    @Positive(message = "Weight must be positive")
    private double weight;

    @Positive(message = "Oxygen saturation must be positive")
    private int oxygenSaturation;

    @Column(columnDefinition = "TEXT")
    private String nurseNotes;

    @Column(nullable = false)
    private LocalDateTime recordedAt = LocalDateTime.now();

    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @OneToOne
    @JoinColumn(name = "visit_id", nullable = false, unique = true)
    @NotNull
    private Visit visit;
}
