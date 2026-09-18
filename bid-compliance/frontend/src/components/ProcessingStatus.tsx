export function ProcessingStatus({
  phase,
}: {
  phase: "uploading" | "processing";
}) {
  return (
    <section
      className="panel mt-5 flex items-start gap-4 p-6"
      role="status"
      aria-live="polite"
    >
      <span className="spinner mt-1" aria-hidden="true" />
      <div>
        <h2 className="font-semibold">
          {phase === "uploading"
            ? "Uploading document…"
            : "Analyzing tender with AI…"}
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          {phase === "uploading"
            ? "Sending the PDF to the extraction server."
            : "The server securely stores the document, extracts requirements and validates the results. Large tenders can take several minutes; chunk fallback takes longer."}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Keep this page open. Individual server stages are not reported by this
          API.
        </p>
      </div>
    </section>
  );
}
