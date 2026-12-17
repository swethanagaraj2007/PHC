package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.dto.InvestigationDtos;
import com.swetha.phc_ai_companion.entity.Investigation;
import com.swetha.phc_ai_companion.entity.InvestigationStatus;
import com.swetha.phc_ai_companion.entity.Visit;
import com.swetha.phc_ai_companion.repository.InvestigationRepository;
import com.swetha.phc_ai_companion.repository.VisitRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

@Service
public class InvestigationService {
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter DATE_TIME_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH);

    private final InvestigationRepository investigationRepository;
    private final VisitRepository visitRepository;

    public InvestigationService(InvestigationRepository investigationRepository, VisitRepository visitRepository) {
        this.investigationRepository = investigationRepository;
        this.visitRepository = visitRepository;
    }

    @Transactional
    public InvestigationDtos.InvestigationItem requestInvestigation(
            InvestigationDtos.CreateInvestigationRequest request,
            String requestedBy
    ) {
        Visit visit = visitRepository.findById(request.visitId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit not found"));

        Investigation inv = new Investigation();
        inv.setVisit(visit);
        inv.setPatient(visit.getPatient());
        inv.setTestName(request.testName().trim());
        inv.setCategory(request.category() == null || request.category().isBlank() ? "General" : request.category().trim());
        inv.setLabSource(request.labSource());
        inv.setRequestNotes(request.requestNotes());
        inv.setRequestedBy(requestedBy == null || requestedBy.isBlank() ? visit.getDoctorName() : requestedBy);
        inv.setRequestedAt(LocalDateTime.now());
        inv.setStatus(InvestigationStatus.REQUESTED);

        return mapInvestigation(investigationRepository.save(inv));
    }

    @Transactional(readOnly = true)
    public List<InvestigationDtos.InvestigationItem> listAll(InvestigationStatus status) {
        List<Investigation> items = status == null
                ? investigationRepository.findAllByOrderByRequestedAtDescIdDesc()
                : investigationRepository.findByStatusOrderByRequestedAtAsc(status);
        return items.stream().map(this::mapInvestigation).toList();
    }

    @Transactional(readOnly = true)
    public List<InvestigationDtos.InvestigationItem> listByPatient(Long patientId) {
        return investigationRepository.findByPatientIdOrderByRequestedAtDescIdDesc(patientId).stream()
                .map(this::mapInvestigation)
                .toList();
    }

    @Transactional
    public InvestigationDtos.InvestigationItem recordResult(
            Long id,
            InvestigationDtos.RecordResultRequest request,
            String recordedBy
    ) {
        Investigation inv = investigationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Investigation not found"));

        inv.setResultValue(request.resultValue().trim());
        inv.setReferenceRange(request.referenceRange());
        String flag = request.interpretationFlag();
        inv.setInterpretationFlag(flag == null || flag.isBlank() ? "NORMAL" : flag.trim().toUpperCase(Locale.ENGLISH));
        inv.setExternalReportRef(request.externalReportRef());
        inv.setRecordedBy(recordedBy == null || recordedBy.isBlank() ? "staff" : recordedBy);
        inv.setRecordedAt(LocalDateTime.now());
        inv.setStatus(InvestigationStatus.RESULT_RECORDED);

        return mapInvestigation(investigationRepository.save(inv));
    }

    @Transactional
    public InvestigationDtos.InvestigationItem reviewInvestigation(
            Long id,
            InvestigationDtos.ReviewInvestigationRequest request,
            String reviewedBy
    ) {
        Investigation inv = investigationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Investigation not found"));

        if (inv.getStatus() == InvestigationStatus.REQUESTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot review an investigation before a result is recorded");
        }
        inv.setDoctorReviewNotes(request != null ? request.doctorReviewNotes() : null);
        inv.setReviewedBy(reviewedBy == null || reviewedBy.isBlank() ? "doctor" : reviewedBy);
        inv.setReviewedAt(LocalDateTime.now());
        inv.setStatus(InvestigationStatus.REVIEWED);

        return mapInvestigation(investigationRepository.save(inv));
    }

    public InvestigationDtos.InvestigationItem mapInvestigation(Investigation inv) {
        return new InvestigationDtos.InvestigationItem(
                inv.getId(),
                inv.getPatient().getId(),
                inv.getPatient().getName(),
                inv.getVisit().getId(),
                inv.getVisit().getVisitDate() == null ? "Unknown" : inv.getVisit().getVisitDate().format(DATE_FORMAT),
                inv.getTestName(),
                inv.getCategory(),
                inv.getLabSource().name(),
                inv.getStatus().name(),
                inv.getRequestNotes(),
                inv.getRequestedBy(),
                inv.getRequestedAt() == null ? "" : inv.getRequestedAt().format(DATE_TIME_FORMAT),
                inv.getResultValue(),
                inv.getReferenceRange(),
                inv.getInterpretationFlag(),
                inv.getExternalReportRef(),
                inv.getRecordedBy(),
                inv.getRecordedAt() == null ? null : inv.getRecordedAt().format(DATE_TIME_FORMAT),
                inv.getDoctorReviewNotes(),
                inv.getReviewedBy(),
                inv.getReviewedAt() == null ? null : inv.getReviewedAt().format(DATE_TIME_FORMAT)
        );
    }
}
