package com.swetha.phc_ai_companion.controller;

import com.swetha.phc_ai_companion.dto.DashboardOverviewResponse;
import com.swetha.phc_ai_companion.service.ClinicalDataService;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/dashboard")
public class DashboardController {
    private final ClinicalDataService clinicalDataService;

    public DashboardController(ClinicalDataService clinicalDataService) {
        this.clinicalDataService = clinicalDataService;
    }

    @GetMapping("/overview")
    public DashboardOverviewResponse getDashboard(Authentication authentication) {
        String role = authentication == null ? "NURSE" : authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .findFirst()
                .orElse("NURSE");
        return clinicalDataService.getDashboardOverview(role);
    }
}
