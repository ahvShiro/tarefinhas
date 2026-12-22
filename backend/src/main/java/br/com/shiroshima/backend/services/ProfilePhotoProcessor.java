package br.com.shiroshima.backend.services;

import java.awt.Rectangle;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.util.Set;

import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;

import org.springframework.stereotype.Component;

import net.coobird.thumbnailator.Thumbnails;

/**
 * Turns an uploaded image into the profile photo: the centered square, upright, {@value #SIZE_PX} px, JPEG. The new
 * JPEG carries none of the original metadata (EXIF), which may hold where the photo was taken.
 *
 * <p>Only what is needed is decoded: the centered square, already scaled down while it is read (subsampling). So a
 * 48-megapixel phone photo takes a few MB of memory, not hundreds. Reading and its checks: {@link UploadedImages}.
 */
@Component
public class ProfilePhotoProcessor {

    public static final String FIELD = "photo";
    public static final int SIZE_PX = 512;
    private static final Set<String> FORMATS = Set.of("jpeg", "png", "webp");
    private static final String FORMAT_MESSAGE = "Use uma imagem JPEG, PNG ou WebP.";
    private static final float JPEG_QUALITY = 0.85f;

    public byte[] toProfilePhoto(byte[] original) {
        return UploadedImages.read(original, FIELD, FORMATS, FORMAT_MESSAGE, this::process);
    }

    private byte[] process(ImageReader reader, String format) throws IOException {
        BufferedImage square = UploadedImages.upright(decodeSquare(reader), reader, format);
        BufferedImage resized = Thumbnails.of(square).size(SIZE_PX, SIZE_PX).asBufferedImage();
        return UploadedImages.encodeJpeg(UploadedImages.onWhite(resized), JPEG_QUALITY);
    }

    /** A square turns into the same square, so the EXIF orientation can be applied after cutting it. */
    private static BufferedImage decodeSquare(ImageReader reader) throws IOException {
        int width = reader.getWidth(0);
        int height = reader.getHeight(0);
        int side = Math.min(width, height);
        ImageReadParam param = reader.getDefaultReadParam();
        param.setSourceRegion(new Rectangle((width - side) / 2, (height - side) / 2, side, side));
        // Read at about twice the final size: smaller than that loses quality in the resize.
        int step = Math.max(1, side / (SIZE_PX * 2));
        param.setSourceSubsampling(step, step, 0, 0);
        return reader.read(0, param);
    }
}
