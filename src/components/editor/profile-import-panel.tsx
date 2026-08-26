"use client";

import { useRef, useState } from "react";
import { AlertCircle, Check, FileText, LoaderCircle, RotateCcw, UploadCloud } from "lucide-react";
import type { ProfileImportDraft } from "@/lib/profile-import";
import { cn } from "@/lib/utils";

type ApplyResult = void | { ok: boolean; error?: string };

export function ProfileImportPanel({ description, actionLabel, onApply }: {
  description: string;
  actionLabel: string;
  onApply: (draft: ProfileImportDraft) => ApplyResult | Promise<ApplyResult>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [draft, setDraft] = useState<ProfileImportDraft | null>(null);
  const [status, setStatus] = useState<"idle" | "reading" | "ready" | "applying">("idle");
  const [error, setError] = useState("");

  const reset = () => {
    setFileName("");
    setDraft(null);
    setError("");
    setStatus("idle");
    if (input.current) input.current.value = "";
  };

  const read = async (file?: File) => {
    if (!file) return;
    setError("");
    setDraft(null);
    setFileName(file.name);
    if (file.size > 10 * 1024 * 1024) {
      setError("Choose a file smaller than 10 MB.");
      setStatus("idle");
      return;
    }
    setStatus("reading");
    const formData = new FormData();
    formData.set("file", file);
    try {
      const response = await fetch("/api/profile-import", { method: "POST", body: formData });
      const result = await response.json() as { draft?: ProfileImportDraft; error?: string };
      if (!response.ok || !result.draft) throw new Error(result.error || "The resume could not be read.");
      setDraft(result.draft);
      setStatus("ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The resume could not be read.");
      setStatus("idle");
    }
  };

  const apply = async () => {
    if (!draft) return;
    setStatus("applying");
    setError("");
    try {
      const result = await onApply(draft);
      if (result && !result.ok) throw new Error(result.error || "The imported details could not be applied.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The imported details could not be applied.");
      setStatus("ready");
    }
  };

  const found = draft ? [
    draft.profile.full_name ? "contact details" : "",
    draft.roles.length ? `${draft.roles.length} experience${draft.roles.length === 1 ? "" : "s"}` : "",
    draft.projects.length ? `${draft.projects.length} project${draft.projects.length === 1 ? "" : "s"}` : "",
    draft.education.length ? `${draft.education.length} education entr${draft.education.length === 1 ? "y" : "ies"}` : "",
    draft.skills.length ? `${draft.skills.length} skills` : "",
  ].filter(Boolean) : [];

  return (
    <div className="mx-auto max-w-[560px] py-6">
      <div className="max-w-[460px]">
        <h3 className="text-[15px] font-semibold text-content">Start with an existing resume</h3>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-n35">{description}</p>
      </div>

      {!draft ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
          onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; setDragging(true); }}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
          onDrop={(event) => { event.preventDefault(); setDragging(false); void read(event.dataTransfer.files[0]); }}
          className={cn(
            "mt-5 flex min-h-[190px] w-full flex-col items-center justify-center rounded-[12px] border border-dashed px-8 text-center outline-none transition-[border-color,background-color,transform] focus-visible:ring-2 focus-visible:ring-brand/45",
            dragging ? "scale-[1.005] border-brand bg-blue-wash/65" : "border-n80 bg-n98 hover:border-n45 hover:bg-n95/55",
          )}
        >
          <span className="grid size-11 place-items-center rounded-full border border-n92 bg-white text-n25 shadow-sm">
            {status === "reading" ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <UploadCloud className="size-5" aria-hidden="true" />}
          </span>
          <span className="mt-3 text-[12px] font-semibold text-content">{status === "reading" ? `Reading ${fileName}` : "Drop your resume here"}</span>
          <span className="mt-1 text-[10.5px] text-n35">{status === "reading" ? "Images use OCR and can take a little longer." : "or click to choose a file"}</span>
          <span className="mt-3 text-[9.5px] font-medium uppercase tracking-[0.08em] text-n45">PDF · DOCX · PNG · JPG · WEBP &nbsp;·&nbsp; 10 MB max</span>
        </button>
      ) : (
        <div className="mt-5 overflow-hidden rounded-[12px] border border-n92 bg-n98">
          <div className="flex items-start gap-3 border-b border-n92 bg-white px-4 py-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-mint-wash text-mint-ink"><FileText className="size-4" aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11.5px] font-semibold text-content">{fileName}</span>
              <span className="mt-0.5 block text-[10.5px] text-n35">Ready to review</span>
            </span>
            <span className="mt-1 grid size-5 place-items-center rounded-full bg-mint-wash text-mint-ink"><Check className="size-3" aria-hidden="true" /></span>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-n45">Found</p>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-content">{found.length ? found.join(" · ") : "Basic resume text"}</p>
            <p className="mt-2 text-[10.5px] leading-relaxed text-n35">Import is a starting point. Review names, dates, and achievements before creating the profile.</p>
            <div className="mt-4 flex items-center gap-2">
              <button type="button" onClick={() => void apply()} disabled={status === "applying"} className="inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-content px-3 text-[11px] font-medium text-white outline-none hover:bg-n20 focus-visible:ring-2 focus-visible:ring-brand/45 focus-visible:ring-offset-2 disabled:opacity-55">
                {status === "applying" ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" /> : <Check className="size-3.5" aria-hidden="true" />}
                {status === "applying" ? "Applying…" : actionLabel}
              </button>
              <button type="button" onClick={reset} disabled={status === "applying"} className="inline-flex h-8 items-center gap-1.5 rounded-[7px] px-2.5 text-[11px] font-medium text-n35 outline-none hover:bg-n92 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45 disabled:opacity-55"><RotateCcw className="size-3.5" aria-hidden="true" />Choose another</button>
            </div>
          </div>
        </div>
      )}

      <input ref={input} type="file" accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => void read(event.target.files?.[0])} />
      {error ? <p role="alert" className="mt-3 flex items-start gap-2 rounded-[7px] bg-red-50 px-3 py-2.5 text-[10.5px] leading-relaxed text-red-700"><AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />{error}</p> : null}
      <div className="mt-5 border-t border-n92 pt-4">
        <p className="text-[10.5px] leading-relaxed text-n35"><span className="font-semibold text-content">Privacy:</span> the file is processed for this import and is not stored as an upload.</p>
      </div>
    </div>
  );
}
