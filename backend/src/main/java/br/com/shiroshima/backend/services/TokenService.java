package br.com.shiroshima.backend.services;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;

import br.com.shiroshima.backend.models.User;

/** Signs and checks the JWT. The token subject is the user's e-mail. */
@Service
public class TokenService {

    @Value("${api.security.token.secret}")
    private String secret;

    @Value("${api.security.token.issuer:tarefinhas-backend}")
    private String issuer;

    @Value("${api.security.token.expiration.hours:24}")
    private int expirationHours;

    /** What a valid token says: whose it is and when it was issued (null in tokens made before iat was added). */
    public record TokenClaims(String email, Instant issuedAt) {
    }

    public String generateToken(User user) {
        Instant now = Instant.now();
        return JWT.create()
                .withIssuer(issuer)
                .withSubject(user.getEmail())
                // The issue time lets a password change refuse older tokens (User.acceptsTokenIssuedAt).
                .withIssuedAt(now)
                .withExpiresAt(now.plus(expirationHours, ChronoUnit.HOURS))
                .sign(Algorithm.HMAC256(secret));
    }

    /** The claims of the token, or empty when the token is invalid or expired. */
    public Optional<TokenClaims> validateToken(String token) {
        try {
            DecodedJWT decoded = JWT.require(Algorithm.HMAC256(secret))
                    .withIssuer(issuer)
                    .build()
                    .verify(token);
            return Optional.of(new TokenClaims(decoded.getSubject(), decoded.getIssuedAtAsInstant()));
        } catch (JWTVerificationException exception) {
            return Optional.empty();
        }
    }
}
