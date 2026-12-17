package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.dto.DashboardOverviewResponse;
import com.swetha.phc_ai_companion.dto.FollowUpDtos;
import com.swetha.phc_ai_companion.dto.InvestigationDtos;
import com.swetha.phc_ai_companion.dto.PatientProfileResponse;
import com.swetha.phc_ai_companion.entity.*;
import com.swetha.phc_ai_companion.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
public class ClinicalDataService {
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter DATE_TIME_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH);

    private static final int MIN_RECORDS_FOR_TREND = 3;
    private static final int TREND_WINDOW_SIZE = 5;
    private static final int WEIGHT_TREND_WINDOW_SIZE = 4;
    private static final int SYSTOLIC_HIGH_THRESHOLD = 140;
    private static final int DIASTOLIC_HIGH_THRESHOLD = 90;
    private static final int SPO2_LOW_THRESHOLD = 94;
    private static final int HEART_RATE_LOW_THRESHOLD = 60;
    private static final int HEART_RATE_HIGH_THRESHOLD = 100;
    private static final double WEIGHT_CHANGE_THRESHOLD_KG = 2.0;

    private final PatientRepository patientRepository;
    private final VisitRepository visitRepository;
    private final VitalsRepository vitalsRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final AccountRepository accountRepository;
    private final FollowUpRepository followUpRepository;
    private final FollowUpService followUpService;
    private final InvestigationRepository investigationRepository;
    private final InvestigationService investigationService;

    public ClinicalDataService(PatientRepository patientRepository,
                               VisitRepository visitRepository,
                               VitalsRepository vitalsRepository,
                               PrescriptionRepository prescriptionRepository,
                               AppointmentRepository appointmentRepository,
                               DoctorRepository doctorRepository,
                               AccountRepository accountRepository,
                               FollowUpRepository followUpRepository,
                               FollowUpService followUpService,
                               InvestigationRepository investigationRepository,
                               InvestigationService investigationService) {
        this.patientRepository = patientRepository;
        this.visitRepository = visitRepository;
        this.vitalsRepository = vitalsRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.appointmentRepository = appointmentRepository;
        this.doctorRepository = doctorRepository;
        this.accountRepository = accountRepository;
        this.followUpRepository = followUpRepository;
        this.followUpService = followUpService;
        this.investigationRepository = investigationRepository;
        this.investigationService = investigationService;
    }

    public PatientProfileResponse getPatientProfileForRole(Long patientId, String role) {
        boolean isDoctor = "DOCTOR".equalsIgnoreCase(role);
        boolean isNurse = "NURSE".equalsIgnoreCase(role);
        boolean includeClinical = isDoctor;
        boolean includeVitalsAndLabs = isDoctor || isNurse;

        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));

        List<Visit> visits = visitRepository.findByPatientIdOrderByVisitDateAscIdAsc(patientId);
        List<Vitals> vitals = vitalsRepository.findByVisitPatientIdOrderByIdAsc(patientId);
        List<Prescription> prescriptions = prescriptionRepository.findByVisitPatientIdOrderByIdAsc(patientId);
        List<Appointment> appointments = appointmentRepository.findByPatientIdOrderByAppointmentDateDescIdDesc(patientId);
        List<FollowUpDtos.FollowUpItem> followUps = followUpService.listByPatient(patientId);
        List<Investigation> investigations = investigationRepository.findByPatientIdOrderByRequestedAtDescIdDesc(patientId);

        Vitals latestVitals = vitals.stream()
                .max(Comparator.comparing(Vitals::getRecordedAt))
                .orElse(null);
        Visit latestVisit = visits.stream()
                .max(Comparator.comparing(Visit::getVisitDate).thenComparing(Visit::getId))
                .orElse(null);

        List<PatientProfileResponse.RiskFlag> allRiskFlags = buildRiskFlags(patient, visits, latestVitals);
        patient.setRiskStatus(determineRiskStatus(allRiskFlags));
        if ((patient.getPrimaryDoctorName() == null || patient.getPrimaryDoctorName().isBlank()) && latestVisit != null) {
            patient.setPrimaryDoctorName(latestVisit.getDoctorName());
        }
        patientRepository.save(patient);

        List<PatientProfileResponse.VisitItem> visitItems = visits.stream()
                .map(v -> includeClinical ? mapClinicalVisit(v) : mapOperationalVisit(v))
                .toList();

        List<PatientProfileResponse.DiagnosisItem> diagnosisHistory = includeClinical
                ? visits.stream()
                .filter(v -> v.getDiagnosis() != null && !v.getDiagnosis().isBlank())
                .map(v -> new PatientProfileResponse.DiagnosisItem(
                        v.getId(), formatDate(v.getVisitDate()), v.getDiagnosis(), v.getDoctorName()))
                .toList()
                : List.of();

        List<PatientProfileResponse.PrescriptionItem> prescriptionHistory = includeClinical
                ? prescriptions.stream().map(this::mapPrescription).toList()
                : List.of();

        List<PatientProfileResponse.VitalsItem> vitalsHistory = includeVitalsAndLabs
                ? vitals.stream().map(this::mapVitals).toList()
                : List.of();

        List<InvestigationDtos.InvestigationItem> investigationHistory = includeVitalsAndLabs
                ? investigations.stream()
                .map(inv -> {
                    InvestigationDtos.InvestigationItem mapped = investigationService.mapInvestigation(inv);
                    if (!includeClinical) {
                        // Hide doctor review notes from nurse view
                        return new InvestigationDtos.InvestigationItem(
                                mapped.id(), mapped.patientId(), mapped.patientName(), mapped.visitId(),
                                mapped.visitDate(), mapped.testName(), mapped.category(), mapped.labSource(),
                                mapped.status(), mapped.requestNotes(), mapped.requestedBy(), mapped.requestedAt(),
                                mapped.resultValue(), mapped.referenceRange(), mapped.interpretationFlag(),
                                mapped.externalReportRef(), mapped.recordedBy(), mapped.recordedAt(),
                                null, mapped.reviewedBy(), mapped.reviewedAt()
                        );
                    }
                    return mapped;
                })
                .toList()
                : List.of();

        List<FollowUpDtos.FollowUpItem> safeFollowUps = followUps;

        List<PatientProfileResponse.TimelineItem> timeline = includeClinical
                ? buildTimeline(visits, vitals, prescriptions, appointments, investigations, followUps)
                : List.of();

        return new PatientProfileResponse(
                new PatientProfileResponse.Snapshot(
                        patient.getId(),
                        "PHC-" + patient.getId(),
                        patient.getName(),
                        patient.getAge(),
                        patient.getGender(),
                        patient.getBloodGroup(),
                        patient.getPhoneNumber(),
                        patient.getAddress(),
                        latestVisit == null ? "No visit yet" : formatDate(latestVisit.getVisitDate()),
                        patient.getPrimaryDoctorName() == null || patient.getPrimaryDoctorName().isBlank()
                                ? "Not assigned"
                                : patient.getPrimaryDoctorName(),
                        patient.getKnownAllergies(),
                        patient.getChronicDiseases(),
                        patient.getRiskStatus()
                ),
                timeline,
                visitItems,
                diagnosisHistory,
                prescriptionHistory,
                vitalsHistory,
                appointments.stream().map(this::mapAppointment).toList(),
                safeFollowUps,
                investigationHistory,
                includeClinical ? buildComparison(vitals) : null,
                includeClinical ? allRiskFlags : List.of(),
                includeClinical ? buildClinicalTrends(vitals) : List.of(),
                includeClinical && latestVisit != null ? latestVisit.getAiSummary() : null
        );
    }

    @Transactional(readOnly = true)
    public DashboardOverviewResponse getDashboardOverview(String role) {
        boolean isDoctor = "DOCTOR".equalsIgnoreCase(role);
        boolean isAdmin = "ADMIN".equalsIgnoreCase(role);

        LocalDate today = LocalDate.now();
        long totalPatients = patientRepository.count();
        long totalDoctors = doctorRepository.count();
        long totalNurses = accountRepository.countByRoleIgnoreCase("NURSE");
        long todaysAppointments = appointmentRepository.countByAppointmentDate(today);
        long pendingFollowUps = followUpRepository.countByStatus(FollowUpStatus.SCHEDULED);
        long overdueFollowUps = followUpRepository.countByStatusAndScheduledDateLessThanEqual(
                FollowUpStatus.SCHEDULED, today.minusDays(1));
        long pendingInvestigations = investigationRepository.findByStatusOrderByRequestedAtAsc(InvestigationStatus.REQUESTED).size()
                + investigationRepository.findByStatusOrderByRequestedAtAsc(InvestigationStatus.RESULT_RECORDED).size();
        long patientsSeenToday = visitRepository.countByVisitDate(today);
        long recentVisits = visitRepository.count();
        long aiSummariesGenerated = visitRepository.findAll().stream()
                .filter(v -> v.getAiSummary() != null && !v.getAiSummary().isBlank())
                .count();

        List<DashboardOverviewResponse.ActivityItem> recentActivity = isDoctor
                ? visitRepository.findTop10ByOrderByVisitDateDescIdDesc().stream()
                .map(visit -> new DashboardOverviewResponse.ActivityItem(
                        "Visit for " + visit.getPatient().getName(),
                        safeText(visit.getDiagnosis(), "Diagnosis pending"),
                        visit.getAiSummary() != null && !visit.getAiSummary().isBlank() ? "Summary Generated" : "Visit Recorded",
                        formatDate(visit.getVisitDate())
                ))
                .toList()
                : List.of();

        List<DashboardOverviewResponse.ChartPoint> patientsThisWeek = buildWeeklyPatientChart();
        List<DashboardOverviewResponse.ChartPoint> commonDiseases = isDoctor ? buildCommonDiseases() : List.of();
        List<DashboardOverviewResponse.ChartPoint> ageDistribution = (isDoctor || isAdmin) ? buildAgeDistribution() : List.of();
        List<DashboardOverviewResponse.ChartPoint> genderDistribution = (isDoctor || isAdmin) ? buildGenderDistribution() : List.of();
        List<DashboardOverviewResponse.ChartPoint> monthlyVisits = buildMonthlyVisits();

        return new DashboardOverviewResponse(
                totalPatients,
                totalDoctors,
                totalNurses,
                todaysAppointments,
                pendingFollowUps,
                overdueFollowUps,
                pendingInvestigations,
                patientsSeenToday,
                recentVisits,
                aiSummariesGenerated,
                recentActivity,
                patientsThisWeek,
                commonDiseases,
                ageDistribution,
                genderDistribution,
                monthlyVisits
        );
    }

    public String buildStructuredSummary(Long patientId, Long visitId) {
        PatientProfileResponse profile = getPatientProfileForRole(patientId, "DOCTOR");
        StringBuilder summary = new StringBuilder();
        summary.append("Patient Summary\n");
        summary.append("Patient Name: ").append(profile.snapshot().name()).append("\n");
        summary.append("Age / Gender: ").append(profile.snapshot().age()).append(" yrs / ").append(profile.snapshot().gender()).append("\n");
        summary.append("Blood Group: ").append(profile.snapshot().bloodGroup()).append("\n");
        summary.append("Known Allergies: ").append(safeText(profile.snapshot().knownAllergies(), "None recorded")).append("\n");
        summary.append("Chronic Conditions: ").append(safeText(profile.snapshot().chronicDiseases(), "None recorded")).append("\n\n");

        summary.append("Diagnosis History\n");
        summary.append(profile.diagnosisHistory().isEmpty()
                ? "No previous diagnoses recorded.\n"
                : profile.diagnosisHistory().stream()
                .map(item -> item.date() + " - " + item.diagnosis())
                .collect(Collectors.joining("\n")) + "\n");

        summary.append("\nLatest Vitals\n");
        if (profile.vitalsHistory().isEmpty()) {
            summary.append("No vitals recorded.\n");
        } else {
            PatientProfileResponse.VitalsItem latest =
                    profile.vitalsHistory().get(profile.vitalsHistory().size() - 1);
            summary.append("BP ").append(safeText(latest.bloodPressure(), "n/a"))
                    .append(", HR ").append(latest.heartRate())
                    .append(" bpm, Temp ").append(latest.temperature())
                    .append("°F, SpO2 ").append(latest.oxygenSaturation()).append("%\n");
        }

        summary.append("\nMedicine History\n");
        summary.append(profile.prescriptionHistory().isEmpty()
                ? "No medicines recorded.\n"
                : profile.prescriptionHistory().stream()
                .map(item -> item.date() + " - " + item.medicineName() + " (" + item.dosage() + ", " + item.duration() + ")")
                .collect(Collectors.joining("\n")) + "\n");

        summary.append("\nInvestigations\n");
        summary.append(profile.investigationHistory().isEmpty()
                ? "No diagnostic investigations recorded.\n"
                : profile.investigationHistory().stream()
                .map(inv -> inv.testName() + " [" + inv.status() + "]"
                        + (inv.resultValue() != null ? ": " + inv.resultValue() : ""))
                .collect(Collectors.joining("\n")) + "\n");

        summary.append("\nCurrent Visit\n");
        if (visitId != null) {
            Visit visit = visitRepository.findById(visitId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit not found"));
            summary.append("Symptoms: ").append(safeText(visit.getSymptoms(), "n/a")).append("\n");
            summary.append("Diagnosis: ").append(safeText(visit.getDiagnosis(), "n/a")).append("\n");
            summary.append("Medicines: ").append(safeText(visit.getMedicines(), "n/a")).append("\n");
        } else {
            summary.append("No active visit selected.\n");
        }

        summary.append("\nAttention Points\n");
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found"));
        List<Visit> visits = visitRepository.findByPatientIdOrderByVisitDateAscIdAsc(patientId);
        Vitals latestVitals = vitalsRepository.findFirstByVisitPatientIdOrderByIdDesc(patientId).orElse(null);
        List<PatientProfileResponse.ClinicalTrend> trends = buildClinicalTrends(vitalsRepository.findByVisitPatientIdOrderByIdAsc(patientId));
        List<String> attentionPoints = buildAttentionPoints(patient, visits, latestVitals, trends, visitId);
        if (attentionPoints.isEmpty()) {
            summary.append("No attention points identified from recorded history.\n");
        } else {
            attentionPoints.forEach(p -> summary.append(p).append("\n"));
        }
        return summary.toString();
    }

    @Transactional
    public String generateSummaryForVisit(Long visitId) {
        Visit visit = visitRepository.findById(visitId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit not found"));
        Patient patient = visit.getPatient();
        Vitals latestVitals = vitalsRepository.findFirstByVisitPatientIdOrderByIdDesc(patient.getId()).orElse(null);
        String summary = buildStructuredSummary(patient.getId(), visitId);
        summary = summary + "\nAttention Level: " + determineRiskStatus(
                buildRiskFlags(patient, visitRepository.findByPatientIdOrderByVisitDateAscIdAsc(patient.getId()), latestVitals));
        visit.setAiSummary(summary);
        visitRepository.save(visit);
        return summary;
    }

    public List<Patient> searchPatients(String query) {
        if (query == null || query.isBlank()) {
            return patientRepository.findAll();
        }
        String trimmed = query.trim();
        try {
            Long patientId = Long.valueOf(trimmed);
            return patientRepository.findById(patientId).map(List::of).orElseGet(List::of);
        } catch (NumberFormatException ignored) {
        }
        return patientRepository.findByNameContainingIgnoreCaseOrPhoneNumberContainingIgnoreCaseOrBloodGroupContainingIgnoreCase(
                        trimmed, trimmed, trimmed)
                .stream()
                .sorted(Comparator.comparing(Patient::getId))
                .toList();
    }

    private record DatedTimelineEntry(LocalDate sortDate, PatientProfileResponse.TimelineItem item) {}

    private List<PatientProfileResponse.TimelineItem> buildTimeline(
            List<Visit> visits,
            List<Vitals> vitals,
            List<Prescription> prescriptions,
            List<Appointment> appointments,
            List<Investigation> investigations,
            List<FollowUpDtos.FollowUpItem> followUps
    ) {
        List<DatedTimelineEntry> entries = new ArrayList<>();
        for (Visit visit : visits) {
            LocalDate d = visit.getVisitDate() != null ? visit.getVisitDate() : LocalDate.now();
            entries.add(new DatedTimelineEntry(d, new PatientProfileResponse.TimelineItem(
                    formatDate(d),
                    "Consultation Visit" + (visit.getTokenNumber() != null ? " (#" + visit.getTokenNumber() + ")" : ""),
                    safeText(visit.getDiagnosis(), "Diagnosis pending") + " · Dr. " + safeText(visit.getDoctorName(), "PHC Doctor"),
                    "info"
            )));
        }
        for (Vitals item : vitals) {
            LocalDate d = item.getRecordedAt() != null ? item.getRecordedAt().toLocalDate() : LocalDate.now();
            entries.add(new DatedTimelineEntry(d, new PatientProfileResponse.TimelineItem(
                    formatDate(d),
                    "Vitals Recorded",
                    "BP " + safeText(item.getBloodPressure(), "n/a") + " · SpO2 " + item.getOxygenSaturation() + "%",
                    "secondary"
            )));
        }
        for (Prescription prescription : prescriptions) {
            LocalDate d = prescription.getVisit() != null && prescription.getVisit().getVisitDate() != null
                    ? prescription.getVisit().getVisitDate()
                    : LocalDate.now();
            entries.add(new DatedTimelineEntry(d, new PatientProfileResponse.TimelineItem(
                    formatDate(d),
                    "Prescription Added",
                    prescription.getMedicineName() + " · " + prescription.getDosage() + " (" + prescription.getDuration() + ")",
                    "success"
            )));
        }
        for (Investigation inv : investigations) {
            LocalDate d = inv.getRequestedAt() != null ? inv.getRequestedAt().toLocalDate() : LocalDate.now();
            String details = inv.getTestName() + " (" + inv.getStatus().name() + ")";
            if (inv.getResultValue() != null && !inv.getResultValue().isBlank()) {
                details += " — " + inv.getResultValue();
            }
            entries.add(new DatedTimelineEntry(d, new PatientProfileResponse.TimelineItem(
                    formatDate(d),
                    "Lab Investigation",
                    details,
                    "ABNORMAL".equalsIgnoreCase(inv.getInterpretationFlag()) || "CRITICAL".equalsIgnoreCase(inv.getInterpretationFlag())
                            ? "danger" : "primary"
            )));
        }
        for (FollowUpDtos.FollowUpItem f : followUps) {
            LocalDate parsed = LocalDate.parse(f.scheduledDate(), DATE_FORMAT);
            entries.add(new DatedTimelineEntry(parsed, new PatientProfileResponse.TimelineItem(
                    f.scheduledDate(),
                    "Follow-up (" + f.status() + ")",
                    safeText(f.reason(), "Scheduled follow-up"),
                    "OVERDUE".equals(f.bucket()) ? "warning" : "primary"
            )));
        }
        for (Appointment appointment : appointments) {
            LocalDate d = appointment.getAppointmentDate();
            entries.add(new DatedTimelineEntry(d, new PatientProfileResponse.TimelineItem(
                    formatDate(d),
                    "Appointment (" + appointment.getStatus().name() + ")",
                    safeText(appointment.getReason(), appointment.getDoctorName()),
                    "secondary"
            )));
        }

        return entries.stream()
                .sorted(Comparator.comparing(DatedTimelineEntry::sortDate).reversed())
                .map(DatedTimelineEntry::item)
                .toList();
    }

    private PatientProfileResponse.VisitItem mapClinicalVisit(Visit visit) {
        return new PatientProfileResponse.VisitItem(
                visit.getId(),
                formatDate(visit.getVisitDate()),
                visit.getSymptoms(),
                visit.getDiagnosis(),
                visit.getMedicines(),
                visit.getDoctorName(),
                visit.getDoctorNotes(),
                visit.getFollowUpDate() == null ? null : formatDate(visit.getFollowUpDate()),
                visit.getFollowUpNotes(),
                visit.getAiSummary(),
                visit.getAppointment() == null ? null : visit.getAppointment().getId(),
                visit.getStatus() == null ? null : visit.getStatus().name(),
                visit.getTokenNumber()
        );
    }

    private PatientProfileResponse.VisitItem mapOperationalVisit(Visit visit) {
        return new PatientProfileResponse.VisitItem(
                visit.getId(),
                formatDate(visit.getVisitDate()),
                null,
                null,
                null,
                visit.getDoctorName(),
                null,
                visit.getFollowUpDate() == null ? null : formatDate(visit.getFollowUpDate()),
                null,
                null,
                visit.getAppointment() == null ? null : visit.getAppointment().getId(),
                visit.getStatus() == null ? null : visit.getStatus().name(),
                visit.getTokenNumber()
        );
    }

    private PatientProfileResponse.PrescriptionItem mapPrescription(Prescription p) {
        return new PatientProfileResponse.PrescriptionItem(
                p.getId(),
                p.getVisit() == null ? null : p.getVisit().getId(),
                p.getVisit() == null ? null : formatDate(p.getVisit().getVisitDate()),
                p.getMedicineName(),
                p.getDosage(),
                p.getDuration(),
                p.getInstructions()
        );
    }

    private PatientProfileResponse.VitalsItem mapVitals(Vitals v) {
        return new PatientProfileResponse.VitalsItem(
                v.getId(),
                v.getVisit() == null ? null : v.getVisit().getId(),
                v.getRecordedAt() == null ? null : formatDateTime(v.getRecordedAt()),
                v.getBloodPressure(),
                v.getHeartRate() > 0 ? v.getHeartRate() : v.getPulseRate(),
                v.getRespiratoryRate(),
                v.getTemperature(),
                v.getOxygenSaturation(),
                v.getHeightCm(),
                v.getWeight(),
                v.getNurseNotes()
        );
    }

    private PatientProfileResponse.AppointmentItem mapAppointment(Appointment a) {
        return new PatientProfileResponse.AppointmentItem(
                a.getId(),
                formatDate(a.getAppointmentDate()),
                a.getAppointmentTime() == null ? null : a.getAppointmentTime().toString(),
                a.getPatientName(),
                a.getDoctorName(),
                a.getReason(),
                a.getStatus().name()
        );
    }

    private List<PatientProfileResponse.RiskFlag> buildRiskFlags(Patient patient, List<Visit> visits, Vitals latestVitals) {
        List<PatientProfileResponse.RiskFlag> flags = new ArrayList<>();
        if (patient.getKnownAllergies() != null && !patient.getKnownAllergies().isBlank()
                && !"none".equalsIgnoreCase(patient.getKnownAllergies().trim())) {
            flags.add(new PatientProfileResponse.RiskFlag("Medication Allergy", "Moderate", patient.getKnownAllergies()));
        }
        if (patient.getChronicDiseases() != null && !patient.getChronicDiseases().isBlank()
                && !"none".equalsIgnoreCase(patient.getChronicDiseases().trim())) {
            String disease = patient.getChronicDiseases().toLowerCase(Locale.ENGLISH);
            if (disease.contains("diabetes")) {
                flags.add(new PatientProfileResponse.RiskFlag("Diabetes History", "Moderate", patient.getChronicDiseases()));
            }
            if (disease.contains("hypertension")) {
                flags.add(new PatientProfileResponse.RiskFlag("Hypertension History", "Moderate", patient.getChronicDiseases()));
            }
            if (!disease.contains("diabetes") && !disease.contains("hypertension")) {
                flags.add(new PatientProfileResponse.RiskFlag("Chronic Condition", "Moderate", patient.getChronicDiseases()));
            }
        }
        long feverVisits = visits.stream()
                .filter(visit -> containsIgnoreCase(visit.getSymptoms(), "fever"))
                .count();
        if (feverVisits >= 2) {
            flags.add(new PatientProfileResponse.RiskFlag("Recurring Fever", "Moderate", "Fever reported in multiple visits"));
        }
        if (latestVitals != null) {
            int systolic = parseSystolic(latestVitals.getBloodPressure());
            int diastolic = parseDiastolic(latestVitals.getBloodPressure());
            if (systolic >= SYSTOLIC_HIGH_THRESHOLD || diastolic >= DIASTOLIC_HIGH_THRESHOLD) {
                flags.add(new PatientProfileResponse.RiskFlag("High Blood Pressure", "High", latestVitals.getBloodPressure()));
            }
            if (latestVitals.getOxygenSaturation() > 0 && latestVitals.getOxygenSaturation() < SPO2_LOW_THRESHOLD) {
                flags.add(new PatientProfileResponse.RiskFlag("Low Oxygen Saturation", "High", latestVitals.getOxygenSaturation() + "%"));
            }
        }
        if (flags.isEmpty()) {
            flags.add(new PatientProfileResponse.RiskFlag("Stable", "Low", "No significant alerts detected"));
        }
        return flags;
    }

    private List<PatientProfileResponse.ClinicalTrend> buildClinicalTrends(List<Vitals> vitals) {
        List<PatientProfileResponse.ClinicalTrend> trends = new ArrayList<>();
        if (vitals.size() < MIN_RECORDS_FOR_TREND) {
            trends.add(new PatientProfileResponse.ClinicalTrend(
                    "Overview",
                    "Not enough historical measurements to calculate trends (minimum " + MIN_RECORDS_FOR_TREND + " visits needed).",
                    vitals.size(),
                    0,
                    vitals.isEmpty() ? null : formatDate(vitals.get(0).getRecordedAt().toLocalDate()),
                    vitals.isEmpty() ? null : formatDate(vitals.get(vitals.size() - 1).getRecordedAt().toLocalDate())
            ));
            return trends;
        }

        List<Vitals> bpWindow = lastN(vitals, TREND_WINDOW_SIZE);
        long elevatedBp = bpWindow.stream()
                .filter(v -> parseSystolic(v.getBloodPressure()) >= SYSTOLIC_HIGH_THRESHOLD
                        || parseDiastolic(v.getBloodPressure()) >= DIASTOLIC_HIGH_THRESHOLD)
                .count();
        trends.add(new PatientProfileResponse.ClinicalTrend(
                "Blood Pressure",
                "BP was elevated (>=" + SYSTOLIC_HIGH_THRESHOLD + "/" + DIASTOLIC_HIGH_THRESHOLD
                        + ") in " + elevatedBp + " of the last " + bpWindow.size() + " recorded visits.",
                bpWindow.size(),
                (int) elevatedBp,
                formatDate(bpWindow.get(0).getRecordedAt().toLocalDate()),
                formatDate(bpWindow.get(bpWindow.size() - 1).getRecordedAt().toLocalDate())
        ));

        List<Vitals> spo2Window = lastN(vitals, TREND_WINDOW_SIZE);
        long lowSpo2 = spo2Window.stream()
                .filter(v -> v.getOxygenSaturation() > 0 && v.getOxygenSaturation() < SPO2_LOW_THRESHOLD)
                .count();
        trends.add(new PatientProfileResponse.ClinicalTrend(
                "SpO2",
                "SpO2 was below " + SPO2_LOW_THRESHOLD + "% in " + lowSpo2 + " of the last " + spo2Window.size() + " readings.",
                spo2Window.size(),
                (int) lowSpo2,
                formatDate(spo2Window.get(0).getRecordedAt().toLocalDate()),
                formatDate(spo2Window.get(spo2Window.size() - 1).getRecordedAt().toLocalDate())
        ));

        List<Vitals> hrWindow = lastN(vitals, TREND_WINDOW_SIZE);
        long abnormalHr = hrWindow.stream()
                .filter(v -> effectiveHeartRate(v) > 0
                        && (effectiveHeartRate(v) < HEART_RATE_LOW_THRESHOLD || effectiveHeartRate(v) > HEART_RATE_HIGH_THRESHOLD))
                .count();
        trends.add(new PatientProfileResponse.ClinicalTrend(
                "Heart Rate",
                "Heart rate was outside " + HEART_RATE_LOW_THRESHOLD + "-" + HEART_RATE_HIGH_THRESHOLD
                        + " bpm in " + abnormalHr + " of the last " + hrWindow.size() + " readings.",
                hrWindow.size(),
                (int) abnormalHr,
                formatDate(hrWindow.get(0).getRecordedAt().toLocalDate()),
                formatDate(hrWindow.get(hrWindow.size() - 1).getRecordedAt().toLocalDate())
        ));

        if (vitals.size() >= WEIGHT_TREND_WINDOW_SIZE) {
            List<Vitals> weightWindow = lastN(vitals, WEIGHT_TREND_WINDOW_SIZE);
            double first = weightWindow.get(0).getWeight();
            double last = weightWindow.get(weightWindow.size() - 1).getWeight();
            double change = last - first;
            if (Math.abs(change) >= WEIGHT_CHANGE_THRESHOLD_KG) {
                String direction = change > 0 ? "Upward" : "Downward";
                trends.add(new PatientProfileResponse.ClinicalTrend(
                        "Weight",
                        direction + " pattern across the last " + weightWindow.size()
                                + " measurements (" + first + " kg -> " + last + " kg).",
                        weightWindow.size(),
                        weightWindow.size(),
                        formatDate(weightWindow.get(0).getRecordedAt().toLocalDate()),
                        formatDate(weightWindow.get(weightWindow.size() - 1).getRecordedAt().toLocalDate())
                ));
            }
        }
        return trends;
    }

    private List<String> buildAttentionPoints(Patient patient, List<Visit> visits, Vitals latestVitals,
                                              List<PatientProfileResponse.ClinicalTrend> trends, Long currentVisitId) {
        List<String> points = new ArrayList<>();
        if (patient.getKnownAllergies() != null && !patient.getKnownAllergies().isBlank()
                && !"none".equalsIgnoreCase(patient.getKnownAllergies().trim())) {
            points.add("Known allergy recorded: " + patient.getKnownAllergies() + ".");
        }
        if (latestVitals != null && latestVitals.getBloodPressure() != null) {
            int systolic = parseSystolic(latestVitals.getBloodPressure());
            int diastolic = parseDiastolic(latestVitals.getBloodPressure());
            if (systolic >= SYSTOLIC_HIGH_THRESHOLD || diastolic >= DIASTOLIC_HIGH_THRESHOLD) {
                points.add("Latest recorded BP: " + latestVitals.getBloodPressure() + " (elevated).");
            }
        }
        for (PatientProfileResponse.ClinicalTrend trend : trends) {
            if (!"Overview".equals(trend.metric()) && trend.matchedCount() > 0) {
                points.add(trend.message());
            }
        }
        if (currentVisitId != null) {
            visits.stream().filter(v -> v.getId().equals(currentVisitId)).findFirst().ifPresent(cv -> {
                if (cv.getSymptoms() != null && !cv.getSymptoms().isBlank()) {
                    points.add("Current complaint: " + cv.getSymptoms() + ".");
                }
            });
        }
        long overdueFollowUps = followUpRepository.findByPatientIdOrderByScheduledDateDescIdDesc(patient.getId()).stream()
                .filter(f -> f.getStatus() == FollowUpStatus.SCHEDULED && f.getScheduledDate().isBefore(LocalDate.now()))
                .count();
        if (overdueFollowUps > 0) {
            points.add("Patient has " + overdueFollowUps + " overdue scheduled follow-up(s).");
        }
        return points;
    }

    private List<DashboardOverviewResponse.ChartPoint> buildWeeklyPatientChart() {
        LocalDate today = LocalDate.now();
        List<Visit> allVisits = visitRepository.findAll();
        List<DashboardOverviewResponse.ChartPoint> points = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            long count = allVisits.stream().filter(v -> day.equals(v.getVisitDate())).count();
            points.add(new DashboardOverviewResponse.ChartPoint(day.getDayOfWeek().name().substring(0, 3), count));
        }
        return points;
    }

    private List<DashboardOverviewResponse.ChartPoint> buildCommonDiseases() {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (Visit v : visitRepository.findAll()) {
            if (v.getDiagnosis() != null && !v.getDiagnosis().isBlank()) {
                counts.merge(v.getDiagnosis().trim(), 1L, Long::sum);
            }
        }
        return counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(5)
                .map(e -> new DashboardOverviewResponse.ChartPoint(e.getKey(), e.getValue()))
                .toList();
    }

    private List<DashboardOverviewResponse.ChartPoint> buildAgeDistribution() {
        List<Patient> patients = patientRepository.findAll();
        return List.of(
                new DashboardOverviewResponse.ChartPoint("0-18", patients.stream().filter(p -> p.getAge() <= 18).count()),
                new DashboardOverviewResponse.ChartPoint("19-35", patients.stream().filter(p -> p.getAge() >= 19 && p.getAge() <= 35).count()),
                new DashboardOverviewResponse.ChartPoint("36-60", patients.stream().filter(p -> p.getAge() >= 36 && p.getAge() <= 60).count()),
                new DashboardOverviewResponse.ChartPoint("60+", patients.stream().filter(p -> p.getAge() > 60).count())
        );
    }

    private List<DashboardOverviewResponse.ChartPoint> buildGenderDistribution() {
        List<Patient> patients = patientRepository.findAll();
        return List.of(
                new DashboardOverviewResponse.ChartPoint("Male", patients.stream().filter(p -> "male".equalsIgnoreCase(p.getGender())).count()),
                new DashboardOverviewResponse.ChartPoint("Female", patients.stream().filter(p -> "female".equalsIgnoreCase(p.getGender())).count()),
                new DashboardOverviewResponse.ChartPoint("Other", patients.stream().filter(p -> !"male".equalsIgnoreCase(p.getGender()) && !"female".equalsIgnoreCase(p.getGender())).count())
        );
    }

    private List<DashboardOverviewResponse.ChartPoint> buildMonthlyVisits() {
        LocalDate today = LocalDate.now();
        List<Visit> allVisits = visitRepository.findAll();
        List<DashboardOverviewResponse.ChartPoint> points = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            LocalDate month = today.minusMonths(i);
            long count = allVisits.stream()
                    .filter(v -> v.getVisitDate() != null
                            && v.getVisitDate().getYear() == month.getYear()
                            && v.getVisitDate().getMonth() == month.getMonth())
                    .count();
            points.add(new DashboardOverviewResponse.ChartPoint(month.getMonth().name().substring(0, 3), count));
        }
        return points;
    }

    private List<Vitals> lastN(List<Vitals> vitals, int n) {
        int from = Math.max(0, vitals.size() - n);
        return vitals.subList(from, vitals.size());
    }

    private int effectiveHeartRate(Vitals vitals) {
        return vitals.getHeartRate() > 0 ? vitals.getHeartRate() : vitals.getPulseRate();
    }

    private PatientProfileResponse.Comparison buildComparison(List<Vitals> vitals) {
        if (vitals.size() < 2) {
            return new PatientProfileResponse.Comparison("Blood Pressure", "No previous visit", "Latest data only", "Stable");
        }
        List<Vitals> sorted = vitals.stream().sorted(Comparator.comparing(Vitals::getRecordedAt)).toList();
        Vitals previous = sorted.get(sorted.size() - 2);
        Vitals current = sorted.get(sorted.size() - 1);
        return new PatientProfileResponse.Comparison(
                "Blood Pressure",
                previous.getBloodPressure(),
                current.getBloodPressure(),
                compareBloodPressure(previous.getBloodPressure(), current.getBloodPressure())
        );
    }

    private String compareBloodPressure(String previous, String current) {
        int prev = parseSystolic(previous) + parseDiastolic(previous);
        int curr = parseSystolic(current) + parseDiastolic(current);
        if (curr < prev) return "Improved";
        if (curr > prev) return "Needs review";
        return "Stable";
    }

    private int parseSystolic(String bp) {
        if (bp == null || !bp.contains("/")) return 0;
        try { return Integer.parseInt(bp.split("/")[0].trim()); } catch (NumberFormatException e) { return 0; }
    }

    private int parseDiastolic(String bp) {
        if (bp == null || !bp.contains("/")) return 0;
        try { return Integer.parseInt(bp.split("/")[1].trim()); } catch (NumberFormatException e) { return 0; }
    }

    private boolean containsIgnoreCase(String source, String target) {
        return source != null && target != null && source.toLowerCase(Locale.ENGLISH).contains(target.toLowerCase(Locale.ENGLISH));
    }

    private String determineRiskStatus(List<PatientProfileResponse.RiskFlag> flags) {
        if (flags.stream().anyMatch(f -> "High".equalsIgnoreCase(f.severity()))) return "Needs Review";
        if (flags.stream().anyMatch(f -> "Moderate".equalsIgnoreCase(f.severity()))) return "Monitor";
        return "Stable";
    }

    private String formatDate(LocalDate date) {
        return date == null ? "Unknown" : date.format(DATE_FORMAT);
    }

    private String formatDateTime(LocalDateTime dateTime) {
        return dateTime == null ? "Unknown" : dateTime.format(DATE_TIME_FORMAT);
    }

    private String safeText(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }
}
