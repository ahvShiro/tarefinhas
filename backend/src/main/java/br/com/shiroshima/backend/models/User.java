package br.com.shiroshima.backend.models;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.SQLRestriction;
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

/**
 * Account owner. One person per account; every MainTask belongs to one user. A deleted account (deletedAt) is hidden
 * from every query for a grace period, when the person can still restore it; then AccountPurgeService removes it.
 */
@Entity
@Table(name = "users")
@SQLRestriction("deleted_at is null")
@Getter
@Setter
@NoArgsConstructor
@EqualsAndHashCode(of = "id")
public class User implements UserDetails {

    // Limits of the preferences, the same as the frontend (models/preferences.ts).
    public static final int MIN_FOCUS_DAYS = 1;
    public static final int MAX_FOCUS_DAYS = 7;
    public static final int DEFAULT_FOCUS_DAYS = 1;
    public static final int MIN_DAY_START_HOUR = 0;
    public static final int MAX_DAY_START_HOUR = 12;
    public static final int DEFAULT_DAY_START_HOUR = 6;
    public static final int MIN_DAILY_GOAL = 1;
    public static final int MAX_DAILY_GOAL = 20;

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

    /**
     * When the account was deleted, or null. It stays restorable for a grace period (account.deletion.grace-period);
     * then the account, its tasks and its photo are removed for good. The native queries of UserRepository see it.
     */
    private Instant deletedAt;

    /**
     * Last time every session was ended (the account was deleted), or null. A token issued before it is refused, so a
     * restored account does not bring back the tokens of other devices.
     */
    private Instant sessionsRevokedAt;

    // Preferences (Perfil › Preferências, "Meta do dia", the photo suggestion and the profile cover). The defaults fill
    // the rows saved before these columns existed (ddl-auto=update).

    /** How many days "Em foco" shows when the overview opens. */
    @Column(nullable = false)
    @ColumnDefault("" + DEFAULT_FOCUS_DAYS)
    private int focusDays = DEFAULT_FOCUS_DAYS;

    /** The hour the day starts in "Em foco"; the hours before it fold into one row. */
    @Column(nullable = false)
    @ColumnDefault("" + DEFAULT_DAY_START_HOUR)
    private int dayStartHour = DEFAULT_DAY_START_HOUR;

    /** How many tasks the person wants to pick for each day, or null for no goal. */
    private Integer dailyGoal;

    /** True after "Não perguntar de novo" on the photo suggestion when a step is done. */
    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean photoPromptOff;

    /** Color of the profile cover, one of ColorPalette (lower case), or null for the app's own color. */
    @Column(length = 7)
    private String coverColor;

    /** True when a token issued at this time still counts. The token time has whole seconds only. */
    public boolean acceptsTokenIssuedAt(Instant issuedAt) {
        return issuedNotBefore(issuedAt, passwordChangedAt) && issuedNotBefore(issuedAt, sessionsRevokedAt);
    }

    private static boolean issuedNotBefore(Instant issuedAt, Instant limit) {
        if (limit == null) return true;
        return issuedAt != null && !issuedAt.isBefore(limit.truncatedTo(ChronoUnit.SECONDS));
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
