import { useState } from "react";
import { UploadCard } from "../components/UploadCard";
import { ProcessingStatus } from "../components/ProcessingStatus";
import { extractTender, errorMessage } from "../services/api";
import type { Extraction } from "../types/tender";
import { Results } from "./Results";

export function TenderPage() {
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<"idle" | "uploading" | "processing">(
    "idle",
  );
  const [result, setResult] = useState<Extraction | null>(null);
  const [error, setError] = useState("");
  function select(next: File | null) {
    setResult(null);
    setError("");
    if (
      next &&
      (!next.name.toLowerCase().endsWith(".pdf") ||
        (next.type &&
          !["application/pdf", "application/octet-stream"].includes(next.type)))
    ) {
      setFile(null);
      setError("Please select a PDF document.");
      return;
    }
    if (next && !next.size) {
      setFile(null);
      setError("The selected file is empty.");
      return;
    }
    setFile(next);
  }
  async function analyze() {
    if (!file || phase !== "idle") return;
    setPhase("uploading");
    setError("");
    setResult(null);
    try {
      setResult(await extractTender(file, () => setPhase("processing")));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPhase("idle");
    }
  }
  return (
    <>
      <header className="bg-[#122c37] text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-5 sm:px-8">
          <div className="brand-mark" aria-hidden="true">
            B<span>✓</span>
          </div>
          <div>
            <p className="font-semibold tracking-tight">
              AI Bid Compliance Verification
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Tender Requirement Extraction
            </p>
          </div>
          <span className="ml-auto hidden rounded-full border border-white/20 px-3 py-1 text-xs text-teal-100 sm:block">
            PROCUREMENT WORKSPACE
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <p className="eyebrow">DOCUMENT INTELLIGENCE / TENDER EXTRACTION</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Every requirement. In one place.
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-500">
          Turn a tender PDF into structured requirements, traceable clauses and
          a clear list of documents to collect.
        </p>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <UploadCard
              file={file}
              busy={phase !== "idle"}
              onSelect={select}
              onAnalyze={analyze}
            />
            {phase !== "idle" && <ProcessingStatus phase={phase} />}
          </div>
          <aside className="panel p-7">
            <p className="eyebrow">FROM DOCUMENT TO DECISION</p>
            <h2 className="mt-2 text-lg font-semibold">
              A clearer starting point for review
            </h2>
            <div className="mt-6 space-y-6">
              {[
                [
                  "01",
                  "Extract the details",
                  "Eligibility, financial thresholds, technical specifications and statutory requirements.",
                ],
                [
                  "02",
                  "Keep the source",
                  "Page and clause references alongside each requirement, where available.",
                ],
                [
                  "03",
                  "Surface contradictions",
                  "Conflicting clauses are flagged for officer review, with both requirements retained.",
                ],
              ].map(([n, title, text]) => (
                <div className="flex gap-4" key={n}>
                  <span className="step-number">{n}</span>
                  <div>
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      {text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-7 rounded-lg bg-teal-50 p-4 text-xs leading-5 text-teal-900">
              Private S3 storage · Amazon Nova analysis
              <br />
              AWS credentials stay on the server.
            </div>
          </aside>
        </div>
        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"
          >
            <p className="font-semibold">Unable to extract this tender</p>
            <p className="mt-1">{error}</p>
          </div>
        )}
        {result && <Results result={result} />}
        <footer className="mt-12 border-t border-slate-200 pt-5 text-xs text-slate-400">
          Tender extraction workspace · Requirements remain subject to
          procurement officer review
        </footer>
      </main>
    </>
  );
}
