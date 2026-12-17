package com.swetha.phc_ai_companion.entity;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "prescriptions",
    indexes = {
        @Index(name = "idx_prescriptions_visit", columnList = "visit_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
public class Prescription {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Medicine name is required")
    @Size(max = 255)
    @Column(nullable = false, length = 255)
    private String medicineName;

    @NotBlank(message = "Dosage is required")
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String dosage;

    @NotBlank(message = "Duration is required")
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String duration;

    @Size(max = 500)
    @Column(length = 500)
    private String instructions;

    // Many prescriptions can belong to a single consultation visit
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "visit_id", nullable = false)
    @NotNull
    private Visit visit;
}
