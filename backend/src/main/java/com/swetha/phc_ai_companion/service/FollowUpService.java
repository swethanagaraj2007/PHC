package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.dto.FollowUpDtos;
import com.swetha.phc_ai_companion.entity.*;
import com.swetha.phc_ai_companion.repository.FollowUpRepository;
import com.swetha.phc_ai_companion.repository.VisitRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;

@Service
public class FollowUpService {
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter DATE_TIME_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH);

    private final FollowUpRepository followUpRepository;
    private final VisitRepository visitRepository;

    public FollowUpService(FollowUpRepository followUpRepository, VisitRepository visitRepository) {
        this.followUpRepository = followUpRepository;
        this.visitRepository = visitRepository;
    }

    @Transactional
    public FollowUpDtos.FollowUpItem createFollowUp(FollowUpDtos.CreateFollowUpRequest request) {
        Visit originVisit = visitRepository.findById(request.originVisitId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Origin visit not found"));

        if (originVisit.getStatus() != VisitStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Follow-up can only be scheduled for a completed visit");
        }
        if (followUpRepository.existsByOriginVisitId(originVisit.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A follow-up already exists for this visit");
        }
        if (originVisit.getVisitDate() != null && request.scheduledDate().isBefore(originVisit.getVisitDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Follow-up date cannot be before the visit date");
        }

        FollowUp followUp = new FollowUp();
        followUp.setOriginVisit(originVisit);
        followUp.setPatient(originVisit.getPatient());
        followUp.setDoctor(originVisit.getDoctor());
        followUp.setScheduledDate(request.scheduledDate());
        followUp.setReason(request.reason());
        followUp.setStatus(FollowUpStatus.SCHEDULED);
        followUp.setCreatedAt(LocalDateTime.now());
        followUp.setUpdatedAt(LocalDateTime.now());

        // Keep Visit mirror fields synced for backwards compatibility
        originVisit.setFollowUpDate(request.scheduledDate());
        originVisit.setFollowUpNotes(request.reason());
        visitRepository.save(originVisit);

        return mapFollowUp(followUpRepository.save(followUp));
    }

    @Transactional(readOnly = true)
    public List<FollowUpDtos.FollowUpItem> listFollowUps(String bucketFilter) {
        List<FollowUp> all = followUpRepository.findAllByOrderByScheduledDateAscIdAsc();
        List<FollowUpDtos.FollowUpItem> mapped = all.stream().map(this::mapFollowUp).toList();
        if (bucketFilter == null || bucketFilter.isBlank() || "ALL".equalsIgnoreCase(bucketFilter)) {
            return mapped;
        }
        return mapped.stream()
                .filter(item -> bucketFilter.equalsIgnoreCase(item.bucket()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<FollowUpDtos.FollowUpItem> listByPatient(Long patientId) {
        return followUpRepository.findByPatientIdOrderByScheduledDateDescIdDesc(patientId).stream()
                .map(this::mapFollowUp)
                .toList();
    }

    @Transactional
    public FollowUpDtos.FollowUpItem recordOutreach(Long followUpId, FollowUpDtos.OutreachRequest request, String recordedBy) {
        FollowUp followUp = getFollowUpEntity(followUpId);
        if (followUp.getStatus() != FollowUpStatus.SCHEDULED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Outreach can only be recorded for scheduled follow-ups");
        }

        FollowUpOutreach outreach = new FollowUpOutreach();
        outreach.setFollowUp(followUp);
        outreach.setAttemptTime(LocalDateTime.now());
        outreach.setChannel(request.channel());
        outreach.setOutcome(request.outcome());
        outreach.setNotes(request.notes());
        outreach.setRecordedBy(recordedBy == null || recordedBy.isBlank() ? "staff" : recordedBy);

        followUp.getOutreachAttempts().add(0, outreach);
        followUp.setUpdatedAt(LocalDateTime.now());
        return mapFollowUp(followUpRepository.save(followUp));
    }

    @Transactional
    public FollowUpDtos.FollowUpItem rescheduleFollowUp(Long followUpId, FollowUpDtos.RescheduleFollowUpRequest request) {
        FollowUp followUp = getFollowUpEntity(followUpId);
        if (followUp.getStatus() != FollowUpStatus.SCHEDULED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only scheduled follow-ups can be rescheduled");
        }
        if (followUp.getOriginVisit().getVisitDate() != null
                && request.scheduledDate().isBefore(followUp.getOriginVisit().getVisitDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Follow-up date cannot be before the original visit date");
        }

        followUp.setScheduledDate(request.scheduledDate());
        if (request.reason() != null && !request.reason().isBlank()) {
            followUp.setReason(request.reason());
        }
        followUp.setUpdatedAt(LocalDateTime.now());

        Visit originVisit = followUp.getOriginVisit();
        originVisit.setFollowUpDate(request.scheduledDate());
        if (request.reason() != null && !request.reason().isBlank()) {
            originVisit.setFollowUpNotes(request.reason());
        }
        visitRepository.save(originVisit);

        return mapFollowUp(followUpRepository.save(followUp));
    }

    @Transactional
    public FollowUpDtos.FollowUpItem cancelFollowUp(Long followUpId, FollowUpDtos.CancelFollowUpRequest request) {
        FollowUp followUp = getFollowUpEntity(followUpId);
        if (followUp.getStatus() != FollowUpStatus.SCHEDULED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only scheduled follow-ups can be cancelled");
        }
        followUp.setStatus(FollowUpStatus.CANCELLED);
        followUp.setCancellationReason(
                request != null && request.cancellationReason() != null && !request.cancellationReason().isBlank()
                        ? request.cancellationReason().trim()
                        : "Cancelled by doctor"
        );
        followUp.setUpdatedAt(LocalDateTime.now());
        return mapFollowUp(followUpRepository.save(followUp));
    }

    @Transactional
    public FollowUpDtos.FollowUpItem completeFollowUp(Long followUpId) {
        FollowUp followUp = getFollowUpEntity(followUpId);
        if (followUp.getStatus() != FollowUpStatus.SCHEDULED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only scheduled follow-ups can be completed");
        }
        followUp.setStatus(FollowUpStatus.COMPLETED);
        followUp.setUpdatedAt(LocalDateTime.now());
        return mapFollowUp(followUpRepository.save(followUp));
    }

    @Transactional
    public FollowUpDtos.FollowUpItem confirmReturnVisit(Long followUpId, Long returnVisitId, String confirmedBy) {
        FollowUp followUp = getFollowUpEntity(followUpId);
        if (followUp.getStatus() != FollowUpStatus.SCHEDULED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only scheduled follow-ups can confirm a return visit");
        }
        if (followUp.getConfirmedReturnVisit() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A return visit is already linked to this follow-up");
        }

        Visit returnVisit = visitRepository.findById(returnVisitId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Return visit not found"));

        if (!returnVisit.getPatient().getId().equals(followUp.getPatient().getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Return visit belongs to a different patient");
        }
        if (returnVisit.getId().equals(followUp.getOriginVisit().getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Origin visit cannot be linked as its own return visit");
        }
        if (followUp.getOriginVisit().getVisitDate() != null
                && returnVisit.getVisitDate() != null
                && returnVisit.getVisitDate().isBefore(followUp.getOriginVisit().getVisitDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Return visit date cannot precede the original visit date");
        }
        if (followUpRepository.existsByConfirmedReturnVisitId(returnVisit.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This visit is already confirmed as the return visit for another follow-up");
        }

        followUp.setConfirmedReturnVisit(returnVisit);
        followUp.setConfirmedBy(confirmedBy == null || confirmedBy.isBlank() ? "staff" : confirmedBy);
        followUp.setConfirmedAt(LocalDateTime.now());
        followUp.setStatus(FollowUpStatus.COMPLETED);
        followUp.setUpdatedAt(LocalDateTime.now());

        return mapFollowUp(followUpRepository.save(followUp));
    }

    public FollowUpDtos.FollowUpItem mapFollowUp(FollowUp followUp) {
        LocalDate today = LocalDate.now();
        String bucket;
        long daysOverdue = 0;

        if (followUp.getStatus() == FollowUpStatus.COMPLETED) {
            bucket = "COMPLETED";
        } else if (followUp.getStatus() == FollowUpStatus.CANCELLED) {
            bucket = "CANCELLED";
        } else if (followUp.getScheduledDate().isBefore(today)) {
            bucket = "OVERDUE";
            daysOverdue = ChronoUnit.DAYS.between(followUp.getScheduledDate(), today);
        } else if (followUp.getScheduledDate().isEqual(today)) {
            bucket = "DUE_TODAY";
        } else {
            bucket = "UPCOMING";
        }

        List<FollowUpDtos.OutreachItem> outreachItems = followUp.getOutreachAttempts().stream()
                .map(o -> new FollowUpDtos.OutreachItem(
                        o.getId(),
                        o.getAttemptTime() == null ? "" : o.getAttemptTime().format(DATE_TIME_FORMAT),
                        o.getChannel().name(),
                        o.getOutcome().name(),
                        o.getNotes(),
                        o.getRecordedBy()
                ))
                .toList();

        List<FollowUpDtos.CandidateVisitItem> candidates = List.of();
        if (followUp.getStatus() == FollowUpStatus.SCHEDULED && followUp.getConfirmedReturnVisit() == null) {
            LocalDate originDate = followUp.getOriginVisit().getVisitDate();
            candidates = visitRepository.findByPatientIdOrderByVisitDateAscIdAsc(followUp.getPatient().getId()).stream()
                    .filter(v -> !v.getId().equals(followUp.getOriginVisit().getId()))
                    .filter(v -> originDate == null || v.getVisitDate() == null || !v.getVisitDate().isBefore(originDate))
                    .filter(v -> !followUpRepository.existsByConfirmedReturnVisitId(v.getId()))
                    .map(v -> new FollowUpDtos.CandidateVisitItem(
                            v.getId(),
                            v.getVisitDate() == null ? "Unknown" : v.getVisitDate().format(DATE_FORMAT),
                            v.getStatus().name(),
                            v.getTokenNumber(),
                            v.getDoctorName()
                    ))
                    .toList();
        }

        Visit confirmed = followUp.getConfirmedReturnVisit();
        return new FollowUpDtos.FollowUpItem(
                followUp.getId(),
                followUp.getPatient().getId(),
                followUp.getPatient().getName(),
                followUp.getPatient().getPhoneNumber(),
                followUp.getOriginVisit().getId(),
                followUp.getOriginVisit().getVisitDate() == null ? "Unknown" : followUp.getOriginVisit().getVisitDate().format(DATE_FORMAT),
                followUp.getDoctor().getId(),
                followUp.getDoctor().getName(),
                followUp.getScheduledDate().format(DATE_FORMAT),
                followUp.getReason(),
                followUp.getStatus().name(),
                bucket,
                daysOverdue,
                confirmed == null ? null : confirmed.getId(),
                confirmed == null || confirmed.getVisitDate() == null ? null : confirmed.getVisitDate().format(DATE_FORMAT),
                followUp.getConfirmedBy(),
                followUp.getConfirmedAt() == null ? null : followUp.getConfirmedAt().format(DATE_TIME_FORMAT),
                followUp.getCancellationReason(),
                outreachItems,
                candidates
        );
    }

    private FollowUp getFollowUpEntity(Long id) {
        return followUpRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Follow-up not found"));
    }
}
