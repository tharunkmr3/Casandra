import { createClient } from "@/lib/supabase/server";
import { parseResumeText } from "@/lib/profile-import";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function extension(name: string) {
  return name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
}

async function textFromFile(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = extension(file.name);

  if (file.type === "application/pdf" || ext === "pdf") {
    const { extractText } = await import("unpdf");
    const result = await extractText(bytes, { mergePages: true });
    return result.text;
  }

  if (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || ext === "docx") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return result.value;
  }

  if (IMAGE_TYPES.has(file.type) || ["jpg", "jpeg", "png", "webp"].includes(ext)) {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");
    try {
      const result = await worker.recognize(Buffer.from(bytes));
      return result.data.text;
    } finally {
      await worker.terminate();
    }
  }

  throw new Error("unsupported_type");
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to import a resume." }, { status: 401 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "The upload could not be read." }, { status: 400 });
  }
  const file = formData.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Choose a resume to import." }, { status: 400 });
  if (file.size > MAX_FILE_SIZE) return Response.json({ error: "Choose a file smaller than 10 MB." }, { status: 413 });
  if (!file.size) return Response.json({ error: "That file is empty." }, { status: 400 });

  try {
    const text = (await textFromFile(file)).replace(/\u0000/g, "").trim();
    if (text.length < 24) {
      return Response.json({ error: "We could not find enough readable text. Try a clearer image or a text-based PDF." }, { status: 422 });
    }
    return Response.json({ draft: parseResumeText(text, file.name) });
  } catch (error) {
    if (error instanceof Error && error.message === "unsupported_type") {
      return Response.json({ error: "Use a PDF, DOCX, PNG, JPG, or WebP file." }, { status: 415 });
    }
    console.error("Resume import failed", error);
    return Response.json({ error: "We could not read that resume. Try exporting it again or use another supported format." }, { status: 422 });
  }
}
