package br.com.shiroshima.backend.services;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;

import org.springframework.stereotype.Component;

import br.com.shiroshima.backend.exceptions.BusinessException;
import net.coobird.thumbnailator.Thumbnails;
import net.coobird.thumbnailator.util.exif.ExifFilterUtils;
import net.coobird.thumbnailator.util.exif.ExifUtils;
import net.coobird.thumbnailator.util.exif.Orientation;

/**
 * Turns an uploaded image into the profile photo: the centered square, upright, {@value #SIZE_PX} px, JPEG. The new
 * JPEG carries none of the original metadata (EXIF), which may hold where the photo was taken.
 *
 * <p>Only what is needed is decoded: the centered square, already scaled down while it is read (subsampling). So a
 * 48-megapixel phone photo takes a few MB of memory, not hundreds. The format is told by the first bytes of the
 * file, never by its name or Content-Type.
 */
@Component
public class ProfilePhotoProcessor {

    public static final String FIELD = "photo";
    public static final int SIZE_PX = 512;
    /** Read from the header before decoding. Covers 48 MP phone photos; refuses "decompression bombs". */
    static final long MAX_PIXELS = 50_000_000L;
    private static final Set<String> FORMATS = Set.of("jpeg", "png", "webp");
    private static final float JPEG_QUALITY = 0.85f;

    static {
        // Inside the Spring Boot jar ImageIO may miss the WebP reader (TwelveMonkeys) unless asked to look again.
        ImageIO.scanForPlugins();
    }

    public byte[] toProfilePhoto(byte[] original) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(original))) {
            if (input == null) throw notAnImage();
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw notAnImage();
            ImageReader reader = readers.next();
            try {
                return process(reader, input);
            } finally {
                reader.dispose();
            }
        } catch (BusinessException exception) {
            throw exception;
        } catch (IOException | RuntimeException exception) {
            // A damaged or crafted file: decoders throw many kinds of errors, all of them mean "cannot read".
            throw new BusinessException(FIELD, "Não foi possível ler essa imagem. Tente outra.");
        }
    }

    private BufferedImage decodeSquare(ImageReader reader, ImageInputStream input, String format) throws IOException {
        reader.setInput(input, true, false); // keep the metadata: the EXIF orientation is there
        int width = reader.getWidth(0);
        int height = reader.getHeight(0);
        if ((long) width * height > MAX_PIXELS) {
            throw new BusinessException(FIELD, "A imagem tem resolução alta demais. Use uma de até 50 megapixels.");
        }

        int side = Math.min(width, height);
        ImageReadParam param = reader.getDefaultReadParam();
        param.setSourceRegion(new Rectangle((width - side) / 2, (height - side) / 2, side, side));
        // Read at about twice the final size: smaller than that loses quality in the resize below.
        int step = Math.max(1, side / (SIZE_PX * 2));
        param.setSourceSubsampling(step, step, 0, 0);
        BufferedImage square = reader.read(0, param);

        // Phones save photos sideways and say how to turn them in the EXIF. A square turns into the same square.
        Orientation orientation = format.equals("jpeg") ? ExifUtils.getExifOrientation(reader, 0) : null;
        return orientation == null ? square : ExifFilterUtils.getFilterForOrientation(orientation).apply(square);
    }

    private byte[] process(ImageReader reader, ImageInputStream input) throws IOException {
        String format = reader.getFormatName().toLowerCase(Locale.ROOT);
        if (!FORMATS.contains(format)) throw notAnImage();
        BufferedImage square = decodeSquare(reader, input, format);
        BufferedImage resized = Thumbnails.of(square).size(SIZE_PX, SIZE_PX).asBufferedImage();
        return encodeJpeg(onWhite(resized));
    }

    /** JPEG has no transparency: a transparent PNG or WebP gets a white background instead of black. */
    private static BufferedImage onWhite(BufferedImage image) {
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

    private static byte[] encodeJpeg(BufferedImage image) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ImageOutputStream output = ImageIO.createImageOutputStream(bytes)) {
            writer.setOutput(output);
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(JPEG_QUALITY);
            writer.write(null, new IIOImage(image, null, null), param);
        } finally {
            writer.dispose();
        }
        return bytes.toByteArray();
    }

    private static BusinessException notAnImage() {
        return new BusinessException(FIELD, "Use uma imagem JPEG, PNG ou WebP.");
    }
}
