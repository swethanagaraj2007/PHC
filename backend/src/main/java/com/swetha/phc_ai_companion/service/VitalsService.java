package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.entity.Visit;
import com.swetha.phc_ai_companion.entity.VisitStatus;
import com.swetha.phc_ai_companion.entity.Vitals;
import com.swetha.phc_ai_companion.repository.VisitRepository;
import com.swetha.phc_ai_companion.repository.VitalsRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class VitalsService {
    private final VitalsRepository vitalsRepository;
    private final VisitRepository visitRepository;

    public VitalsService(VitalsRepository vitalsRepository, VisitRepository visitRepository) {
        this.vitalsRepository = vitalsRepository;
        this.visitRepository = visitRepository;
    }

    @Transactional
    public Vitals saveVitals(Vitals vitals) {
        Visit visit = resolveVisit(vitals);
        if (vitalsRepository.existsByVisitId(visit.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Vitals have already been recorded for this visit. Update the existing record instead."
            );
        }
        vitals.setVisit(visit);
        if (vitals.getPulseRate() <= 0 && vitals.getHeartRate() > 0) {
            vitals.setPulseRate(vitals.getHeartRate());
        }
        if (vitals.getRecordedAt() == null) {
            vitals.setRecordedAt(LocalDateTime.now());
        }
        Vitals saved = vitalsRepository.save(vitals);

        if (visit.getStatus() == VisitStatus.VITALS_PENDING) {
            visit.setStatus(VisitStatus.READY_FOR_DOCTOR);
            visit.setVitalsRecordedAt(LocalDateTime.now());
            visitRepository.save(visit);
        }
        return saved;
    }

    public List<Vitals> getAllVitals() {
        return vitalsRepository.findAll();
    }

    public Vitals getVitalsById(Long id) {
        return vitalsRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vitals not found"));
    }

    @Transactional
    public Vitals updateVitals(Long id, Vitals vitals) {
        Vitals existing = getVitalsById(id);
        existing.setBloodPressure(vitals.getBloodPressure());
        existing.setTemperature(vitals.getTemperature());
        existing.setHeartRate(vitals.getHeartRate());
        existing.setPulseRate(vitals.getPulseRate() > 0 ? vitals.getPulseRate() : vitals.getHeartRate());
        existing.setRespiratoryRate(vitals.getRespiratoryRate());
        existing.setHeightCm(vitals.getHeightCm());
        existing.setWeight(vitals.getWeight());
        existing.setOxygenSaturation(vitals.getOxygenSaturation());
        existing.setNurseNotes(vitals.getNurseNotes());
        return vitalsRepository.save(existing);
    }

    @Transactional
    public void deleteVitals(Long id) {
        if (!vitalsRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Vitals not found");
        }
        vitalsRepository.deleteById(id);
    }

    private Visit resolveVisit(Vitals vitals) {
        if (vitals.getVisit() != null && vitals.getVisit().getId() != null) {
            return visitRepository.findById(vitals.getVisit().getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit not found"));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Visit is required");
    }
}
