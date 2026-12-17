package com.swetha.phc_ai_companion;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class PhcWorkflowIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String loginAndGetToken(String username, String password) throws Exception {
        String body = objectMapper.writeValueAsString(
                java.util.Map.of("username", username, "password", password)
        );
        MvcResult result = mockMvc.perform(post("/accounts/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    @Test
    void nurseCannotAccessDoctorPrescriptionsOrClinicalDiagnoses() throws Exception {
        String nurseToken = loginAndGetToken("nurse1", "nurse123");

        mockMvc.perform(get("/prescriptions")
                        .header("Authorization", "Bearer " + nurseToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/patients/1/profile")
                        .header("Authorization", "Bearer " + nurseToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.diagnosisHistory", hasSize(0)))
                .andExpect(jsonPath("$.prescriptionHistory", hasSize(0)))
                .andExpect(jsonPath("$.aiSummary").doesNotExist());
    }

    @Test
    void doctorCanPrescribeMultipleMedicinesForSameVisit() throws Exception {
        String doctorToken = loginAndGetToken("doctor1", "doctor123");

        String rx1 = """
                {
                  "medicineName": "Paracetamol 500mg",
                  "dosage": "1 tab TDS",
                  "duration": "3 days",
                  "instructions": "After food",
                  "visit": { "id": 1 }
                }
                """;
        String rx2 = """
                {
                  "medicineName": "Cetirizine 10mg",
                  "dosage": "1 tab OD",
                  "duration": "5 days",
                  "instructions": "At bedtime",
                  "visit": { "id": 1 }
                }
                """;

        mockMvc.perform(post("/prescriptions")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rx1))
                .andExpect(status().isOk());

        mockMvc.perform(post("/prescriptions")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rx2))
                .andExpect(status().isOk());
    }

    @Test
    void followUpPreventsDuplicatePerOriginVisitAndSupportsOutreach() throws Exception {
        String doctorToken = loginAndGetToken("doctor1", "doctor123");
        String nurseToken = loginAndGetToken("nurse1", "nurse123");

        // Visit 1 already has a follow-up in DataInitializer -> creating another must fail 409
        String duplicateFollowUp = """
                {
                  "originVisitId": 5,
                  "scheduledDate": "%s",
                  "reason": "Duplicate test"
                }
                """.formatted(LocalDate.now().plusDays(7));

        mockMvc.perform(post("/follow-ups")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(duplicateFollowUp))
                .andExpect(status().isConflict());

        // Nurse records outreach attempt on follow-up #1
        String outreachPayload = """
                {
                  "channel": "PHONE_CALL",
                  "outcome": "REACHED_CONFIRMED",
                  "notes": "Patient confirmed visiting tomorrow morning."
                }
                """;
        mockMvc.perform(post("/follow-ups/1/outreach")
                        .header("Authorization", "Bearer " + nurseToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(outreachPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outreachAttempts", not(empty())));
    }

    @Test
    void investigationLifecycleFromDoctorRequestToNurseResultToDoctorReview() throws Exception {
        String doctorToken = loginAndGetToken("doctor1", "doctor123");
        String nurseToken = loginAndGetToken("nurse1", "nurse123");

        String createReq = """
                {
                  "visitId": 1,
                  "testName": "Serum Creatinine",
                  "category": "Biochemistry",
                  "labSource": "PHC_LAB",
                  "requestNotes": "Baseline renal check"
                }
                """;

        MvcResult created = mockMvc.perform(post("/investigations")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createReq))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REQUESTED"))
                .andReturn();

        long invId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        String resultPayload = """
                {
                  "resultValue": "0.9 mg/dL",
                  "referenceRange": "0.6 - 1.2 mg/dL",
                  "interpretationFlag": "NORMAL"
                }
                """;

        mockMvc.perform(put("/investigations/" + invId + "/result")
                        .header("Authorization", "Bearer " + nurseToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(resultPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESULT_RECORDED"));

        mockMvc.perform(put("/investigations/" + invId + "/review")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"doctorReviewNotes\":\"Within normal limits.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REVIEWED"));
    }
}
