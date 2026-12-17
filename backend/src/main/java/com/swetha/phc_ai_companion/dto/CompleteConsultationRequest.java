package com.swetha.phc_ai_companion.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CompleteConsultationRequest(
        @NotBlank(message = "Symptoms are required")
        @Size(max = 500)
        String symptoms,

        @NotBlank(message = "Diagnosis is required")
        @Size(max = 500)
        String diagnosis,

        @Size(max = 500)
        String medicines,

        @Size(max = 2000)
        String doctorNotes,

        LocalDate followUpDate,

        @Size(max = 2000)
        String followUpNotes
) {}
