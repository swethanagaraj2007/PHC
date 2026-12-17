package com.swetha.phc_ai_companion.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "follow_up_outreaches",
    indexes = {
        @Index(name = "idx_outreach_followup", columnList = "follow_up_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
public class FollowUpOutreach {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "follow_up_id", nullable = false)
    @NotNull
    private FollowUp followUp;

    @Column(nullable = false)
    private LocalDateTime attemptTime = LocalDateTime.now();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private OutreachChannel channel = OutreachChannel.PHONE_CALL;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private OutreachOutcome outcome = OutreachOutcome.REACHED_CONFIRMED;

    @Size(max = 500)
    @Column(length = 500)
    private String notes;

    @Size(max = 60)
    @Column(nullable = false, length = 60)
    private String recordedBy;
}
