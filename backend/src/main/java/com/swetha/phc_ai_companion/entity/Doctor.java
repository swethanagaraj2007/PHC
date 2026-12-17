package com.swetha.phc_ai_companion.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Entity
@Table(name = "doctors")
@Getter
@Setter
@NoArgsConstructor
public class Doctor {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Doctor name is required")
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String name;

    @NotBlank(message = "Specialization is required")
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String specialization;

    @NotBlank(message = "Qualification is required")
    @Size(max = 255)
    @Column(nullable = false, length = 255)
    private String qualification;

    @PositiveOrZero(message = "Experience cannot be negative")
    private int experience;

    @NotBlank(message = "Phone number is required")
    @Size(max = 15)
    @Pattern(regexp = "^[+]?[0-9]{10,15}$", message = "Phone number must be 10 to 15 digits")
    @Column(nullable = false, length = 15)
    private String phoneNumber;

    @Column(unique = true, nullable = false, length = 120)
    @NotBlank(message = "Email is required")
    @Email(message = "Valid email is required")
    private String email;

    // Never cascade delete patient clinical visits when removing a doctor
    @JsonIgnore
    @OneToMany(mappedBy = "doctor")
    private List<Visit> visits;
}
