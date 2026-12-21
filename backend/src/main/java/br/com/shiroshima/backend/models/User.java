package br.com.shiroshima.backend.models;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Account owner. One person per account; every MainTask belongs to one user. */
@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@EqualsAndHashCode(of = "id")
public class User implements UserDetails {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String name;

    /** Stored trimmed and in lower case. Used as the login. */
    @Column(nullable = false, unique = true)
    private String email;

    /** BCrypt hash. */
    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private Instant createdAt;

    /**
     * Last password change, or null if it never changed. A token issued before it is refused (SecurityFilter), so
     * changing the password signs the account out of every other device.
     */
    private Instant passwordChangedAt;

    /**
     * When the profile photo last changed, or null when there is none (the default cat). The photo itself is in the
     * photo storage (R2), not in the database; this time versions its address, so browsers cache it until it changes.
     */
    private Instant photoUpdatedAt;

    /** True when a token issued at this time still counts. The token time has whole seconds only. */
    public boolean acceptsTokenIssuedAt(Instant issuedAt) {
        if (passwordChangedAt == null) return true;
        return issuedAt != null && !issuedAt.isBefore(passwordChangedAt.truncatedTo(ChronoUnit.SECONDS));
    }

    /** No roles: every signed-in user has the same access. */
    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of();
    }

    @Override
    public String getUsername() {
        return email;
    }
}
