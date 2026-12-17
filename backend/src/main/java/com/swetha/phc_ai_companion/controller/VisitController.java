package com.swetha.phc_ai_companion.controller;

import com.swetha.phc_ai_companion.ai.dto.AIPatientSummaryResponse;
import com.swetha.phc_ai_companion.dto.CompleteConsultationRequest;
import com.swetha.phc_ai_companion.entity.Visit;
import com.swetha.phc_ai_companion.service.ClinicalDataService;
import com.swetha.phc_ai_companion.service.VisitService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/visits")
public class VisitController {
    private final VisitService visitService;
    private final ClinicalDataService clinicalDataService;

    public VisitController(VisitService visitService, ClinicalDataService clinicalDataService) {
        this.visitService = visitService;
        this.clinicalDataService = clinicalDataService;
    }

    @PostMapping
    public Visit saveVisit(@Valid @RequestBody Visit visit) {
        return visitService.saveVisit(visit);
    }

    @GetMapping
    public List<Visit> getAllVisits() {
        return visitService.getAllVisits();
    }

    @GetMapping("/{id}")
    public Visit getVisitById(@PathVariable Long id) {
        return visitService.getVisitById(id);
    }

    @GetMapping("/patient/{id}")
    public List<Visit> getVisitsByPatient(@PathVariable("id") Long patientId) {
        return visitService.getVisitsByPatient(patientId);
    }

    @PutMapping("/{id}")
    public Visit updateVisit(@PathVariable Long id, @Valid @RequestBody Visit visit) {
        return visitService.updateVisit(id, visit);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteVisit(@PathVariable Long id) {
        visitService.deleteVisit(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/ai-summary")
    public AIPatientSummaryResponse generateAiSummary(@PathVariable Long id) {
        return new AIPatientSummaryResponse(clinicalDataService.generateSummaryForVisit(id));
    }

    @PostMapping("/checkin")
    public Visit checkIn(@RequestBody Map<String, Long> body) {
        return visitService.checkInPatient(
                body.get("patientId"),
                body.get("doctorId"),
                body.get("appointmentId")
        );
    }

    public record VisitQueueResponse(
            Long id,
            String visitDate,
            String status,
            Integer tokenNumber,
            String checkInTime,
            String vitalsRecordedAt,
            String consultationStartedAt,
            String doctorName,
            com.swetha.phc_ai_companion.entity.Patient patient,
            com.swetha.phc_ai_companion.entity.Doctor doctor,
            String symptoms,
            String diagnosis,
            String medicines
    ) {}

    private VisitQueueResponse toQueueResponse(Visit visit, boolean includeClinical) {
        return new VisitQueueResponse(
                visit.getId(),
                visit.getVisitDate() != null ? visit.getVisitDate().toString() : null,
                visit.getStatus() != null ? visit.getStatus().name() : null,
                visit.getTokenNumber(),
                visit.getCheckInTime() != null ? visit.getCheckInTime().toString() : null,
                visit.getVitalsRecordedAt() != null ? visit.getVitalsRecordedAt().toString() : null,
                visit.getConsultationStartedAt() != null ? visit.getConsultationStartedAt().toString() : null,
                visit.getDoctorName(),
                visit.getPatient(),
                visit.getDoctor(),
                includeClinical ? visit.getSymptoms() : null,
                includeClinical ? visit.getDiagnosis() : null,
                includeClinical ? visit.getMedicines() : null
        );
    }

    private boolean isDoctor(org.springframework.security.core.Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "DOCTOR".equalsIgnoreCase(a.getAuthority()));
    }

    @GetMapping("/queue/today")
    public List<VisitQueueResponse> getTodaysQueue(org.springframework.security.core.Authentication authentication) {
        boolean includeClinical = isDoctor(authentication);
        return visitService.getTodaysQueue().stream().map(v -> toQueueResponse(v, includeClinical)).toList();
    }

    @GetMapping("/queue/vitals-pending")
    public List<VisitQueueResponse> getVitalsPendingQueue(org.springframework.security.core.Authentication authentication) {
        boolean includeClinical = isDoctor(authentication);
        return visitService.getVitalsPendingQueue().stream().map(v -> toQueueResponse(v, includeClinical)).toList();
    }

    @GetMapping("/queue/ready-for-doctor")
    public List<VisitQueueResponse> getReadyForDoctorQueue() {
        return visitService.getReadyForDoctorQueue().stream().map(v -> toQueueResponse(v, true)).toList();
    }

    @GetMapping("/queue/in-consultation")
    public List<VisitQueueResponse> getInConsultationQueue() {
        return visitService.getInConsultationQueue().stream().map(v -> toQueueResponse(v, true)).toList();
    }

    @PutMapping("/{id}/start-consultation")
    public Visit startConsultation(@PathVariable Long id) {
        return visitService.startConsultation(id);
    }

    @PutMapping("/{id}/complete")
    public Visit completeConsultation(@PathVariable Long id,
                                      @Valid @RequestBody CompleteConsultationRequest clinicalData) {
        return visitService.completeConsultation(id, clinicalData);
    }
}
