import { describe, expect, it } from "@jest/globals";
import AdmZip from "adm-zip";
import { summarizeUpload } from "../src/ai/archive.js";
const upload = (buffer: Buffer) =>
  ({
    originalname: "kit.zip",
    mimetype: "application/zip",
    size: buffer.length,
    buffer,
  }) as Express.Multer.File;
describe("AI archive inspection", () => {
  it("reads a bounded README excerpt", () => {
    const zip = new AdmZip();
    zip.addFile("README.md", Buffer.from("A typed starter kit"));
    expect(summarizeUpload(upload(zip.toBuffer()))).toContain(
      "A typed starter kit",
    );
  });
  it("lists but does not decompress oversized text entries", () => {
    const zip = new AdmZip();
    zip.addFile("README.md", Buffer.alloc(100000, "x"));
    const result = summarizeUpload(upload(zip.toBuffer()));
    expect(result).toContain("100000 bytes");
    expect(result).not.toContain("xxxxxxxxxx");
  });
  it("handles invalid archives without interrupting listing generation", () => {
    expect(summarizeUpload(upload(Buffer.from("not an archive")))).toContain(
      "Archive could not be read",
    );
  });
  it("ignores metadata and dependency folders while reading nested documentation", () => {
    const zip = new AdmZip();
    zip.addFile("__MACOSX/hidden.txt", Buffer.from("hidden"));
    zip.addFile("nested/node_modules/hidden.txt", Buffer.from("hidden"));
    zip.addFile("nested/.git/config", Buffer.from("hidden"));
    zip.addFile("nested/README.TXT", Buffer.from("Useful nested instructions"));
    const result = summarizeUpload(upload(zip.toBuffer()));
    expect(result).toContain("Archive contains 1 files.");
    expect(result).toContain("Useful nested instructions");
    expect(result).not.toContain("hidden.txt");
    expect(result).not.toContain(".git/config");
  });
});
