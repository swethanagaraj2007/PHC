package com.swetha.phc_ai_companion.dto;

import java.util.List;

public record PatientProfileResponse(
        Snapshot snapshot,
        List<TimelineItem> medicalTimeline,
        List<VisitItem> visitHistory,
        List<DiagnosisItem> diagnosisHistory,
        List<PrescriptionItem> prescriptionHistory,
        List<VitalsItem> vitalsHistory,
        List<AppointmentItem> appointmentHistory,
        List<FollowUpDtos.FollowUpItem> followUpHistory,
        List<InvestigationDtos.InvestigationItem> investigationHistory,
        Comparison comparison,
        List<RiskFlag> riskFlags,
        List<ClinicalTrend> clinicalTrends,
        String aiSummary
) {
    public record Snapshot(
            Long patientId,
            String patientCode,
            String name,
            int age,
            String gender,
            String bloodGroup,
            String phoneNumber,
            String address,
            String lastVisit,
            String primaryDoctor,
            String knownAllergies,
            String chronicDiseases,
            String riskStatus
    ) {}

    public record TimelineItem(
            String date,
            String title,
            String details,
            String tone
    ) {}

    public record VisitItem(
            Long id,
            String date,
            String symptoms,
            String diagnosis,
            String medicines,
            String doctorName,
            String doctorNotes,
            String followUpDate,
            String followUpNotes,
            String aiSummary,
            Long appointmentId,
            String status,
            Integer tokenNumber
    ) {}

    public record DiagnosisItem(
            Long visitId,
            String date,
            String diagnosis,
            String doctorName
    ) {}

    public record PrescriptionItem(
            Long id,
            Long visitId,
            String date,
            String medicineName,
            String dosage,
            String duration,
            String instructions
    ) {}

    public record VitalsItem(
            Long id,
            Long visitId,
            String date,
            String bloodPressure,
            int heartRate,
            int respiratoryRate,
            double temperature,
            int oxygenSaturation,
            double heightCm,
            double weight,
            String nurseNotes
    ) {}

    public record AppointmentItem(
            Long id,
            String date,
            String time,
            String patientName,
            String doctorName,
            String reason,
            String status
    ) {}

    public record Comparison(
            String metric,
            String previousValue,
            String currentValue,
            String trend
    ) {}

    public record RiskFlag(
            String label,
            String severity,
            String description
    ) {}

    public record ClinicalTrend(
            String metric,
            String message,
            int recordsChecked,
            int matchedCount,
            String dateRangeFrom,
            String dateRangeTo
    ) {}
}
