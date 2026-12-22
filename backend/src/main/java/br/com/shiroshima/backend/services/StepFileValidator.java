package br.com.shiroshima.backend.services;

import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Predicate;

import org.springframework.stereotype.Component;

import br.com.shiroshima.backend.exceptions.BusinessException;

/**
 * Checks a document attached to a step (PDF, plain text, Office, OpenDocument; no audio or video, and images go
 * as photos), without trusting the client: the type comes from the extension, from a
 * fixed list (the Content-Type the browser sent is ignored), and the first bytes must match it. Nothing that runs code
 * when opened (HTML, SVG, scripts, programs) is in the list. Office and OpenDocument files are zips: only their list of
 * entries is read (the central directory, nothing is decompressed, so a "zip bomb" costs nothing), to refuse another
 * type in disguise and files with macros. Same list as the frontend ({@code FILE_EXTENSIONS} in stepAttachment.ts).
 */
@Component
public class StepFileValidator {

    public static final String FIELD = "file";
    public static final int MAX_NAME_LENGTH = 120;
    private static final String CONTENT_MESSAGE = "O conteúdo do arquivo não bate com o tipo dele.";
    private static final int MAX_ZIP_ENTRIES = 10_000;

    /** A file that passed: its cleaned name and the type it is saved and served with. */
    public record ValidFile(String name, String contentType) {
    }

    private record FileType(String contentType, Predicate<byte[]> check) {
    }

