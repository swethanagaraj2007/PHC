package com.swetha.phc_ai_companion.controller;

import com.swetha.phc_ai_companion.dto.PatientProfileResponse;
import com.swetha.phc_ai_companion.entity.Patient;
import com.swetha.phc_ai_companion.service.ClinicalDataService;
import com.swetha.phc_ai_companion.service.PatientService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/patients")
public class PatientController {
    private final PatientService patientService;
    private final ClinicalDataService clinicalDataService;

    public PatientController(PatientService patientService, ClinicalDataService clinicalDataService) {
        this.patientService = patientService;
        this.clinicalDataService = clinicalDataService;
    }

    @PostMapping
    public Patient savePatient(@Valid @RequestBody Patient patient) {
        return patientService.savePatient(patient);
    }

    @GetMapping
    public List<Patient> getAllPatients() {
        return patientService.getAllPatients();
    }

    @GetMapping("/{id}")
    public Patient getPatientById(@PathVariable Long id) {
        return patientService.getPatientById(id);
    }

    @PutMapping("/{id}")
    public Patient updatePatient(@PathVariable Long id, @Valid @RequestBody Patient patient) {
        return patientService.updatePatient(id, patient);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePatient(@PathVariable Long id) {
        patientService.deletePatient(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/search")
    public List<Patient> searchPatients(@RequestParam(required = false) String query) {
        return clinicalDataService.searchPatients(query);
    }

    @GetMapping("/{id}/profile")
    public PatientProfileResponse getPatientProfile(@PathVariable Long id, Authentication authentication) {
        String role = authentication == null ? "NURSE" : authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .findFirst()
                .orElse("NURSE");
        return clinicalDataService.getPatientProfileForRole(id, role);
    }
}
