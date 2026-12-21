package br.com.shiroshima.backend.configs;

import java.net.URI;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import lombok.RequiredArgsConstructor;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.http.apache.ApacheHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;

/** S3 client pointed at Cloudflare R2, which speaks the S3 API. */
@Configuration
@EnableConfigurationProperties(CloudflareProperties.class)
@RequiredArgsConstructor
public class CloudflareR2Config {

    private final CloudflareProperties cloudflareProperties;

    @Bean(destroyMethod = "close")
    public S3Client s3Client() {
        S3Configuration serviceConfig = S3Configuration.builder()
                // R2 takes the bucket in the path (https://<account>.r2.cloudflarestorage.com/<bucket>/<key>)
                .pathStyleAccessEnabled(true)
                // R2 does not take the AWS4 chunked upload
                .chunkedEncodingEnabled(false)
                .build();

        return S3Client.builder()
                .httpClientBuilder(ApacheHttpClient.builder())
                // R2 has no regions; the SDK needs one, and R2 asks for "auto"
                .region(Region.of("auto"))
                .endpointOverride(URI.create(cloudflareProperties.getEndpoint()))
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(
                        cloudflareProperties.getAccessKey(), cloudflareProperties.getSecretKey())))
                // Since SDK 2.30 every request carries extra checksums that R2 may refuse: send them only when the
                // operation requires them, as Cloudflare's R2 documentation advises.
                .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
                .serviceConfiguration(serviceConfig)
                .build();
    }
}
