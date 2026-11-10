import AdmZip from "adm-zip";
import { inflateRawSync } from "node:zlib";
import { posix } from "node:path";
// Inspect metadata first. Large entries are never decompressed to produce a short listing excerpt.
export function summarizeUpload(file?: Express.Multer.File): string | null {
  if (!file) return null;
  const lines = [`${file.originalname} (${file.mimetype}, ${file.size} bytes)`];
  if (file.originalname.toLowerCase().endsWith(".zip")) {
    try {
      const entries = new AdmZip(file.buffer).getEntries().filter(
        (entry) =>
          !entry.isDirectory &&
          !entry.entryName
            .split("/")
            .slice(0, -1)
            .some((part) =>
              ["__MACOSX", "node_modules", ".git"].includes(part),
            ),
      );
      lines.push(`Archive contains ${entries.length} files.`);
      entries
        .slice(0, 80)
        .forEach((entry) =>
          lines.push(
            `${entry.entryName.slice(0, 200)} (${entry.header.size} bytes)`,
          ),
        );
      for (const names of [
        ["readme", "readme.md", "readme.txt"],
        ["package.json"],
      ]) {
        const entry = entries.find((item) =>
          names.includes(posix.basename(item.entryName).toLowerCase()),
        );
        if (entry && entry.header.size <= 64 * 1024) {
          const compressed = entry.getCompressedData();
          const content =
            entry.header.method === 0
              ? compressed
              : entry.header.method === 8
                ? inflateRawSync(compressed, { maxOutputLength: 64 * 1024 })
                : null;
          if (content && content.length <= 64 * 1024)
            lines.push(content.toString("utf8").slice(0, 4000));
        }
      }
    } catch {
      lines.push("(Archive could not be read.)");
    }
  } else if (
    [
      ".md",
      ".txt",
      ".json",
      ".js",
      ".jsx",
      ".ts",
      ".tsx",
      ".css",
      ".html",
      ".csv",
      ".yaml",
      ".yml",
    ].includes(posix.extname(file.originalname).toLowerCase())
  )
    lines.push(file.buffer.subarray(0, 5000).toString("utf8"));
  return lines.join("\n");
}
