package com.swetha.phc_ai_companion.controller;

import com.swetha.phc_ai_companion.entity.Vitals;
import com.swetha.phc_ai_companion.service.VitalsService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/vitals")
public class VitalsController {
    private final VitalsService vitalsService;

    public VitalsController(VitalsService vitalsService) {
        this.vitalsService = vitalsService;
    }

    @PostMapping
    public Vitals saveVitals(@Valid @RequestBody Vitals vitals) {
        return vitalsService.saveVitals(vitals);
    }

    @GetMapping
    public List<Vitals> getAllVitals() {
        return vitalsService.getAllVitals();
    }

    @GetMapping("/{id}")
    public Vitals getVitalsById(@PathVariable Long id) {
        return vitalsService.getVitalsById(id);
    }

    @PutMapping("/{id}")
    public Vitals updateVitals(@PathVariable Long id, @Valid @RequestBody Vitals vitals) {
        return vitalsService.updateVitals(id, vitals);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteVitals(@PathVariable Long id) {
        vitalsService.deleteVitals(id);
        return ResponseEntity.noContent().build();
    }
}
