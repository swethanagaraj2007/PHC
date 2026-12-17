package com.swetha.phc_ai_companion.service;

import com.swetha.phc_ai_companion.dto.AuthResponse;
import com.swetha.phc_ai_companion.entity.Account;
import com.swetha.phc_ai_companion.repository.AccountRepository;
import com.swetha.phc_ai_companion.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class AccountService {
    private static final Logger logger = LoggerFactory.getLogger(AccountService.class);
    private static final Set<String> ALLOWED_ROLES = Set.of("ADMIN", "DOCTOR", "NURSE");

    private final AccountRepository accountRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    public AccountService(AccountRepository accountRepository,
                          JwtService jwtService,
                          PasswordEncoder passwordEncoder) {
        this.accountRepository = accountRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Account saveUser(Account account) {
        if (account.getUsername() == null || account.getUsername().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username is required");
        }
        if (account.getEmail() == null || account.getEmail().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is required");
        }
        if (account.getPassword() == null || account.getPassword().length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters");
        }

        String normalizedRole = (account.getRole() == null || account.getRole().isBlank())
                ? "NURSE"
                : account.getRole().trim().toUpperCase(Locale.ENGLISH);
        if (!ALLOWED_ROLES.contains(normalizedRole)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Role must be ADMIN, DOCTOR, or NURSE");
        }

        if (accountRepository.findByUsernameIgnoreCase(account.getUsername().trim()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already exists");
        }
        if (accountRepository.findByEmailIgnoreCase(account.getEmail().trim()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already exists");
        }

        account.setUsername(account.getUsername().trim());
        account.setEmail(account.getEmail().trim());
        account.setRole(normalizedRole);
        account.setPassword(passwordEncoder.encode(account.getPassword()));
        logger.info("Creating account '{}' with role {}", account.getUsername(), normalizedRole);
        return accountRepository.save(account);
    }

    public List<Account> getAllUsers() {
        return accountRepository.findAll();
    }

    @Transactional
    public void deleteUser(Long id, String currentUsername) {
        Account target = accountRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        if (target.getUsername().equalsIgnoreCase(currentUsername)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You cannot delete your own active account");
        }
        if ("ADMIN".equalsIgnoreCase(target.getRole()) && accountRepository.countByRoleIgnoreCase("ADMIN") <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete the last remaining ADMIN account");
        }
        accountRepository.delete(target);
    }

    public AuthResponse login(String username, String password) {
        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username and password are required");
        }
        Account account = accountRepository.findByUsernameIgnoreCase(username.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid username or password"));

        if (!passwordEncoder.matches(password, account.getPassword())) {
            logger.warn("Login failed: invalid password for username {}", username);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid username or password");
        }
        logger.info("Login successful for username: {}", account.getUsername());
        return new AuthResponse(
                jwtService.generateToken(account.getUsername(), account.getRole()),
                account.getUsername(),
                account.getRole()
        );
    }
}
