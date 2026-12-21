package br.com.shiroshima.backend.configs;

import java.time.Duration;
import java.time.Instant;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * account.deletion.*: a deleted account can be restored for gracePeriod (7 days); AccountPurgeService looks for the
 * ones to remove for good every purgeInterval. Both can be short to test (environment variables).
 */
@ConfigurationProperties("account.deletion")
public record AccountDeletionProperties(Duration gracePeriod, Duration purgeInterval) {

    /** Accounts deleted after this time can still be restored; the others are removed for good. */
    public Instant cutoff(Instant now) {
        return now.minus(gracePeriod);
    }

    /** When an account deleted at this time is removed for good. */
    public Instant purgeAt(Instant deletedAt) {
        return deletedAt.plus(gracePeriod);
    }
}
