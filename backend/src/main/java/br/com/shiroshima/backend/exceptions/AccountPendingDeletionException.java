package br.com.shiroshima.backend.exceptions;

/**
 * Sign-in with the right password into an account that was deleted and can still be restored (409, key
 * {@link #FIELD}). The frontend shows the message with a "Recuperar conta" button (POST /auth/restore).
 */
public class AccountPendingDeletionException extends ConflictException {

    public static final String FIELD = "accountDeletion";

    public AccountPendingDeletionException(String message) {
        super(FIELD, message);
    }
}
