package com.swetha.phc_ai_companion.dto;

public record AuthResponse(
        String token,
        String username,
        String role
) {}
