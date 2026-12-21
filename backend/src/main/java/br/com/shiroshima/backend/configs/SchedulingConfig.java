package br.com.shiroshima.backend.configs;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Turns on the scheduled jobs. Today only one: removing deleted accounts after the grace period. */
@Configuration
@EnableScheduling
@EnableConfigurationProperties(AccountDeletionProperties.class)
public class SchedulingConfig {
}
