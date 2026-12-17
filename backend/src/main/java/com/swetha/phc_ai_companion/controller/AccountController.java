package com.swetha.phc_ai_companion.controller;

import com.swetha.phc_ai_companion.dto.AuthResponse;
import com.swetha.phc_ai_companion.dto.LoginRequest;
import com.swetha.phc_ai_companion.entity.Account;
import com.swetha.phc_ai_companion.service.AccountService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/accounts")
public class AccountController {
    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @PostMapping
    public Account saveUser(@Valid @RequestBody Account user) {
        return accountService.saveUser(user);
    }

    @GetMapping
    public List<Account> getAllUsers() {
        return accountService.getAllUsers();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id, Authentication authentication) {
        accountService.deleteUser(id, authentication != null ? authentication.getName() : "");
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest loginRequest) {
        return accountService.login(loginRequest.getUsername(), loginRequest.getPassword());
    }
}
