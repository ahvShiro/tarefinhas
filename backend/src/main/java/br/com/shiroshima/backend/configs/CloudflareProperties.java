package br.com.shiroshima.backend.configs;

import org.springframework.boot.context.properties.ConfigurationProperties;

import lombok.Getter;
import lombok.Setter;

/**
 * Access to Cloudflare R2 ({@code cloudflare.r2.*} in application.properties, values from .env). No {@code toString}
 * (no Lombok {@code @Data}), so the secret key never ends up in a log.
 */
@Getter
@Setter
@ConfigurationProperties(prefix = "cloudflare.r2")
public class CloudflareProperties {

    /** https://<account id>.r2.cloudflarestorage.com */
    private String endpoint;
    private String accessKey;
    private String secretKey;
    /** Bucket of the profile photos. Private: the photos are served by the API, which checks the token. */
    private String profilePhotosBucket;
    /** Bucket of the step photos. Private: the photos are served by the API, which checks the token. */
    private String attachmentsBucket;
}
