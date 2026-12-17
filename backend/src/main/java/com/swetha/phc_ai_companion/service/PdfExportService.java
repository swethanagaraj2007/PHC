package com.swetha.phc_ai_companion.service;

import com.lowagie.text.Document;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfWriter;
import com.swetha.phc_ai_companion.dto.PatientProfileResponse;
import com.swetha.phc_ai_companion.entity.Prescription;
import com.swetha.phc_ai_companion.entity.Visit;
import com.swetha.phc_ai_companion.repository.PrescriptionRepository;
import com.swetha.phc_ai_companion.repository.VisitRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class PdfExportService {
    private final ClinicalDataService clinicalDataService;
    private final VisitRepository visitRepository;
    private final PrescriptionRepository prescriptionRepository;

    public PdfExportService(ClinicalDataService clinicalDataService,
                            VisitRepository visitRepository,
                            PrescriptionRepository prescriptionRepository) {
        this.clinicalDataService = clinicalDataService;
        this.visitRepository = visitRepository;
        this.prescriptionRepository = prescriptionRepository;
    }

    public byte[] exportPatientHistory(Long patientId) {
        PatientProfileResponse profile = clinicalDataService.getPatientProfileForRole(patientId, "DOCTOR");
        return buildPdf("Primary Health Centre — Longitudinal Patient Medical History", writer -> {
            addLine(writer, "Patient: " + profile.snapshot().name() + " (" + profile.snapshot().patientCode() + ")");
            addLine(writer, "Age / Gender / Blood Group: " + profile.snapshot().age() + " yrs / "
                    + profile.snapshot().gender() + " / " + profile.snapshot().bloodGroup());
            addLine(writer, "Known Allergies: " + safe(profile.snapshot().knownAllergies()));
            addLine(writer, "Chronic Conditions: " + safe(profile.snapshot().chronicDiseases()));
            addLine(writer, "Attention Status: " + profile.snapshot().riskStatus());
            addLine(writer, "");
            addLine(writer, "Visit History");
            profile.visitHistory().forEach(item ->
                    addLine(writer, item.date() + " | Diagnosis: " + safe(item.diagnosis()) + " | Medicines: " + safe(item.medicines())));
            addLine(writer, "");
            addLine(writer, "Vitals History");
            profile.vitalsHistory().forEach(item ->
                    addLine(writer, item.date() + " | BP " + safe(item.bloodPressure())
                            + " | HR " + item.heartRate() + " | SpO2 " + item.oxygenSaturation() + "%"));
            addLine(writer, "");
            addLine(writer, "Diagnostic Investigations");
            profile.investigationHistory().forEach(inv ->
                    addLine(writer, inv.visitDate() + " | " + inv.testName() + " [" + inv.status() + "] Result: " + safe(inv.resultValue())));
            addLine(writer, "");
            addLine(writer, "Follow-up History");
            profile.followUpHistory().forEach(f ->
                    addLine(writer, f.scheduledDate() + " | " + f.status() + " | Reason: " + safe(f.reason())));
        });
    }

    public byte[] exportPrescription(Long visitId) {
        Visit visit = visitRepository.findById(visitId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit not found"));
        List<Prescription> prescriptions = prescriptionRepository.findByVisitIdOrderByIdAsc(visitId);
        return buildPdf("Primary Health Centre — Prescription", writer -> {
            addLine(writer, "Patient: " + visit.getPatient().getName() + " (Age " + visit.getPatient().getAge() + ", " + visit.getPatient().getGender() + ")");
            addLine(writer, "Known Allergies: " + safe(visit.getPatient().getKnownAllergies()));
            addLine(writer, "Doctor: " + safe(visit.getDoctorName()));
            addLine(writer, "Visit Date: " + visit.getVisitDate());
            addLine(writer, "");
            addLine(writer, "Diagnosis: " + safe(visit.getDiagnosis()));
            addLine(writer, "Doctor Notes: " + safe(visit.getDoctorNotes()));
            addLine(writer, "");
            if (prescriptions.isEmpty()) {
                addLine(writer, "Medicines Summary: " + safe(visit.getMedicines()));
            } else {
                prescriptions.forEach(p -> {
                    addLine(writer, "- " + p.getMedicineName() + " | " + p.getDosage() + " | " + p.getDuration());
                    addLine(writer, "  Instructions: " + safe(p.getInstructions()));
                });
            }
        });
    }

    private byte[] buildPdf(String title, PdfContentWriter contentWriter) {
        try (ByteArrayOutputStream outputStream = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4, 36, 36, 36, 36);
            PdfWriter.getInstance(document, outputStream);
            document.open();
            document.add(new Paragraph(title));
            document.add(new Paragraph(" "));
            contentWriter.write(text -> {
                try {
                    document.add(new Paragraph(text == null ? "" : text));
                } catch (Exception e) {
                    throw new RuntimeException(e);
                }
            });
            document.close();
            return outputStream.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Failed to generate PDF", e);
        }
    }

    private void addLine(PdfContentWriterFacade writer, String text) {
        writer.addParagraph(text == null ? "" : text);
    }

    private String safe(String value) {
        return value == null || value.isBlank() ? "None recorded" : value;
    }

    @FunctionalInterface
    private interface PdfContentWriter {
        void write(PdfContentWriterFacade writer) throws Exception;
    }

    @FunctionalInterface
    private interface PdfContentWriterFacade {
        void addParagraph(String text);
    }
}
