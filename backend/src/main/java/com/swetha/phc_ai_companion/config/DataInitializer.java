package com.swetha.phc_ai_companion.config;

import com.swetha.phc_ai_companion.entity.*;
import com.swetha.phc_ai_companion.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Component
public class DataInitializer implements CommandLineRunner {
    private static final Logger logger = LoggerFactory.getLogger(DataInitializer.class);

    private final AccountRepository accountRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final VisitRepository visitRepository;
    private final VitalsRepository vitalsRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final AppointmentRepository appointmentRepository;
    private final FollowUpRepository followUpRepository;
    private final InvestigationRepository investigationRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(AccountRepository accountRepository,
                           DoctorRepository doctorRepository,
                           PatientRepository patientRepository,
                           VisitRepository visitRepository,
                           VitalsRepository vitalsRepository,
                           PrescriptionRepository prescriptionRepository,
                           AppointmentRepository appointmentRepository,
                           FollowUpRepository followUpRepository,
                           InvestigationRepository investigationRepository,
                           PasswordEncoder passwordEncoder) {
        this.accountRepository = accountRepository;
        this.doctorRepository = doctorRepository;
        this.patientRepository = patientRepository;
        this.visitRepository = visitRepository;
        this.vitalsRepository = vitalsRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.appointmentRepository = appointmentRepository;
        this.followUpRepository = followUpRepository;
        this.investigationRepository = investigationRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedAccountIfMissing("admin", "admin@phc.local", "admin123", "ADMIN");
        seedAccountIfMissing("doctor1", "doctor1@phc.local", "doctor123", "DOCTOR");
        seedAccountIfMissing("nurse1", "nurse1@phc.local", "nurse123", "NURSE");

        if (patientRepository.count() > 0) {
            logger.info("Existing patient data detected ({} patients); skipping demo seed.", patientRepository.count());
            return;
        }

        Doctor drMeena = seedDoctor("Dr. Meena Iyer", "General Medicine", "MBBS, MD (Community Medicine)", 9, "+919800112233", "meena.iyer@phc.local");
        Doctor drArjun = seedDoctor("Dr. Arjun Nair", "Family Medicine", "MBBS, DNB", 6, "+919800112244", "arjun.nair@phc.local");

        // Patient 1: Anita Sharma - Hypertension history, overdue follow-up + outreach attempt
        Patient anita = seedPatient("Anita Sharma", "Female", 52, "O+", "+919812345678",
                "Ward 3, Primary Health Centre", "Penicillin", "Hypertension", drMeena.getName());
        LocalDate anitaStart = LocalDate.now().minusMonths(4);
        String[] anitaBp = {"142/92", "146/94", "138/88", "148/94", "144/90"};
        Visit anitaLastVisit = null;
        for (int i = 0; i < anitaBp.length; i++) {
            anitaLastVisit = seedCompletedVisit(
                    anita, drMeena, anitaStart.plusWeeks(2L * i),
                    "Headache and mild dizziness", "Essential Hypertension",
                    "Amlodipine 5mg OD", "Advised salt restriction and daily morning BP monitoring.",
                    anitaBp[i], 82 + i, 18, 160, 64.5, 98.4, 98,
                    null, null
            );
        }
        seedPrescription(anitaLastVisit, "Amlodipine 5mg", "1 tab once daily", "30 days", "Take after breakfast");
        seedPrescription(anitaLastVisit, "Atorvastatin 10mg", "1 tab at bedtime", "30 days", "Take after dinner");

        FollowUp anitaFollowUp = seedFollowUp(
                anitaLastVisit, LocalDate.now().minusDays(3),
                "Recheck blood pressure and review medication adherence", FollowUpStatus.SCHEDULED
        );
        seedOutreach(anitaFollowUp, OutreachChannel.PHONE_CALL, OutreachOutcome.NO_ANSWER,
                "Called morning number; line busy. Will retry tomorrow.", "nurse1");

        // Patient 2: Ramesh Kumar - Diabetes + Investigations + Upcoming Follow-up
        Patient ramesh = seedPatient("Ramesh Kumar", "Male", 58, "B+", "+919823456789",
                "Ward 5, Primary Health Centre", "None", "Type 2 Diabetes, Hypertension", drMeena.getName());
        Visit rameshVisit1 = seedCompletedVisit(
                ramesh, drMeena, LocalDate.now().minusDays(25),
                "Fatigue and increased thirst", "Type 2 Diabetes Mellitus",
                "Metformin 500mg BD", "Dietary counseling provided.",
                "138/86", 78, 18, 168, 76.0, 98.2, 97, null, null
        );
        seedPrescription(rameshVisit1, "Metformin 500mg", "1 tab twice daily", "30 days", "Take with meals");
        seedFollowUp(rameshVisit1, LocalDate.now(), "Review Fasting Blood Glucose and HbA1c results", FollowUpStatus.SCHEDULED);
        seedInvestigation(rameshVisit1, "Fasting Blood Glucose", "Biochemistry", LabSource.PHC_LAB,
                "Check glycemic control after 3 weeks of Metformin", InvestigationStatus.RESULT_RECORDED,
                "156 mg/dL", "70 - 100 mg/dL", "ABNORMAL", null, "nurse1", null);
        seedInvestigation(rameshVisit1, "HbA1c", "Biochemistry", LabSource.EXTERNAL_LAB,
                "Quarterly glycemic control", InvestigationStatus.REQUESTED,
                null, "< 6.5%", "NORMAL", null, null, null);

        // Patient 3: Lakshmi Devi - Ready for Doctor today
        Patient lakshmi = seedPatient("Lakshmi Devi", "Female", 34, "A+", "+919834567890",
                "Ward 1, Primary Health Centre", "Aspirin", "Asthma", drArjun.getName());
        seedCompletedVisit(
                lakshmi, drArjun, LocalDate.now().minusDays(45),
                "Seasonal wheezing", "Mild Persistent Asthma",
                "Salbutamol Inhaler PRN", "Trigger avoidance counseling.",
                "118/76", 84, 20, 158, 56.0, 98.6, 96, null, null
        );
        Visit lakshmiToday = seedTodayVisit(lakshmi, drArjun, VisitStatus.READY_FOR_DOCTOR);
        Vitals lakshmiVitals = new Vitals();
        lakshmiVitals.setVisit(lakshmiToday);
        lakshmiVitals.setBloodPressure("120/78");
        lakshmiVitals.setHeartRate(88);
        lakshmiVitals.setPulseRate(88);
        lakshmiVitals.setRespiratoryRate(22);
        lakshmiVitals.setHeightCm(158);
        lakshmiVitals.setWeight(56.2);
        lakshmiVitals.setTemperature(98.8);
        lakshmiVitals.setOxygenSaturation(95);
        lakshmiVitals.setNurseNotes("Mild expiratory wheeze on intake.");
        lakshmiVitals.setRecordedAt(LocalDateTime.now().minusMinutes(20));
        vitalsRepository.save(lakshmiVitals);
        lakshmiToday.setVitalsRecordedAt(lakshmiVitals.getRecordedAt());
        visitRepository.save(lakshmiToday);

        // Patient 4: Kiran Patel - Checked in today, awaiting nurse vitals
        Patient kiran = seedPatient("Kiran Patel", "Male", 45, "O-", "+919867891234",
                "Ward 6, Primary Health Centre", "Sulfa drugs", "None", drMeena.getName());
        seedTodayVisit(kiran, drMeena, VisitStatus.VITALS_PENDING);

        Appointment appt = new Appointment();
        appt.setPatient(anita);
        appt.setDoctor(drMeena);
        appt.setPatientName(anita.getName());
        appt.setDoctorName(drMeena.getName());
        appt.setAppointmentDate(LocalDate.now());
        appt.setAppointmentTime(LocalTime.of(10, 30));
        appt.setReason("Blood pressure follow-up check");
        appt.setStatus(AppointmentStatus.APPROVED);
        appointmentRepository.save(appt);

        logger.info("Seeded PHC demo dataset: {} patients, {} visits, {} follow-ups, {} investigations.",
                patientRepository.count(), visitRepository.count(), followUpRepository.count(), investigationRepository.count());
    }

