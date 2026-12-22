package br.com.shiroshima.backend.services;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.util.Set;
import java.util.concurrent.Semaphore;

import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;

import org.springframework.stereotype.Component;

import br.com.shiroshima.backend.exceptions.BusinessException;

/**
 * Turns an uploaded image into a step photo: upright, the longer side at most {@value #FULL_PX} px, and a thumbnail
 * of at most {@value #THUMBNAIL_PX} px for the gallery and the small previews. Both are new JPEGs, without the
 * original metadata. A GIF keeps only its first frame.
 *
 * <p>The image is scaled down while it is read (subsampling), to about {@value #DECODE_LONG_SIDE} px on the longer
 * side, so a 50-megapixel photo takes about 50 MB while it is processed. At most {@value #SLOTS} photos are processed
 * at the same time; the others wait, so many uploads at once do not run the server out of memory.
 */
@Component
public class StepPhotoProcessor {

    public static final String FIELD = "photo";
    public static final int FULL_PX = 2048;
    public static final int THUMBNAIL_PX = 480;
    private static final int DECODE_LONG_SIDE = 3072;
    private static final int SLOTS = 2;
    private static final Set<String> FORMATS = Set.of("jpeg", "png", "webp", "gif");
    private static final String FORMAT_MESSAGE = "Use uma imagem JPEG, PNG, GIF ou WebP.";
    private static final float JPEG_QUALITY = 0.82f;

    private final Semaphore slots = new Semaphore(SLOTS, true);

    /** The photo as saved, its thumbnail, and the size of the photo in pixels. */
    public record ProcessedPhoto(byte[] full, byte[] thumbnail, int width, int height) {
    }

    public ProcessedPhoto process(byte[] original) {
        try {
            slots.acquire();
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new BusinessException(FIELD, "Não foi possível enviar a foto. Tente de novo.");
        }
        try {
            return UploadedImages.read(original, FIELD, FORMATS, FORMAT_MESSAGE, StepPhotoProcessor::toPhoto);
        } finally {
            slots.release();
        }
    }

    private static ProcessedPhoto toPhoto(ImageReader reader, String format) throws IOException {
        int longSide = Math.max(reader.getWidth(0), reader.getHeight(0));
        ImageReadParam param = reader.getDefaultReadParam();
        int step = Math.max(1, longSide / DECODE_LONG_SIDE);
        param.setSourceSubsampling(step, step, 0, 0);
        BufferedImage decoded = reader.read(0, param);

        BufferedImage upright = UploadedImages.upright(decoded, reader, format);
        BufferedImage full = UploadedImages.onWhite(UploadedImages.fitWithin(upright, FULL_PX));
        BufferedImage thumbnail = UploadedImages.fitWithin(full, THUMBNAIL_PX);
        return new ProcessedPhoto(
                UploadedImages.encodeJpeg(full, JPEG_QUALITY),
                UploadedImages.encodeJpeg(thumbnail, JPEG_QUALITY),
                full.getWidth(),
                full.getHeight());
    }
}
