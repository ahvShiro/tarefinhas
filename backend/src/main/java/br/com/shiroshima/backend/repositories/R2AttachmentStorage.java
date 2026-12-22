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
import software.amazon.awssdk.services.s3.model.ListObjectsV2Request;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Object;

/**
 * Step attachments in the private R2 bucket {@code cloudflare.r2.attachments-bucket}. The bucket is never read by the
 * browser: the API serves photos and files after checking the token. Any R2 failure becomes a
 * StorageUnavailableException (503).
 */
@Repository
@RequiredArgsConstructor
public class R2AttachmentStorage implements AttachmentStorage {

    private final S3Client s3Client;
    private final CloudflareProperties cloudflareProperties;

    @Override
    public void save(String object, byte[] bytes, String contentType) {
        PutObjectRequest request = PutObjectRequest.builder()
                .bucket(bucket())
                .key(object)
                .contentType(contentType)
                .build();
        try {
            s3Client.putObject(request, RequestBody.fromBytes(bytes));
        } catch (SdkException exception) {
            throw new StorageUnavailableException(exception);
        }
    }

    @Override
    public Optional<byte[]> load(String object) {
        GetObjectRequest request = GetObjectRequest.builder().bucket(bucket()).key(object).build();
        try {
            return Optional.of(s3Client.getObjectAsBytes(request).asByteArray());
        } catch (NoSuchKeyException exception) {
            return Optional.empty();
        } catch (SdkException exception) {
            throw new StorageUnavailableException(exception);
        }
    }

    @Override
    public void delete(String object) {
        try {
            s3Client.deleteObject(DeleteObjectRequest.builder().bucket(bucket()).key(object).build());
        } catch (SdkException exception) {
            throw new StorageUnavailableException(exception);
        }
    }

    /**
     * Lists the user's folder page by page and removes each object, one request each: R2 and the batch delete of the
     * SDK disagree on checksums, and a person has few attachments.
     */
    @Override
    public void deleteAllOfUser(UUID userId) {
        ListObjectsV2Request request = ListObjectsV2Request.builder().bucket(bucket()).prefix(userId + "/").build();
        try {
            for (S3Object object : s3Client.listObjectsV2Paginator(request).contents()) {
                s3Client.deleteObject(DeleteObjectRequest.builder().bucket(bucket()).key(object.key()).build());
            }
        } catch (SdkException exception) {
            throw new StorageUnavailableException(exception);
        }
    }

    private String bucket() {
        return cloudflareProperties.getAttachmentsBucket();
    }
}