    private void seedAccountIfMissing(String username, String email, String rawPassword, String role) {
        if (accountRepository.findByUsernameIgnoreCase(username).isEmpty()) {
            Account account = new Account();
            account.setUsername(username);
            account.setEmail(email);
            account.setPassword(passwordEncoder.encode(rawPassword));
            account.setRole(role);
            accountRepository.save(account);
        }
    }

    private Doctor seedDoctor(String name, String specialization, String qualification, int exp, String phone, String email) {
        return doctorRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            Doctor d = new Doctor();
            d.setName(name);
            d.setSpecialization(specialization);
            d.setQualification(qualification);
            d.setExperience(exp);
            d.setPhoneNumber(phone);
            d.setEmail(email);
            return doctorRepository.save(d);
        });
    }

    private Patient seedPatient(String name, String gender, int age, String bloodGroup, String phone,
                                String address, String allergies, String chronic, String primaryDoctor) {
        Patient p = new Patient();
        p.setName(name);
        p.setGender(gender);
        p.setAge(age);
        p.setBloodGroup(bloodGroup);
        p.setPhoneNumber(phone);
        p.setAddress(address);
        p.setKnownAllergies(allergies);
        p.setChronicDiseases(chronic);
        p.setPrimaryDoctorName(primaryDoctor);
        return patientRepository.save(p);
    }

    private Visit seedCompletedVisit(Patient patient, Doctor doctor, LocalDate visitDate,
                                     String symptoms, String diagnosis, String medicines, String doctorNotes,
                                     String bp, int hr, int rr, double height, double weight, double temp, int spo2,
                                     LocalDate followUpDate, String followUpNotes) {
        Visit visit = new Visit();
        visit.setPatient(patient);
        visit.setDoctor(doctor);
        visit.setDoctorName(doctor.getName());
        visit.setVisitDate(visitDate);
        visit.setCheckInTime(visitDate.atTime(9, 0));
        visit.setSymptoms(symptoms);
        visit.setDiagnosis(diagnosis);
        visit.setMedicines(medicines);
        visit.setDoctorNotes(doctorNotes);
        visit.setFollowUpDate(followUpDate);
        visit.setFollowUpNotes(followUpNotes);
        visit.setStatus(VisitStatus.COMPLETED);
        visit.setVitalsRecordedAt(visitDate.atTime(9, 15));
        visit.setConsultationStartedAt(visitDate.atTime(9, 25));
        visit.setConsultationCompletedAt(visitDate.atTime(9, 45));
        visit = visitRepository.save(visit);

        Vitals v = new Vitals();
        v.setVisit(visit);
        v.setBloodPressure(bp);
        v.setHeartRate(hr);
        v.setPulseRate(hr);
        v.setRespiratoryRate(rr);
        v.setHeightCm(height);
        v.setWeight(weight);
        v.setTemperature(temp);
        v.setOxygenSaturation(spo2);
        v.setNurseNotes("Recorded at intake.");
        v.setRecordedAt(visitDate.atTime(9, 15));
        vitalsRepository.save(v);

        return visit;
    }

    private void seedPrescription(Visit visit, String med, String dosage, String duration, String instructions) {
        Prescription p = new Prescription();
        p.setVisit(visit);
        p.setMedicineName(med);
        p.setDosage(dosage);
        p.setDuration(duration);
        p.setInstructions(instructions);
        prescriptionRepository.save(p);
    }

    private Visit seedTodayVisit(Patient patient, Doctor doctor, VisitStatus status) {
        Visit v = new Visit();
        v.setPatient(patient);
        v.setDoctor(doctor);
        v.setDoctorName(doctor.getName());
        v.setVisitDate(LocalDate.now());
        v.setCheckInTime(LocalDateTime.now().minusMinutes(35));
        v.setStatus(status);
        int nextToken = visitRepository.findByVisitDateOrderByTokenNumberAsc(LocalDate.now()).size() + 1;
        v.setTokenNumber(nextToken);
        return visitRepository.save(v);
    }

    private FollowUp seedFollowUp(Visit originVisit, LocalDate scheduledDate, String reason, FollowUpStatus status) {
        FollowUp f = new FollowUp();
        f.setOriginVisit(originVisit);
        f.setPatient(originVisit.getPatient());
        f.setDoctor(originVisit.getDoctor());
        f.setScheduledDate(scheduledDate);
        f.setReason(reason);
        f.setStatus(status);
        f.setCreatedAt(LocalDateTime.now().minusDays(5));
        f.setUpdatedAt(LocalDateTime.now().minusDays(5));
        originVisit.setFollowUpDate(scheduledDate);
        originVisit.setFollowUpNotes(reason);
        visitRepository.save(originVisit);
        return followUpRepository.save(f);
    }

    private void seedOutreach(FollowUp followUp, OutreachChannel channel, OutreachOutcome outcome, String notes, String by) {
        FollowUpOutreach o = new FollowUpOutreach();
        o.setFollowUp(followUp);
        o.setChannel(channel);
        o.setOutcome(outcome);
        o.setNotes(notes);
        o.setRecordedBy(by);
        o.setAttemptTime(LocalDateTime.now().minusDays(1));
        followUp.getOutreachAttempts().add(o);
        followUpRepository.save(followUp);
    }

    private void seedInvestigation(Visit visit, String testName, String category, LabSource source, String reqNotes,
                                   InvestigationStatus status, String result, String refRange, String flag,
                                   String extRef, String recordedBy, String reviewNotes) {
        Investigation inv = new Investigation();
        inv.setVisit(visit);
        inv.setPatient(visit.getPatient());
        inv.setTestName(testName);
        inv.setCategory(category);
        inv.setLabSource(source);
        inv.setRequestNotes(reqNotes);
        inv.setRequestedBy(visit.getDoctorName());
        inv.setRequestedAt(visit.getVisitDate().atTime(9, 40));
        inv.setStatus(status);
        inv.setResultValue(result);
        inv.setReferenceRange(refRange);
        inv.setInterpretationFlag(flag == null ? "NORMAL" : flag);
        inv.setExternalReportRef(extRef);
        inv.setRecordedBy(recordedBy);
        if (recordedBy != null) inv.setRecordedAt(LocalDateTime.now().minusDays(2));
        inv.setDoctorReviewNotes(reviewNotes);
        investigationRepository.save(inv);
    }
}
