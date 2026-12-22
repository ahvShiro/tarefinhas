package br.com.shiroshima.backend.models;

import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** What a step attachment is. JSON: "text", "photo", "file", as in the frontend. Only texts are saved by the API yet. */
public enum AttachmentKind {
    TEXT,
    PHOTO,
    FILE;

    @JsonValue
    public String json() {
        return name().toLowerCase(Locale.ROOT);
    }

    @JsonCreator
    public static AttachmentKind fromJson(String value) {
        for (AttachmentKind kind : values()) {
            if (kind.json().equals(value)) return kind;
        }
        throw new IllegalArgumentException("Unknown attachment kind: " + value);
    }
}
