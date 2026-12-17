package com.swetha.phc_ai_companion.dto;

import com.swetha.phc_ai_companion.entity.LabSource;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class InvestigationDtos {
    private InvestigationDtos() {}

    public record InvestigationItem(
            Long id,
            Long patientId,
            String patientName,
            Long visitId,
            String visitDate,
            String testName,
            String category,
            String labSource,
            String status,
            String requestNotes,
            String requestedBy,
            String requestedAt,
            String resultValue,
            String referenceRange,
            String interpretationFlag,
            String externalReportRef,
            String recordedBy,
            String recordedAt,
            String doctorReviewNotes,
            String reviewedBy,
            String reviewedAt
    ) {}

    public record CreateInvestigationRequest(
            @NotNull(message = "Visit ID is required")
            Long visitId,

            @NotBlank(message = "Test name is required")
            @Size(max = 150)
            String testName,

            @Size(max = 80)
            String category,

            @NotNull(message = "Lab source is required")
            LabSource labSource,

            @Size(max = 500)
            String requestNotes
    ) {}

    public record RecordResultRequest(
            @NotBlank(message = "Result value is required")
            @Size(max = 255)
            String resultValue,

            @Size(max = 120)
            String referenceRange,

            @Size(max = 30)
            String interpretationFlag,

            @Size(max = 255)
            String externalReportRef
    ) {}

    public record ReviewInvestigationRequest(
            @Size(max = 500)
            String doctorReviewNotes
    ) {}
}
