package br.com.shiroshima.backend.models;

import java.util.Locale;

import br.com.shiroshima.backend.exceptions.BusinessException;

/** Which version of a step photo: the photo itself, or its thumbnail. In the address: ?size=full or ?size=thumb. */
public enum PhotoSize {
    FULL,
    THUMB;

    public static PhotoSize fromParam(String value) {
        for (PhotoSize size : values()) {
            if (size.name().toLowerCase(Locale.ROOT).equals(value)) return size;
        }
        throw new BusinessException("size", "Use size=full ou size=thumb.");
    }
}
