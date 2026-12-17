package com.swetha.phc_ai_companion.dto;

import java.util.List;

public record DashboardOverviewResponse(
        long totalPatients,
        long totalDoctors,
        long totalNurses,
        long todaysAppointments,
        long pendingFollowUps,
        long overdueFollowUps,
        long pendingInvestigations,
        long patientsSeenToday,
        long recentVisits,
        long aiSummariesGenerated,
        List<ActivityItem> recentActivity,
        List<ChartPoint> patientsThisWeek,
        List<ChartPoint> commonDiseases,
        List<ChartPoint> ageDistribution,
        List<ChartPoint> genderDistribution,
        List<ChartPoint> monthlyVisits
) {
    public record ActivityItem(
            String title,
            String subtitle,
            String status,
            String timestamp
    ) {}

    public record ChartPoint(
            String label,
            long value
    ) {}
}
