package br.com.shiroshima.backend.exceptions;

/** The file storage (Cloudflare R2) did not answer or refused the request (503). The cause is kept for the log. */
public class StorageUnavailableException extends RuntimeException {

    public StorageUnavailableException(Throwable cause) {
        super("O armazenamento de fotos não respondeu. Tente de novo em instantes.", cause);
    }
}
