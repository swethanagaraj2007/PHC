package com.swetha.phc_ai_companion.repository;

import com.swetha.phc_ai_companion.entity.Account;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, Long> {
    Optional<Account> findByUsernameIgnoreCase(String username);
    Optional<Account> findByEmailIgnoreCase(String email);
    long countByRoleIgnoreCase(String role);
}
