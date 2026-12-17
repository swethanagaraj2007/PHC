package com.swetha.phc_ai_companion.ai.controller;

import com.swetha.phc_ai_companion.ai.dto.AIPatientSummaryResponse;
import com.swetha.phc_ai_companion.ai.service.AIService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/ai")
public class AIController {
    private final AIService aiService;

    public AIController(AIService aiService) {
        this.aiService = aiService;
    }

    @PostMapping("/patient-summary/{patientId}")
    public AIPatientSummaryResponse generatePatientSummary(@PathVariable Long patientId,
                                                           @RequestParam(required = false) Long visitId) {
        return new AIPatientSummaryResponse(aiService.generatePatientSummary(patientId, visitId));
    }
}
