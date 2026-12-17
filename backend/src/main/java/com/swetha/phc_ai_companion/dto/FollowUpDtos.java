package com.swetha.phc_ai_companion.dto;

import com.swetha.phc_ai_companion.entity.OutreachChannel;
import com.swetha.phc_ai_companion.entity.OutreachOutcome;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public final class FollowUpDtos {
    private FollowUpDtos() {}

    public record FollowUpItem(
            Long id,
            Long patientId,
            String patientName,
            String phoneNumber,
            Long originVisitId,
            String originVisitDate,
            Long doctorId,
            String doctorName,
            String scheduledDate,
            String reason,
            String status,
            String bucket, // OVERDUE, DUE_TODAY, UPCOMING, COMPLETED, CANCELLED
            long daysOverdue,
            Long confirmedReturnVisitId,
            String confirmedReturnVisitDate,
            String confirmedBy,
            String confirmedAt,
            String cancellationReason,
            List<OutreachItem> outreachAttempts,
            List<CandidateVisitItem> candidateReturnVisits
    ) {}

    public record OutreachItem(
            Long id,
            String attemptTime,
            String channel,
            String outcome,
            String notes,
            String recordedBy
    ) {}

    public record CandidateVisitItem(
            Long visitId,
            String visitDate,
            String status,
            Integer tokenNumber,
            String doctorName
    ) {}

    public record CreateFollowUpRequest(
            @NotNull(message = "Origin visit ID is required")
            Long originVisitId,

            @NotNull(message = "Scheduled date is required")
            LocalDate scheduledDate,

            @Size(max = 500)
            String reason
    ) {}

    public record RescheduleFollowUpRequest(
            @NotNull(message = "New scheduled date is required")
            LocalDate scheduledDate,

            @Size(max = 500)
            String reason
    ) {}

    public record CancelFollowUpRequest(
            @Size(max = 500)
            String cancellationReason
    ) {}

    public record OutreachRequest(
            @NotNull(message = "Outreach channel is required")
            OutreachChannel channel,

            @NotNull(message = "Outreach outcome is required")
            OutreachOutcome outcome,

            @Size(max = 500)
            String notes
    ) {}

    public record ConfirmReturnVisitRequest(
            @NotNull(message = "Return visit ID is required")
            Long returnVisitId
    ) {}
}
