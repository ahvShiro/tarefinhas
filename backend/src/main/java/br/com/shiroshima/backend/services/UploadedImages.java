package br.com.shiroshima.backend.services;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;

import br.com.shiroshima.backend.exceptions.BusinessException;
import net.coobird.thumbnailator.Thumbnails;
import net.coobird.thumbnailator.util.exif.ExifFilterUtils;
import net.coobird.thumbnailator.util.exif.ExifUtils;
import net.coobird.thumbnailator.util.exif.Orientation;

/**
 * Safe reading of an uploaded image, shared by the profile photo and the step photos. Nothing from the client is
 * trusted: the format is told by the first bytes (never by the name or the Content-Type), and the size is read from
 * the header before anything is decoded, so a "decompression bomb" is refused before it takes memory. What is written
 * back is always a new JPEG, without the original metadata (EXIF), which may hold where the photo was taken.
 */
final class UploadedImages {

    /** Read from the header before decoding. Covers 48 MP phone photos. */
    static final long MAX_PIXELS = 50_000_000L;

    static {
        // Inside the Spring Boot jar ImageIO may miss the WebP reader (TwelveMonkeys) unless asked to look again.
        ImageIO.scanForPlugins();
    }

    private UploadedImages() {
    }

    /** Decodes the image with a reader that already has the input, its size checked. */
    @FunctionalInterface
    interface Decoder<T> {
        T decode(ImageReader reader, String format) throws IOException;
    }

    /**
     * Opens the image, checks its format (one of {@code formats}, by the first bytes) and its size, and hands the
     * reader to {@code decoder}. Any error of a damaged or crafted file becomes a 400 on {@code field}.
     */
    static <T> T read(byte[] bytes, String field, Set<String> formats, String formatMessage, Decoder<T> decoder) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (input == null) throw new BusinessException(field, formatMessage);
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new BusinessException(field, formatMessage);
            ImageReader reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!formats.contains(format)) throw new BusinessException(field, formatMessage);
                reader.setInput(input, true, false); // keep the metadata: the EXIF orientation is there
                if ((long) reader.getWidth(0) * reader.getHeight(0) > MAX_PIXELS) {
                    throw new BusinessException(field,
                            "A imagem tem resolução alta demais. Use uma de até 50 megapixels.");
                }
                return decoder.decode(reader, format);
            } finally {
                reader.dispose();
            }
        } catch (BusinessException exception) {
            throw exception;
        } catch (IOException | RuntimeException exception) {
            // A damaged or crafted file: decoders throw many kinds of errors, all of them mean "cannot read".
            throw new BusinessException(field, "Não foi possível ler essa imagem. Tente outra.");
        }
    }

    /**
     * Phones save photos sideways and say how to turn them in the EXIF (only JPEG is read for it). Call after the
     * image was read: the reader has the metadata then.
     */
    static BufferedImage upright(BufferedImage image, ImageReader reader, String format) throws IOException {
        Orientation orientation = format.equals("jpeg") ? ExifUtils.getExifOrientation(reader, 0) : null;
        return orientation == null ? image : ExifFilterUtils.getFilterForOrientation(orientation).apply(image);
    }

    /** The image scaled down so its longer side is at most {@code maxSide}. A smaller image is kept as it is. */
    static BufferedImage fitWithin(BufferedImage image, int maxSide) throws IOException {
        if (Math.max(image.getWidth(), image.getHeight()) <= maxSide) return image;
        return Thumbnails.of(image).size(maxSide, maxSide).asBufferedImage();
    }

    /** JPEG has no transparency: a transparent PNG, WebP or GIF gets a white background instead of black. */
    static BufferedImage onWhite(BufferedImage image) {
        BufferedImage rgb = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = rgb.createGraphics();
        try {
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, rgb.getWidth(), rgb.getHeight());
            graphics.drawImage(image, 0, 0, null);
        } finally {
            graphics.dispose();
        }
        return rgb;
    }

    static byte[] encodeJpeg(BufferedImage image, float quality) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ImageOutputStream output = ImageIO.createImageOutputStream(bytes)) {
            writer.setOutput(output);
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(quality);
            writer.write(null, new IIOImage(image, null, null), param);
        } finally {
            writer.dispose();
        }
        return bytes.toByteArray();
    }
}
