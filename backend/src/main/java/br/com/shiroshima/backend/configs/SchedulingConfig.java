package br.com.shiroshima.backend.configs;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Turns on the scheduled jobs: removing deleted accounts after the grace period (AccountPurgeService) and the bytes of
 * deleted step photos and files (AttachmentCleanupService).
 */
@Configuration
@EnableScheduling
@EnableConfigurationProperties({ AccountDeletionProperties.class, AttachmentProperties.class })
public class SchedulingConfig {
}