    private static final Map<String, FileType> TYPES = Map.ofEntries(
            Map.entry("pdf", new FileType("application/pdf", bytes -> startsWith(bytes, "%PDF-", 0))),
            Map.entry("txt", new FileType("text/plain; charset=utf-8", StepFileValidator::isText)),
            Map.entry("md", new FileType("text/markdown; charset=utf-8", StepFileValidator::isText)),
            Map.entry("csv", new FileType("text/csv; charset=utf-8", StepFileValidator::isText)),
            Map.entry("docx", new FileType(
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document", isOoxml("word/document.xml"))),
            Map.entry("xlsx", new FileType(
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", isOoxml("xl/workbook.xml"))),
            Map.entry("pptx", new FileType(
                    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                    isOoxml("ppt/presentation.xml"))),
            Map.entry("odt", odf("application/vnd.oasis.opendocument.text")),
            Map.entry("ods", odf("application/vnd.oasis.opendocument.spreadsheet")),
            Map.entry("odp", odf("application/vnd.oasis.opendocument.presentation")));

    public ValidFile validate(String originalName, byte[] bytes) {
        String name = cleanName(originalName == null ? "" : originalName);
        FileType type = TYPES.get(extensionOf(name));
        if (name.isEmpty() || type == null) {
            throw new BusinessException(FIELD,
                    "Esse tipo de arquivo não é aceito. Use PDF, texto, documento, planilha ou apresentação.");
        }
        if (bytes.length == 0) throw new BusinessException(FIELD, "O arquivo está vazio.");
        if (!type.check().test(bytes)) throw new BusinessException(FIELD, CONTENT_MESSAGE);
        return new ValidFile(name, type.contentType());
    }

    /** The name without folders or control characters, and at most {@value #MAX_NAME_LENGTH} (the extension kept). */
    static String cleanName(String raw) {
        String base = raw.substring(Math.max(raw.lastIndexOf('/'), raw.lastIndexOf('\\')) + 1);
        String cleaned = base.replaceAll("[\\u0000-\\u001f\\u007f<>:\"|?*]", "").strip();
        if (cleaned.length() <= MAX_NAME_LENGTH) return cleaned;
        int dot = cleaned.lastIndexOf('.');
        String extension = dot > 0 ? cleaned.substring(dot) : "";
        return cleaned.substring(0, MAX_NAME_LENGTH - extension.length()) + extension;
    }

    private static String extensionOf(String name) {
        int dot = name.lastIndexOf('.');
        return dot > 0 ? name.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
    }

    private static boolean startsWith(byte[] bytes, String text, int offset) {
        byte[] expected = text.getBytes(StandardCharsets.ISO_8859_1);
        if (bytes.length < offset + expected.length) return false;
        for (int i = 0; i < expected.length; i++) {
            if (bytes[offset + i] != expected[i]) return false;
        }
        return true;
    }

    /** Plain text: valid UTF-8 and no NUL byte (a binary file renamed to .txt is refused). */
    private static boolean isText(byte[] bytes) {
        for (byte value : bytes) {
            if (value == 0) return false;
        }
        try {
            StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes));
            return true;
        } catch (CharacterCodingException exception) {
            return false;
        }
    }

    /** Word, Excel or PowerPoint: a zip with the parts of its own kind and without a macro project. */
    private static Predicate<byte[]> isOoxml(String mainPart) {
        return bytes -> {
            List<String> entries = zipEntries(bytes);
            if (entries == null) return false;
            refuseMacros(entries, "vbaproject.bin");
            return entries.contains("[Content_Types].xml") && entries.contains(mainPart);
        };
    }

    /**
     * OpenDocument: a zip whose first entry is "mimetype", stored without compression, holding the type (as the
     * standard asks), and without macros (Basic or Scripts folders).
     */
    private static FileType odf(String contentType) {
        return new FileType(contentType, bytes -> {
            List<String> entries = zipEntries(bytes);
            if (entries == null) return false;
            refuseMacros(entries, "basic/", "scripts/");
            // First local header: method at 8 (0 = stored), name length at 26, extra length at 28, name at 30.
            if (bytes.length < 30 || u16(bytes, 8) != 0 || u16(bytes, 26) != "mimetype".length()) return false;
            return startsWith(bytes, "mimetype", 30) && startsWith(bytes, contentType, 38 + u16(bytes, 28));
        });
    }

    private static void refuseMacros(List<String> entries, String... markers) {
        for (String entry : entries) {
            String lower = entry.toLowerCase(Locale.ROOT);
            for (String marker : markers) {
                if (lower.endsWith(marker) || lower.startsWith(marker) || lower.contains("/" + marker)) {
                    throw new BusinessException(FIELD, "Arquivos com macros não são aceitos.");
                }
            }
        }
    }

    /**
     * The names of the entries of a zip, read from its central directory (nothing is decompressed). Null when the
     * bytes are not a well-formed zip (or a ZIP64, which a file of a few MB never needs).
     */
    static List<String> zipEntries(byte[] bytes) {
        if (!startsWith(bytes, "PK\u0003\u0004", 0)) return null;
        int end = findEndOfCentralDirectory(bytes);
        if (end < 0) return null;
        int count = u16(bytes, end + 10);
        long size = u32(bytes, end + 12);
        long offset = u32(bytes, end + 16);
        if (count > MAX_ZIP_ENTRIES || offset + size > end) return null;

        List<String> names = new ArrayList<>(count);
        int position = (int) offset;
        for (int i = 0; i < count; i++) {
            if (position + 46 > end || u32(bytes, position) != 0x02014b50L) return null;
            int nameLength = u16(bytes, position + 28);
            int extraLength = u16(bytes, position + 30);
            int commentLength = u16(bytes, position + 32);
            if (position + 46 + nameLength > end) return null;
            names.add(new String(bytes, position + 46, nameLength, StandardCharsets.UTF_8));
            position += 46 + nameLength + extraLength + commentLength;
        }
        return names;
    }

    /** The end-of-central-directory record is in the last 22 bytes plus a comment of up to 64 KB. */
    private static int findEndOfCentralDirectory(byte[] bytes) {
        int last = bytes.length - 22;
        int first = Math.max(0, last - 0xffff);
        for (int position = last; position >= first; position--) {
            if (u32(bytes, position) == 0x06054b50L) return position;
        }
        return -1;
    }

    private static int u16(byte[] bytes, int position) {
        return (bytes[position] & 0xff) | (bytes[position + 1] & 0xff) << 8;
    }

    private static long u32(byte[] bytes, int position) {
        return (u16(bytes, position) | (long) u16(bytes, position + 2) << 16) & 0xffffffffL;
    }
}
