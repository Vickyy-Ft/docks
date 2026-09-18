import { useState } from "react";
import {
  Badge,
  RequirementTable,
  Sources,
} from "../components/RequirementTable";
import { groups, type Extraction } from "../types/tender";

export function Results({ result }: { result: Extraction }) {
  const [tab, setTab] = useState<string>("eligibility_requirements");
  const requirements = groups.flatMap(([key]) => result[key]);
  const stats = [
    ["Total Requirements", requirements.length],
    [
      "Mandatory Requirements",
      requirements.filter(
        (r) => r.mandatory === true && r.applicability !== "not_applicable",
      ).length,
    ],
    ["Required Documents", result.required_documents.length],
    ["Conflicts", result.conflicts.length],
    ["Warnings", result.warnings.length],
  ];
  return (
    <section className="mt-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Extraction results</h2>
        <span className="badge badge-teal">✓ COMPLETE</span>
      </div>
      <div className="panel border-t-4 border-t-teal-700 p-6">
        <p className="eyebrow">Tender</p>
        <h3 className="mt-2 text-xl font-semibold">
          {result.tender.title || "Title not found in document"}
        </h3>
        <p className="mt-2 text-sm text-slate-500">
          {result.tender.organisation || "Organisation unavailable"} ·{" "}
          {result.tender.tender_id || "Tender ID unavailable"}
        </p>
        {result.tender.estimated_value !== null && (
          <p className="mt-3 text-sm">
            Estimated value:{" "}
            <strong>
              {result.tender.currency}{" "}
              {result.tender.estimated_value.toLocaleString()}
            </strong>
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map(([label, value]) => (
          <div className="panel p-5" key={label}>
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p
              className={`mt-2 text-3xl font-semibold ${label === "Conflicts" && Number(value) > 0 ? "text-amber-700" : "text-slate-800"}`}
            >
              {value}
            </p>
          </div>
        ))}
      </div>
      {result.conflicts.length > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-semibold text-amber-950">
              Conflicting clauses
            </h3>
            <span className="badge badge-amber">OFFICER REVIEW</span>
          </div>
          <p className="mt-2 text-sm text-amber-900">
            Both clauses are retained. Confirm the applicable requirement before
            evaluating a bidder.
          </p>
          <div className="mt-4 space-y-3">
            {result.conflicts.map((c, i) => (
              <article
                className="rounded-lg border border-amber-200 bg-white/70 p-4"
                key={i}
              >
                <p className="text-sm font-medium">{c.description}</p>
                <p className="mt-2 text-xs text-amber-900">
                  Clause {c.clause_a ?? "unavailable"} · Page{" "}
                  {c.page_a ?? "unavailable"} ↔ Clause{" "}
                  {c.clause_b ?? "unavailable"} · Page{" "}
                  {c.page_b ?? "unavailable"}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}
      {result.warnings.length > 0 && (
        <section className="panel p-5">
          <h3 className="font-semibold">Extraction warnings</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
            {result.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </section>
      )}
      <div>
        <nav
          className="mb-4 flex gap-2 overflow-x-auto pb-2"
          aria-label="Requirement categories"
        >
          {[
            ...groups.slice(0, 4),
            ["required_documents", "Documents"],
            ...groups.slice(4),
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={`tab ${tab === key ? "tab-active" : ""}`}
            >
              {label}
            </button>
          ))}
        </nav>
        {tab === "required_documents" ? (
          <section className="panel overflow-hidden">
            <div className="section-heading">
              <h3>Documents</h3>
              <span className="count">{result.required_documents.length}</span>
            </div>
            {result.required_documents.length ? (
              <div className="overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      <th>Required document</th>
                      <th>Status</th>
                      <th>Condition</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.required_documents.map((d, i) => (
                      <tr key={i}>
                        <td className="font-semibold text-slate-800">
                          {d.name}
                        </td>
                        <td>
                          <Badge
                            mandatory={d.mandatory}
                            conditional={!!d.condition}
                          />
                        </td>
                        <td>{d.condition || "—"}</td>
                        <td>
                          <Sources item={d} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-6 text-sm text-slate-500">
                No required documents extracted.
              </p>
            )}
          </section>
        ) : (
          groups
            .filter(([key]) => key === tab)
            .map(([key, label]) => (
              <RequirementTable key={key} title={label} items={result[key]} />
            ))
        )}
      </div>
      <p className="text-xs leading-5 text-slate-500">
        Confidence is model-reported, not a guarantee. Review important
        requirements against the tender. Extraction does not determine bidder
        compliance.
      </p>
      <details className="panel p-5">
        <summary className="cursor-pointer text-sm font-semibold">
          View Raw JSON
        </summary>
        <pre className="mt-4 max-h-[32rem] overflow-auto rounded-lg bg-slate-950 p-5 text-xs leading-6 text-slate-200">
          {JSON.stringify(result, null, 2)}
        </pre>
      </details>
    </section>
  );
}
