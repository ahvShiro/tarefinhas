package br.com.shiroshima.backend.controllers;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.shiroshima.backend.configs.AuthCookies;
import br.com.shiroshima.backend.dtos.ChangePasswordRequest;
import br.com.shiroshima.backend.dtos.UpdateUserRequest;
import br.com.shiroshima.backend.dtos.UserResponse;
import br.com.shiroshima.backend.services.AuthService;
import br.com.shiroshima.backend.services.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final AuthService authService;
    private final AuthCookies authCookies;

    @GetMapping("/me")
    public UserResponse getCurrentUser() {
        return userService.getCurrentUser();
    }

    @PutMapping("/me")
    public UserResponse updateCurrentUser(@Valid @RequestBody UpdateUserRequest request) {
        return userService.updateCurrentUser(request);
    }

    /** 204 with a new token cookie: this browser stays signed in, other devices are signed out. */
    @PutMapping("/me/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        String token = authService.changePassword(request);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, authCookies.tokenCookie(token).toString())
                .build();
    }
}
