package br.com.shiroshima.backend.configs;

import java.io.IOException;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import br.com.shiroshima.backend.repositories.UserRepository;
import br.com.shiroshima.backend.services.TokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

/** Reads the token cookie ({@link AuthCookies}) and signs the request in as the token's user. */
@Component
@RequiredArgsConstructor
public class SecurityFilter extends OncePerRequestFilter {

    private final TokenService tokenService;
    private final UserRepository userRepository;
    private final AuthCookies authCookies;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String token = authCookies.readToken(request);
        if (token != null) {
            // A token issued before the last password change does not count: the request goes on signed out (401).
            tokenService.validateToken(token)
                    .flatMap(claims -> userRepository.findByEmail(claims.email())
                            .filter(user -> user.acceptsTokenIssuedAt(claims.issuedAt())))
                    .ifPresent(user -> SecurityContextHolder.getContext().setAuthentication(
                            new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities())));
        }
        filterChain.doFilter(request, response);
    }

}
