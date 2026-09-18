import type { Requirement, Rule, Source } from "../types/tender";

export function Badge({
  mandatory,
  conditional,
  na,
}: {
  mandatory: boolean | null;
  conditional?: boolean;
  na?: boolean;
}) {
  return (
    <span
      className={`badge ${na ? "badge-neutral" : conditional ? "badge-amber" : mandatory ? "badge-teal" : "badge-neutral"}`}
    >
      {na
        ? "N/A"
        : conditional
          ? "CONDITIONAL"
          : mandatory
            ? "MANDATORY"
            : mandatory === false
              ? "OPTIONAL"
              : "UNSPECIFIED"}
    </span>
  );
}

export function Sources({ item }: { item: Source & { sources: Source[] } }) {
  const sources = item.sources.length ? item.sources : [item];
  return (
    <div className="space-y-1">
      {sources.map((source, i) => (
        <div key={i}>
          <span className="font-medium text-slate-700">
            {source.clause ? `§ ${source.clause}` : "Clause unavailable"}
          </span>
          <span className="block text-xs text-slate-500">
            {source.source_page
              ? `Page ${source.source_page}`
              : "Page unavailable"}
          </span>
        </div>
      ))}
    </div>
  );
}

function displayValue(value: Requirement["value"]) {
  return Array.isArray(value) ? value.join(", ") : value;
}
function RuleView({ rule }: { rule: Rule }) {
  if (rule.logic)
    return (
      <div className="space-y-1">
        {rule.rules.map((child, i) => (
          <div key={i}>
            {i > 0 && (
              <span className="text-xs font-bold text-teal-700">
                {rule.logic}
              </span>
            )}
            <RuleView rule={child} />
          </div>
        ))}
      </div>
    );
  return (
    <span>
      {rule.count ? `${rule.count} work(s): ` : ""}
      {rule.field?.replaceAll("_", " ")} {rule.operator}{" "}
      {displayValue(rule.value)} {rule.unit?.replaceAll("_", " ")}
    </span>
  );
}

export function RequirementTable({
  title,
  items,
}: {
  title: string;
  items: Requirement[];
}) {
  return (
    <section className="panel overflow-hidden" aria-label={title}>
      <div className="section-heading">
        <h3>{title}</h3>
        <span className="count">{items.length}</span>
      </div>
      {!items.length ? (
        <p className="p-6 text-sm text-slate-500">
          No {title.toLowerCase()} requirements extracted.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Requirement</th>
                <th>Value / threshold</th>
                <th>Status</th>
                <th>Source</th>
                <th>Evidence required</th>
                <th>Confidence</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="min-w-72 max-w-md">
                    <span className="text-xs text-slate-400">{item.id}</span>
                    <p className="font-semibold text-slate-800">{item.name}</p>
                    <p className="mt-1 leading-6">{item.description}</p>
                    {item.condition && (
                      <p className="mt-2 text-xs text-amber-800">
                        Applies when: {item.condition}
                      </p>
                    )}
                  </td>
                  <td className="min-w-48">
                    {item.rule ? (
                      <RuleView rule={item.rule} />
                    ) : item.value !== null ? (
                      <>
                        {item.operator} {displayValue(item.value)}{" "}
                        {item.unit?.replaceAll("_", " ")}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <Badge
                      mandatory={item.mandatory}
                      conditional={
                        item.conditional === true || !!item.condition
                      }
                      na={item.applicability === "not_applicable"}
                    />
                  </td>
                  <td className="min-w-32">
                    <Sources item={item} />
                  </td>
                  <td className="min-w-44">
                    {item.required_documents.length
                      ? item.required_documents.join("; ")
                      : "—"}
                  </td>
                  <td>
                    {item.confidence !== null
                      ? `${Math.round(item.confidence * 100)}%`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
