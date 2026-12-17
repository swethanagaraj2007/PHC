package com.swetha.phc_ai_companion.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Entity
@Table(
    name = "patients",
    indexes = {
        @Index(name = "idx_patients_name", columnList = "name"),
        @Index(name = "idx_patients_phone", columnList = "phoneNumber")
    }
)
@Getter
@Setter
@NoArgsConstructor
public class Patient {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Patient name is required")
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String name;

    @NotBlank(message = "Gender is required")
    @Size(max = 20)
    @Column(nullable = false, length = 20)
    private String gender;

    @Positive(message = "Age must be positive")
    @Max(value = 130, message = "Age must be 130 or below")
    private int age;

    @NotBlank(message = "Blood group is required")
    @Size(max = 10)
    @Column(nullable = false, length = 10)
    private String bloodGroup;

    @Column(unique = true, nullable = false, length = 15)
    @NotBlank(message = "Phone number is required")
    @Size(max = 15)
    @Pattern(regexp = "^[+]?[0-9]{10,15}$", message = "Phone number must be 10 to 15 digits (optional leading +)")
    private String phoneNumber;

    @NotBlank(message = "Address is required")
    @Size(max = 255)
    @Column(nullable = false, length = 255)
    private String address;

    @Size(max = 255)
    private String knownAllergies;

    @Size(max = 255)
    private String chronicDiseases;

    @Size(max = 100)
    private String primaryDoctorName;

    @Size(max = 20)
    @Column(nullable = false, length = 20)
    private String riskStatus = "Stable";

    @JsonIgnore
    @OneToMany(mappedBy = "patient")
    private List<Visit> visits;

    @JsonIgnore
    @OneToMany(mappedBy = "patient")
    private List<Appointment> appointments;
}
