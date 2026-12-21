package br.com.shiroshima.backend.repositories;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import br.com.shiroshima.backend.configs.CloudflareProperties;
import br.com.shiroshima.backend.exceptions.StorageUnavailableException;
import lombok.RequiredArgsConstructor;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

/** Profile photos in the private R2 bucket {@code cloudflare.r2.profile-photos-bucket}, as {@code <user id>.jpg}. */
@Repository
@RequiredArgsConstructor
public class R2ProfilePhotoStorage implements ProfilePhotoStorage {

    private static final String CONTENT_TYPE = "image/jpeg";

    private final S3Client s3Client;
    private final CloudflareProperties cloudflareProperties;

    @Override
    public void save(UUID userId, byte[] jpeg) {
        PutObjectRequest request = PutObjectRequest.builder()
                .bucket(bucket())
                .key(keyOf(userId))
                .contentType(CONTENT_TYPE)
                .build();
        try {
            s3Client.putObject(request, RequestBody.fromBytes(jpeg));
        } catch (SdkException exception) {
            throw new StorageUnavailableException(exception);
        }
    }

    @Override
    public Optional<byte[]> load(UUID userId) {
        GetObjectRequest request = GetObjectRequest.builder().bucket(bucket()).key(keyOf(userId)).build();
        try {
            return Optional.of(s3Client.getObjectAsBytes(request).asByteArray());
        } catch (NoSuchKeyException exception) {
            return Optional.empty();
        } catch (SdkException exception) {
            throw new StorageUnavailableException(exception);
        }
    }

    @Override
    public void delete(UUID userId) {
        DeleteObjectRequest request = DeleteObjectRequest.builder().bucket(bucket()).key(keyOf(userId)).build();
        try {
            s3Client.deleteObject(request);
        } catch (SdkException exception) {
            throw new StorageUnavailableException(exception);
        }
    }

    private String bucket() {
        return cloudflareProperties.getProfilePhotosBucket();
    }

    private static String keyOf(UUID userId) {
        return userId + ".jpg";
    }
}
