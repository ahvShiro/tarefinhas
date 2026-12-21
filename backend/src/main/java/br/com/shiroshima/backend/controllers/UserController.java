package br.com.shiroshima.backend.controllers;

import java.time.Duration;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import br.com.shiroshima.backend.configs.AuthCookies;
import br.com.shiroshima.backend.dtos.ChangePasswordRequest;
import br.com.shiroshima.backend.dtos.DeleteAccountRequest;
import br.com.shiroshima.backend.dtos.PreferencesResponse;
import br.com.shiroshima.backend.dtos.UpdatePreferencesRequest;
import br.com.shiroshima.backend.dtos.UpdateUserRequest;
import br.com.shiroshima.backend.dtos.UserResponse;
import br.com.shiroshima.backend.services.AuthService;
import br.com.shiroshima.backend.services.ProfilePhotoService;
import br.com.shiroshima.backend.services.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final AuthService authService;
    private final ProfilePhotoService profilePhotoService;
    private final AuthCookies authCookies;

    @GetMapping("/me")
    public UserResponse getCurrentUser() {
        return userService.getCurrentUser();
    }

    @PutMapping("/me")
    public UserResponse updateCurrentUser(@Valid @RequestBody UpdateUserRequest request) {
        return userService.updateCurrentUser(request);
    }

    /** Changes the preferences in the body; a missing field keeps its value. Answers with all the preferences. */
    @PatchMapping("/me/preferences")
    public PreferencesResponse updatePreferences(@Valid @RequestBody UpdatePreferencesRequest request) {
        return userService.updatePreferences(request);
    }

    /**
     * Deletes the account after checking its e-mail and password: 204 with the token cookie expired. The account can
     * be restored for the grace period (POST /auth/restore); then it is removed for good.
     */
    @DeleteMapping("/me")
    public ResponseEntity<Void> deleteAccount(@Valid @RequestBody DeleteAccountRequest request) {
        authService.deleteAccount(request);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, authCookies.clearedCookie().toString())
                .build();
    }

    /** 204 with a new token cookie: this browser stays signed in, other devices are signed out. */
    @PutMapping("/me/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        String token = authService.changePassword(request);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, authCookies.tokenCookie(token).toString())
                .build();
    }

    /** multipart/form-data with the image in "photo" (JPEG, PNG or WebP, up to 10 MB). Answers with the user. */
    @PutMapping(path = "/me/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserResponse uploadPhoto(@RequestPart("photo") MultipartFile photo) {
        return profilePhotoService.upload(photo);
    }

    /**
     * The photo as JPEG. The frontend asks for it as /users/me/photo?v=<photoUpdatedAt>: a new photo has a new
     * address, so the browser may keep this one for a year. "private": only this browser, never a shared cache.
     */
    @GetMapping("/me/photo")
    public ResponseEntity<byte[]> getPhoto() {
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable())
                .body(profilePhotoService.load());
    }

    @DeleteMapping("/me/photo")
    public ResponseEntity<Void> deletePhoto() {
        profilePhotoService.delete();
        return ResponseEntity.noContent().build();
    }
}
