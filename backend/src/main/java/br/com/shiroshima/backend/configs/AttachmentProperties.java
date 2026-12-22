package br.com.shiroshima.backend.configs;

import java.time.Duration;
import java.time.Instant;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * attachments.*: a deleted step photo or file keeps its bytes for retention (7 days); AttachmentCleanupService looks
 * for the ones to remove every cleanupInterval. Both can be short to test (environment variables).
 */
@ConfigurationProperties("attachments")
public record AttachmentProperties(Duration retention, Duration cleanupInterval) {

    /** Photos and files deleted before this time lose their bytes. */
    public Instant cutoff(Instant now) {
        return now.minus(retention);
    }
}
