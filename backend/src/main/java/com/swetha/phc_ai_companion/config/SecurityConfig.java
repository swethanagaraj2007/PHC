package com.swetha.phc_ai_companion.config;

import com.swetha.phc_ai_companion.security.CustomUserDetailsService;
import com.swetha.phc_ai_companion.security.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {
    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final CustomUserDetailsService customUserDetailsService;

    @Value("${phc.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000}")
    private String allowedOrigins;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter,
                          CustomUserDetailsService customUserDetailsService) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.customUserDetailsService = customUserDetailsService;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authenticationProvider(authenticationProvider())
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, authEx) ->
                                res.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Authentication required"))
                        .accessDeniedHandler((req, res, accessEx) ->
                                res.sendError(HttpServletResponse.SC_FORBIDDEN, "Access denied for your role"))
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                        .requestMatchers(HttpMethod.POST, "/accounts/login").permitAll()

                        // Staff accounts: ADMIN only
                        .requestMatchers("/accounts/**").hasAuthority("ADMIN")

                        // Patient / Doctor / Appointment administration: ADMIN writes; all staff can read directory
                        .requestMatchers(HttpMethod.POST, "/patients/**", "/doctors/**", "/appointments/**").hasAuthority("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/patients/**", "/doctors/**", "/appointments/**").hasAuthority("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/patients/**", "/doctors/**", "/appointments/**").hasAuthority("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/dashboard/**", "/patients/**", "/doctors/**", "/appointments/**")
                        .hasAnyAuthority("ADMIN", "DOCTOR", "NURSE")

                        // Visit queues & consultations
                        .requestMatchers(HttpMethod.POST, "/visits/checkin").hasAuthority("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/visits/queue/today").hasAnyAuthority("ADMIN", "DOCTOR")
                        .requestMatchers(HttpMethod.GET, "/visits/queue/vitals-pending").hasAnyAuthority("NURSE", "ADMIN")
                        .requestMatchers(HttpMethod.GET, "/visits/queue/ready-for-doctor", "/visits/queue/in-consultation").hasAuthority("DOCTOR")
                        .requestMatchers(HttpMethod.GET, "/visits/**").hasAuthority("DOCTOR")
                        .requestMatchers(HttpMethod.POST, "/visits/**").hasAuthority("DOCTOR")
                        .requestMatchers(HttpMethod.PUT, "/visits/**").hasAuthority("DOCTOR")
                        .requestMatchers(HttpMethod.DELETE, "/visits/**").hasAuthority("DOCTOR")

                        // Vitals: NURSE records/updates/deletes; DOCTOR & NURSE can read
                        .requestMatchers(HttpMethod.GET, "/vitals/**").hasAnyAuthority("NURSE", "DOCTOR")
                        .requestMatchers(HttpMethod.POST, "/vitals/**").hasAuthority("NURSE")
                        .requestMatchers(HttpMethod.PUT, "/vitals/**").hasAuthority("NURSE")
                        .requestMatchers(HttpMethod.DELETE, "/vitals/**").hasAuthority("NURSE")

                        // Prescriptions, AI Summaries & Clinical Exports: DOCTOR only
                        .requestMatchers("/prescriptions/**").hasAuthority("DOCTOR")
                        .requestMatchers("/ai/**").hasAuthority("DOCTOR")
                        .requestMatchers("/exports/**").hasAuthority("DOCTOR")

                        // Follow-up lifecycle
                        .requestMatchers(HttpMethod.GET, "/follow-ups/**").hasAnyAuthority("ADMIN", "NURSE", "DOCTOR")
                        .requestMatchers(HttpMethod.POST, "/follow-ups/*/outreach").hasAnyAuthority("NURSE", "DOCTOR", "ADMIN")
                        .requestMatchers(HttpMethod.POST, "/follow-ups/*/confirm-return").hasAnyAuthority("ADMIN", "NURSE", "DOCTOR")
                        .requestMatchers(HttpMethod.POST, "/follow-ups").hasAuthority("DOCTOR")
                        .requestMatchers(HttpMethod.PUT, "/follow-ups/**").hasAuthority("DOCTOR")

                        // Investigations / Lab Records
                        .requestMatchers(HttpMethod.GET, "/investigations/**").hasAnyAuthority("DOCTOR", "NURSE")
                        .requestMatchers(HttpMethod.POST, "/investigations").hasAuthority("DOCTOR")
                        .requestMatchers(HttpMethod.PUT, "/investigations/*/result").hasAnyAuthority("NURSE", "DOCTOR")
                        .requestMatchers(HttpMethod.PUT, "/investigations/*/review").hasAuthority("DOCTOR")

                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider();
        provider.setUserDetailsService(customUserDetailsService);
        provider.setPasswordEncoder(passwordEncoder());
        return provider;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        for (String origin : allowedOrigins.split(",")) {
            String trimmed = origin.trim();
            if (!trimmed.isEmpty()) {
                configuration.addAllowedOriginPattern(trimmed);
            }
        }
        configuration.addAllowedHeader("*");
        configuration.addAllowedMethod("*");
        configuration.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
