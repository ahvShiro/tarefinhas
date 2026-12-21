package br.com.shiroshima.backend.services;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Optional;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.shiroshima.backend.configs.AccountDeletionProperties;
import br.com.shiroshima.backend.dtos.ChangePasswordRequest;
import br.com.shiroshima.backend.dtos.DeleteAccountRequest;
import br.com.shiroshima.backend.dtos.SignInRequest;
import br.com.shiroshima.backend.dtos.SignUpRequest;
import br.com.shiroshima.backend.dtos.UserResponse;
import br.com.shiroshima.backend.exceptions.AccountPendingDeletionException;
import br.com.shiroshima.backend.exceptions.BusinessException;
import br.com.shiroshima.backend.exceptions.ConflictException;
import br.com.shiroshima.backend.models.User;
import br.com.shiroshima.backend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthService {

    /** The app is for people in Brazil: the day an account is removed is shown in Brasília time. */
    private static final ZoneId DISPLAY_ZONE = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter DISPLAY_DATE = DateTimeFormatter.ofPattern("dd/MM");

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final UserService userService;
    private final AccountDeletionProperties accountDeletion;

    /** The person who came in and the token for the cookie. The token never goes in a response body. */
    public record SignedIn(UserResponse user, String token) {
    }

    /**
     * Throws BadCredentialsException (401) on a wrong e-mail or password. The right password of a deleted account that
     * can still be restored is a 409 (AccountPendingDeletionException) instead: only who knows the password learns
     * that the account is waiting to be removed.
     */
    public SignedIn signIn(SignInRequest request) {
        String email = normalizeEmail(request.email());
        try {
            var credentials = new UsernamePasswordAuthenticationToken(email, request.password());
            User user = (User) authenticationManager.authenticate(credentials).getPrincipal();
            return signedIn(user);
        } catch (BadCredentialsException exception) {
            User deleted = findRestorable(email, request.password()).orElseThrow(() -> exception);
            String day = DISPLAY_DATE.format(accountDeletion.purgeAt(deleted.getDeletedAt()).atZone(DISPLAY_ZONE));
            throw new AccountPendingDeletionException("Esta conta foi excluída e será apagada de vez em " + day
                    + ". Para continuar usando, recupere a conta.");
        }
    }

    /**
     * Takes back a deleted account in the grace period and signs the person in. An account that is not deleted just
     * signs in (a second click on "Recuperar conta" works too). A wrong password is the same 401 as sign-in.
     */
    @Transactional
    public SignedIn restoreAccount(SignInRequest request) {
        String email = normalizeEmail(request.email());
        var deleted = findRestorable(email, request.password());
        if (deleted.isEmpty()) return signIn(request);

        User user = deleted.get();
        if (userRepository.restore(user.getId(), accountDeletion.cutoff(Instant.now())) == 0) {
            // The grace period ended between the two queries: the account is gone.
            throw new BadCredentialsException("Account removed");
        }
        user.setDeletedAt(null);
        // The new token is issued after sessionsRevokedAt, so only this browser comes back signed in.
        return signedIn(user);
    }

    /**
     * Deletes the signed-in account after checking its e-mail and password. Every session ends now (the account is
     * hidden from the token check, and sessionsRevokedAt keeps old tokens out if it is restored). Tasks, steps and
     * photo stay as they are for the grace period; then AccountPurgeService removes them.
     * A wrong password is a 400 on its field, not a 401: the app treats a 401 as an expired session.
     */
    @Transactional
    public void deleteAccount(DeleteAccountRequest request) {
        User user = userService.fetchAuthenticatedUser();
        if (!normalizeEmail(request.email()).equals(user.getEmail())) {
            throw new BusinessException("email", "Escreva o e-mail desta conta.");
        }
        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new BusinessException("password", "Senha incorreta.");
        }
        Instant now = Instant.now();
        user.setDeletedAt(now);
        user.setSessionsRevokedAt(now);
        // The user comes from the security context, outside this transaction: save merges the change.
        userRepository.save(user);
    }

    /** Creates the account and signs the person in right away. */
    @Transactional
    public SignedIn signUp(SignUpRequest request) {
        if (!request.password().equals(request.passwordConfirmation())) {
            throw new BusinessException("passwordConfirmation",
                    "As senhas não são iguais. Digite a mesma senha nos 2 campos.");
        }
        String email = normalizeEmail(request.email());
        // A deleted account keeps its e-mail until it is removed for good (it can still be restored).
        if (userRepository.existsByEmailIncludingDeleted(email)) {
            throw new ConflictException("email", "Já existe uma conta com este e-mail.");
        }

        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setCreatedAt(Instant.now());
        userRepository.save(user);

        return signedIn(user);
    }

    /**
     * Changes the signed-in person's password and returns a new token for this browser's cookie. Saving the change
     * time makes every older token invalid (User.acceptsTokenIssuedAt), so other devices are signed out.
     * A wrong current password is a 400 on its field, not a 401: the app treats a 401 as an expired session.
     */
    @Transactional
    public String changePassword(ChangePasswordRequest request) {
        User user = userService.fetchAuthenticatedUser();
        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new BusinessException("currentPassword", "Senha atual incorreta.");
        }
        if (!request.newPassword().equals(request.newPasswordConfirmation())) {
            throw new BusinessException("newPasswordConfirmation",
                    "As senhas não são iguais. Digite a mesma senha nos 2 campos.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new BusinessException("newPassword", "A nova senha precisa ser diferente da atual.");
        }
        user.setPassword(passwordEncoder.encode(request.newPassword()));
        user.setPasswordChangedAt(Instant.now());
        // The user comes from the security context, outside this transaction: save merges the change.
        return tokenService.generateToken(userRepository.save(user));
    }

    /** The deleted account with this e-mail and password that can still be restored. */
    private Optional<User> findRestorable(String email, String password) {
        return userRepository.findRestorableByEmail(email, accountDeletion.cutoff(Instant.now()))
                .filter(user -> passwordEncoder.matches(password, user.getPassword()));
    }

    private SignedIn signedIn(User user) {
        return new SignedIn(UserResponse.from(user), tokenService.generateToken(user));
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
