import { useRef, useState } from "react";

interface Props {
  file: File | null;
  busy: boolean;
  onSelect: (file: File | null) => void;
  onAnalyze: () => void;
}

export function UploadCard({ file, busy, onSelect, onAnalyze }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <section className="panel p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">Upload tender document</h2>
        <span className="text-xs text-slate-500">PDF format</span>
      </div>
      <div
        className={`dropzone ${dragging ? "dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!busy && e.dataTransfer.files[0])
            onSelect(e.dataTransfer.files[0]);
        }}
      >
        <div className="upload-symbol" aria-hidden="true">
          ↑
        </div>
        <h3 className="font-semibold text-slate-800">
          Drop your tender PDF here
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          or choose a document from your computer
        </p>
        <button
          type="button"
          className="button-secondary mt-5"
          onClick={() => input.current?.click()}
          disabled={busy}
        >
          Browse files
        </button>
        <input
          ref={input}
          aria-label="Choose tender PDF"
          type="file"
          accept=".pdf,application/pdf"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            if (e.target.files?.[0]) onSelect(e.target.files[0]);
            e.target.value = "";
          }}
        />
      </div>
      {file && (
        <div className="my-4 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <span className="pdf-tag">PDF</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{file.name}</p>
            <p className="text-xs text-slate-500">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
          <button
            className="text-sm font-medium text-slate-500 hover:text-red-700 disabled:opacity-40"
            disabled={busy}
            onClick={() => onSelect(null)}
            aria-label="Remove selected file"
          >
            Remove
          </button>
        </div>
      )}
      <p className="mt-4 text-xs leading-5 text-slate-500">
        Supports large tender PDFs (including approximately 60–80 pages).
        Digital text, scanned pages, tables and annexures.
      </p>
      <button
        className="button-primary mt-6 w-full"
        disabled={!file || busy}
        onClick={onAnalyze}
      >
        {busy ? "Processing tender…" : "Analyze Tender"}{" "}
        {!busy && <span aria-hidden="true"> →</span>}
      </button>
      <p className="mt-3 text-center text-xs text-slate-500">
        Processed securely through your private AWS environment
      </p>
    </section>
  );
}
