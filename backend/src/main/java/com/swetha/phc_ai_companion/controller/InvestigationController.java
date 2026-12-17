package com.swetha.phc_ai_companion.controller;

import com.swetha.phc_ai_companion.dto.InvestigationDtos;
import com.swetha.phc_ai_companion.entity.InvestigationStatus;
import com.swetha.phc_ai_companion.service.InvestigationService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/investigations")
public class InvestigationController {
    private final InvestigationService investigationService;

    public InvestigationController(InvestigationService investigationService) {
        this.investigationService = investigationService;
    }

    @GetMapping
    public List<InvestigationDtos.InvestigationItem> listAll(
            @RequestParam(required = false) InvestigationStatus status) {
        return investigationService.listAll(status);
    }

    @GetMapping("/patient/{patientId}")
    public List<InvestigationDtos.InvestigationItem> listByPatient(@PathVariable Long patientId) {
        return investigationService.listByPatient(patientId);
    }

    @PostMapping
    public InvestigationDtos.InvestigationItem requestInvestigation(
            @Valid @RequestBody InvestigationDtos.CreateInvestigationRequest request,
            Authentication authentication) {
        return investigationService.requestInvestigation(
                request,
                authentication != null ? authentication.getName() : "doctor"
        );
    }

    @PutMapping("/{id}/result")
    public InvestigationDtos.InvestigationItem recordResult(
            @PathVariable Long id,
            @Valid @RequestBody InvestigationDtos.RecordResultRequest request,
            Authentication authentication) {
        return investigationService.recordResult(
                id,
                request,
                authentication != null ? authentication.getName() : "staff"
        );
    }

    @PutMapping("/{id}/review")
    public InvestigationDtos.InvestigationItem reviewInvestigation(
            @PathVariable Long id,
            @RequestBody(required = false) InvestigationDtos.ReviewInvestigationRequest request,
            Authentication authentication) {
        return investigationService.reviewInvestigation(
                id,
                request,
                authentication != null ? authentication.getName() : "doctor"
        );
    }
}
