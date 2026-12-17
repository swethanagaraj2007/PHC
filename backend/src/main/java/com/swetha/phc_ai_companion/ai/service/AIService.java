package com.swetha.phc_ai_companion.ai.service;

import com.swetha.phc_ai_companion.service.ClinicalDataService;
import org.springframework.stereotype.Service;

@Service
public class AIService {
    private final ClinicalDataService clinicalDataService;

    public AIService(ClinicalDataService clinicalDataService) {
        this.clinicalDataService = clinicalDataService;
    }

    public String generatePatientSummary(Long patientId, Long visitId) {
        if (visitId != null) {
            return clinicalDataService.generateSummaryForVisit(visitId);
        }
        return clinicalDataService.buildStructuredSummary(patientId, null);
    }
}
