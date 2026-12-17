package com.swetha.phc_ai_companion.controller;

import com.swetha.phc_ai_companion.dto.FollowUpDtos;
import com.swetha.phc_ai_companion.service.FollowUpService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/follow-ups")
public class FollowUpController {
    private final FollowUpService followUpService;

    public FollowUpController(FollowUpService followUpService) {
        this.followUpService = followUpService;
    }

    @GetMapping
    public List<FollowUpDtos.FollowUpItem> listFollowUps(@RequestParam(required = false) String bucket) {
        return followUpService.listFollowUps(bucket);
    }

    @GetMapping("/patient/{patientId}")
    public List<FollowUpDtos.FollowUpItem> listByPatient(@PathVariable Long patientId) {
        return followUpService.listByPatient(patientId);
    }

    @PostMapping
    public FollowUpDtos.FollowUpItem createFollowUp(@Valid @RequestBody FollowUpDtos.CreateFollowUpRequest request) {
        return followUpService.createFollowUp(request);
    }

    @PutMapping("/{id}/reschedule")
    public FollowUpDtos.FollowUpItem reschedule(@PathVariable Long id,
                                                @Valid @RequestBody FollowUpDtos.RescheduleFollowUpRequest request) {
        return followUpService.rescheduleFollowUp(id, request);
    }

    @PutMapping("/{id}/cancel")
    public FollowUpDtos.FollowUpItem cancel(@PathVariable Long id,
                                            @RequestBody(required = false) FollowUpDtos.CancelFollowUpRequest request) {
        return followUpService.cancelFollowUp(id, request);
    }

    @PutMapping("/{id}/complete")
    public FollowUpDtos.FollowUpItem complete(@PathVariable Long id) {
        return followUpService.completeFollowUp(id);
    }

    @PostMapping("/{id}/outreach")
    public FollowUpDtos.FollowUpItem recordOutreach(@PathVariable Long id,
                                                    @Valid @RequestBody FollowUpDtos.OutreachRequest request,
                                                    Authentication authentication) {
        return followUpService.recordOutreach(id, request, authentication != null ? authentication.getName() : "staff");
    }

    @PostMapping("/{id}/confirm-return")
    public FollowUpDtos.FollowUpItem confirmReturnVisit(@PathVariable Long id,
                                                        @Valid @RequestBody FollowUpDtos.ConfirmReturnVisitRequest request,
                                                        Authentication authentication) {
        return followUpService.confirmReturnVisit(
                id,
                request.returnVisitId(),
                authentication != null ? authentication.getName() : "staff"
        );
    }
}
