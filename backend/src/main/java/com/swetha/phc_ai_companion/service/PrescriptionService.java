package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.entity.Prescription;
import com.swetha.phc_ai_companion.entity.Visit;
import com.swetha.phc_ai_companion.repository.PrescriptionRepository;
import com.swetha.phc_ai_companion.repository.VisitRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PrescriptionService {
    private final PrescriptionRepository prescriptionRepository;
    private final VisitRepository visitRepository;

    public PrescriptionService(PrescriptionRepository prescriptionRepository, VisitRepository visitRepository) {
        this.prescriptionRepository = prescriptionRepository;
        this.visitRepository = visitRepository;
    }

    @Transactional
    public Prescription savePrescription(Prescription prescription) {
        Visit visit = resolveVisit(prescription);
        prescription.setVisit(visit);
        return prescriptionRepository.save(prescription);
    }

    public List<Prescription> getAllPrescriptions() {
        return prescriptionRepository.findAll();
    }

    public Prescription getPrescriptionById(Long id) {
        return prescriptionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prescription not found"));
    }

    @Transactional
    public Prescription updatePrescription(Long id, Prescription prescription) {
        Prescription existing = getPrescriptionById(id);
        existing.setMedicineName(prescription.getMedicineName());
        existing.setDosage(prescription.getDosage());
        existing.setDuration(prescription.getDuration());
        existing.setInstructions(prescription.getInstructions());
        existing.setVisit(resolveVisit(prescription));
        return prescriptionRepository.save(existing);
    }

    @Transactional
    public void deletePrescription(Long id) {
        if (!prescriptionRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Prescription not found");
        }
        prescriptionRepository.deleteById(id);
    }

    private Visit resolveVisit(Prescription prescription) {
        if (prescription.getVisit() != null && prescription.getVisit().getId() != null) {
            return visitRepository.findById(prescription.getVisit().getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit not found"));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Visit is required");
    }
}
