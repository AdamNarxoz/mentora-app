import "server-only";

export const MAX_TEXT_CHARS = 150_000;

const TEXT_EXT = ["txt", "md", "csv", "json", "html", "htm", "rtf", "xml"];

export function extOf(name: string) {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m ? m[1].toLowerCase() : "";
}

/** Files Gemini can read directly (OCR / PDF understanding). */
export function needsAiExtraction(name: string, mime: string) {
  const ext = extOf(name);
  return ext === "pdf" || mime === "application/pdf" || mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "heic"].includes(ext);
}

export function aiMimeType(name: string, mime: string) {
  const ext = extOf(name);
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  if (ext === "heic") return "image/heic";
  return mime || "application/octet-stream";
}

export const ALLOWED_EXT = [...TEXT_EXT, "pdf", "docx", "xlsx", "xls", "pptx", "png", "jpg", "jpeg", "webp", "heic"];

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

async function pptxText(buf: Buffer) {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buf);
  const slides = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  const out: string[] = [];
  for (const [i, name] of slides.entries()) {
    const xml = await zip.files[name].async("string");
    const paras = xml.split(/<\/a:p>/).map((p) =>
      Array.from(p.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g))
        .map((m) => decodeXml(m[1]))
        .join(""),
    );
    out.push(`--- ${i + 1} ---\n${paras.filter(Boolean).join("\n")}`);
  }
  return out.join("\n\n");
}

async function xlsxText(buf: Buffer) {
  const XLSX = await import("@keep-lts/xlsx");
  const wb = XLSX.read(buf, { type: "buffer" });
  return wb.SheetNames.map((n) => `# ${n}\n${XLSX.utils.sheet_to_csv(wb.Sheets[n])}`).join("\n\n");
}

async function docxText(buf: Buffer) {
  const mammoth = await import("mammoth");
  const r = await mammoth.extractRawText({ buffer: buf });
  return r.value;
}

/**
 * Extracts text locally. Returns null when the file needs AI extraction (PDF, images).
 */
export async function extractLocal(name: string, mime: string, buf: Buffer): Promise<string | null> {
  const ext = extOf(name);
  let text: string | null = null;
  if (TEXT_EXT.includes(ext) || mime.startsWith("text/")) text = buf.toString("utf8");
  else if (ext === "docx") text = await docxText(buf);
  else if (ext === "pptx") text = await pptxText(buf);
  else if (ext === "xlsx" || ext === "xls") text = await xlsxText(buf);
  if (text === null) return null;
  if (ext === "html" || ext === "htm") text = text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ");
  return text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TEXT_CHARS);
}
