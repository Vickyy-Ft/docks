import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FileText,
  FolderCheck,
  LayoutDashboard,
  Link2,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import {
  initialBidders,
  initialAudit,
  requirements,
  outcome,
  type Bidder,
  type Requirement,
  type Section,
} from "./data";
import { Progress, Status } from "./components";

const navigation: [Section, typeof Users][] = [
  ["Overview", LayoutDashboard],
  ["Bidder review", Users],
  ["Tender rulebook", BookOpen],
  ["Verification sources", Link2],
  ["Audit trail", Activity],
];
export default function App() {
  const [section, setSection] = useState<Section>("Overview");
  const [bidders, setBidders] = useState(initialBidders);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All bidders");
  const [audit, setAudit] = useState(initialAudit);
  const [selected, setSelected] = useState<Bidder | Requirement | null>(null);
  const [toast, setToast] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [running, setRunning] = useState(false);
  const drawer = useRef<HTMLElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (!selected) return;
    previousFocus.current = document.activeElement as HTMLElement;
    drawer.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
      if (e.key === "Tab") {
        const nodes = drawer.current?.querySelectorAll<HTMLElement>(
          "button,textarea,[href]",
        );
        if (!nodes?.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === drawer.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      previousFocus.current?.focus();
    };
  }, [selected]);
  const completed = bidders
    .flatMap((b) => b.checks)
    .filter((s) => ["pass", "fail", "mismatch"].includes(s)).length;
  const total = bidders.length * requirements.length;
  const coverage = Math.round((completed / total) * 100);
  const issues = bidders
    .flatMap((b) => b.checks)
    .filter((s) => s === "missing" || s === "mismatch" || s === "fail").length;
  const shown = bidders.filter(
    (b) =>
      `${b.name} ${b.id} ${b.location}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (filter === "All bidders" ||
        (filter === "Evidence gaps"
          ? b.checks.includes("missing")
          : filter === "Not met"
            ? b.checks.includes("fail")
            : b.checks.includes("mismatch"))),
  );
  function navigate(next: Section) {
    setSection(next);
    setMobileNav(false);
    setQuery("");
    setFilter("All bidders");
  }
  function log(title: string, detail: string) {
    setAudit((a) => [
      {
        time: new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }),
        title,
        detail,
        kind: "check",
      },
      ...a,
    ]);
  }
  function open(item: Bidder | Requirement) {
    setSelected(item);
    setNote("");
  }
  function exportReport() {
    const report = {
      prototype: true,
      disclaimer:
        "Synthetic demonstration only. No live portal verification or qualification decision.",
      tender: "CPCL / DEMO / 2026 / 014",
      verificationCoverage: coverage,
      bidders,
      requirements,
      reviewed,
      audit,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "bidlens-demo-review-report.json";
    a.click();
    URL.revokeObjectURL(url);
    log(
      "Demo report exported",
      "Structured requirements, bidder checks and session audit included",
    );
    setToast("Demo review report downloaded");
  }
  async function runDemo() {
    setRunning(true);
    await new Promise((r) => setTimeout(r, 1200));
    setBidders((bs) =>
      bs.map((b) => ({
        ...b,
        checks: b.checks.map((s) => (s === "pending" ? "pass" : s)),
      })),
    );
    setRunning(false);
    log(
      "Simulated checks completed",
      "Pending GST / OEM fixtures marked satisfied. No external requests made.",
    );
    setToast("Demo checks completed. No government portals were contacted.");
  }
  const heading: Record<Section, [string, string]> = {
    Overview: [
      "Clarity before the decision.",
      "A single view of tender requirements, bidder evidence and what needs your attention.",
    ],
    "Bidder review": [
      "Every bidder. Every requirement.",
      "Inspect the evidence behind each result before recording your review.",
    ],
    "Tender rulebook": [
      "Start with the right rules.",
      "Traceable requirements extracted from the tender, ready for officer review.",
    ],
    "Verification sources": [
      "Know what has been verified.",
      "Separate evidence received from independently verified records.",
    ],
    "Audit trail": [
      "Every action has a record.",
      "An illustrative session history of evidence, checks and officer review.",
    ],
  };
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("Overview");
          }}
          title="BidLens - AI-Powered Bid Compliance Platform"
        >
          <img
            src="/bidlens-logo-white.png"
            alt="BidLens"
            className="brand-logo-img"
          />
        </a>
        <div className="workspace-label">PROCUREMENT INTELLIGENCE</div>
        <div className="workspace">
          <div className="workspace-icon">CP</div>
          <div>
            <strong>CPCL workspace</strong>
            <small>Procurement division</small>
          </div>
          <ChevronDown size={14} />
        </div>
        <p className="nav-label">WORKSPACE</p>
        <nav>
          {navigation.map(([name, Icon]) => (
            <button
              className={section === name ? "active" : ""}
              onClick={() => navigate(name)}
              key={name}
            >
              <Icon size={18} />
              <span>{name}</span>
              {name === "Bidder review" && <b>6</b>}
              {section === name && <i />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="human-card">
            <ShieldCheck size={23} />
            <h3>
              AI assists.
              <br />
              You decide.
            </h3>
            <p>
              Every finding is evidence-linked. Final qualification stays with
              the procurement officer.
            </p>
            <span>HUMAN OVERSIGHT BY DESIGN</span>
          </div>
          <div className="profile">
            <span>AO</span>
            <div>
              <strong>Approval Officer</strong>
              <small>Demonstration role</small>
            </div>
            <ShieldCheck size={16} />
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu icon-button"
              aria-label="Toggle navigation"
              onClick={() => setMobileNav(!mobileNav)}
            >
              <Menu size={20} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{section}</strong>
          </div>
          <div className="topbar-right">
            <span className="demo-pill">
              <i /> Tutor preview
            </span>
            <span className="top-date">17 September 2026</span>
            <div className="avatar">AO</div>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">AI-POWERED BID COMPLIANCE</div>
              <h1>{heading[section][0]}</h1>
              <p>{heading[section][1]}</p>
            </div>
            <button className="button white" onClick={exportReport}>
              <ArrowDownToLine size={16} />
              Export review
            </button>
          </div>
          <div className="demo-notice">
            <Sparkles size={14} />
            <span>
              <strong>Concept prototype</strong> · All bidders, tender
              references and verification results are synthetic. No live
              government integrations.
            </span>
          </div>
          <section className="tender-strip">
            <div className="tender-icon">
              <FileText size={23} />
            </div>
            <div className="tender-title">
              <div>
                <span className="eyebrow">ACTIVE TENDER</span>
                <span className="chip">Technical evaluation</span>
              </div>
              <h2>Supply & installation of industrial pumping systems</h2>
              <p>
                CPCL / DEMO / 2026 / 014 <span>•</span> Chennai Petroleum
                Corporation Limited
              </p>
            </div>
            <div className="tender-budget">
              <small>ESTIMATED VALUE</small>
              <strong>₹10.00 Cr</strong>
            </div>
            <button
              className="text-button"
              onClick={() => navigate('Tender rulebook')}
            >
              View rulebook <ArrowUpRight size={15} />
            </button>
          </section>
          {(section === "Overview" || section === "Bidder review") && (
            <>
              <div className="stats">
                <Stat
                  label="Bidders in review"
                  value="06"
                  sub="All submissions received"
                  icon={Users}
                />
                <Stat
                  label="Verification coverage"
                  value={`${coverage}%`}
                  sub={`${completed} of ${total} checks completed`}
                  icon={FolderCheck}
                  progress={coverage}
                />
                <Stat
                  label="Evidence exceptions"
                  value={String(issues).padStart(2, "0")}
                  sub="Missing, mismatched or not met"
                  icon={TriangleAlert}
                  tone="orange"
                />
                <Stat
                  label="Tender conflicts"
                  value="01"
                  sub="Affects all 6 bidder assessments"
                  icon={BookOpen}
                  tone="purple"
                />
              </div>
              {section === "Overview" && (
                <div className="insight-grid">
                  <section className="insight-card">
                    <div className="insight-top">
                      <span>
                        <Sparkles size={15} /> AI REVIEW BRIEF
                      </span>
                      <span className="mini-label">Evidence-led insight</span>
                    </div>
                    <h2>
                      One clause conflict.
                      <br />
                      <em>Six decisions on hold.</em>
                    </h2>
                    <p>
                      The Integrity Pact is marked “not applicable” in one
                      clause and mandatory in another. Confirm applicability
                      before finalising any bidder assessment.
                    </p>
                    <div className="insight-bottom">
                      <span className="clause-pills">
                        § 3.8 <span>↔</span> § 12.4
                      </span>
                      <button onClick={() => open(requirements[5])}>
                        Review conflicting clauses <ArrowRight size={16} />
                      </button>
                    </div>
                  </section>
                  <section className="coverage-card panel">
                    <div className="panel-title">
                      <h3>Evidence at a glance</h3>
                      <span className="subtle">36 checks</span>
                    </div>
                    <div className="coverage-body">
                      <div
                        className="donut"
                        style={{
                          background: `conic-gradient(#0A6BFF 0%, #1E40FF ${coverage}%, #E2E8F0 ${coverage}% 100%)`,
                        }}
                      >
                        <div>
                          <strong>
                            {coverage}
                            <small>%</small>
                          </strong>
                          <span>verified in demo</span>
                        </div>
                      </div>
                      <div className="legend">
                        <Legend
                          color="#0A6BFF"
                          title="Completed"
                          value={completed}
                        />
                        <Legend
                          color="#F59E0B"
                          title="Evidence gaps"
                          value={
                            bidders
                              .flatMap((b) => b.checks)
                              .filter((s) => s === "missing").length
                          }
                        />
                        <Legend
                          color="#3EA1FF"
                          title="Officer review"
                          value={6}
                        />
                        <Legend
                          color="#94A3B8"
                          title="Pending checks"
                          value={
                            bidders
                              .flatMap((b) => b.checks)
                              .filter((s) => s === "pending").length
                          }
                        />
                      </div>
                    </div>
                    <p className="coverage-foot">
                      Coverage measures completed checks,{" "}
                      <strong>not bidder eligibility.</strong>
                    </p>
                  </section>
                </div>
              )}
              <section className="panel bidder-panel">
                <div className="panel-title">
                  <div>
                    <h3>
                      Bidder compliance matrix <span className="count">06</span>
                    </h3>
                    <p>
                      From requirement to evidence. Select a bidder to inspect
                      the details.
                    </p>
                  </div>
                  <button
                    className="text-button"
                    onClick={runDemo}
                    disabled={
                      running ||
                      !bidders.some((b) => b.checks.includes("pending"))
                    }
                  >
                    {running ? "Running demo…" : "Run demo checks"}
                    <ArrowRight size={15} />
                  </button>
                </div>
                <div className="table-controls">
                  <div className="filters">
                    {[
                      "All bidders",
                      "Evidence gaps",
                      "Identity review",
                      "Not met",
                    ].map((f) => (
                      <button
                        key={f}
                        className={filter === f ? "selected" : ""}
                        onClick={() => setFilter(f)}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <label className="search">
                    <Search size={15} />
                    <input
                      aria-label="Search bidders"
                      placeholder="Find a bidder…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Bidder</th>
                        <th>PAN / identity</th>
                        <th>GST</th>
                        <th>Financial</th>
                        <th>Experience</th>
                        <th>OEM</th>
                        <th>Overall finding</th>
                        <th>
                          <span className="sr-only">Open review</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((b) => (
                        <tr key={b.id}>
                          <td>
                            <button
                              className="bidder-name"
                              onClick={() => open(b)}
                            >
                              <span
                                className={`vendor-avatar v${b.id.slice(-1)}`}
                              >
                                {b.initials}
                              </span>
                              <span>
                                <strong>{b.name}</strong>
                                <small>
                                  {b.id} <span>·</span>{" "}
                                  {b.location.split(",")[0]}
                                </small>
                              </span>
                            </button>
                          </td>
                          {b.checks.slice(0, 5).map((s, i) => (
                            <td key={i}>
                              <Status status={s} compact />
                            </td>
                          ))}
                          <td>
                            <span
                              className={`finding ${b.checks.includes("fail") ? "red" : b.checks.includes("missing") ? "amber" : ""}`}
                            >
                              {outcome(b)}
                            </span>
                          </td>
                          <td>
                            <button
                              className="icon-button"
                              onClick={() => open(b)}
                              aria-label={`Review ${b.name}`}
                            >
                              <ArrowUpRight size={17} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!shown.length && (
                    <div className="empty">
                      No bidders match your search. Try another name or filter.
                    </div>
                  )}
                </div>
                <div className="table-footer">
                  <span>Showing {shown.length} of 6 bidders</span>
                  <span>
                    <i className="dot" /> Integrity Pact remains under review
                    for every bidder
                  </span>
                </div>
              </section>
            </>
          )}
          {section === "Tender rulebook" && (
            <section className="panel rulebook">
              <div className="panel-title">
                <div>
                  <h3>Extracted requirement register</h3>
                  <p>
                    Illustrative clauses and physical page references · 6 rules
                  </p>
                </div>
                <span className="chip">1 conflict to resolve</span>
              </div>
              {requirements.map((r) => (
                <button className="rule-row" onClick={() => open(r)} key={r.id}>
                  <span className="rule-id">{r.id}</span>
                  <div>
                    <h3>{r.title}</h3>
                    <p>{r.rule}</p>
                  </div>
                  <span className="category">{r.category}</span>
                  <span className="source-label">
                    § {r.clause}
                    <small>Page {r.page}</small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              ))}
            </section>
          )}
          {section === "Verification sources" && (
            <section className="panel">
              <div className="panel-title">
                <div>
                  <h3>Verification connector roadmap</h3>
                  <p>
                    These sources are not connected. The dashboard uses clearly
                    labelled fixtures.
                  </p>
                </div>
                <span className="chip">0 live connections</span>
              </div>
              <div className="connector-grid">
                {[
                  "GST registration & returns",
                  "PAN / legal identity",
                  "Udyam / MSME",
                  "EPFO / ESIC",
                  "DigiLocker documents",
                  "OEM / issuing authority",
                ].map((s, i) => (
                  <article className="connector" key={s}>
                    <div className="connector-icon">
                      <Link2 size={20} />
                    </div>
                    <h3>{s}</h3>
                    <p>
                      {i < 2
                        ? "Sample evidence and illustrative verification responses are available for this concept."
                        : "Planned capability. Authorized access and source-specific verification workflows are required."}
                    </p>
                    <span className="status pending">
                      <Clock3 size={12} />
                      {i < 2 ? "Simulated only" : "Not connected"}
                    </span>
                  </article>
                ))}
              </div>
            </section>
          )}
          {section === "Audit trail" && (
            <section className="panel">
              <div className="panel-title">
                <div>
                  <h3>Review activity</h3>
                  <p>
                    Session-only demonstration. A production audit trail would
                    be persisted and access-controlled.
                  </p>
                </div>
                <span className="count">{audit.length} events</span>
              </div>
              <ActivityList audit={audit} />
            </section>
          )}
          {section === "Overview" && (
            <div className="bottom-grid">
              <section className="panel">
                <div className="panel-title">
                  <h3>Recent activity</h3>
                  <button
                    className="text-button"
                    onClick={() => navigate("Audit trail")}
                  >
                    View trail <ArrowUpRight size={14} />
                  </button>
                </div>
                <ActivityList audit={audit.slice(0, 3)} />
              </section>
              <section className="next-card">
                <span className="eyebrow">YOUR NEXT BEST ACTION</span>
                <div className="next-title">
                  <span className="next-icon">
                    <ClipboardCheck size={23} />
                  </span>
                  <h3>
                    Resolve the rule.
                    <br />
                    Then review the bids.
                  </h3>
                </div>
                <p>
                  Start with the Integrity Pact conflict. Keep the final
                  decision grounded in the approved tender conditions.
                </p>
                <button
                  className="button dark"
                  onClick={() => navigate("Tender rulebook")}
                >
                  Open tender rulebook <ArrowRight size={15} />
                </button>
              </section>
            </div>
          )}
          <footer>
            <span>
              <ShieldCheck size={13} /> Decision support, with the officer in
              control.
            </span>
            <span>
              PS 26100 <i>·</i> Concept for tutor approval <i>·</i> v0.1
            </span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <aside
            className="drawer"
            ref={drawer}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-top">
              <span className="eyebrow">EVIDENCE & OFFICER REVIEW</span>
              <button
                className="icon-button"
                aria-label="Close details"
                onClick={() => setSelected(null)}
              >
                <X size={20} />
              </button>
            </div>
            <span className="chip">
              Synthetic sample · No live verification
            </span>
            <h2 id="drawer-title">
              {"checks" in selected ? selected.name : selected.title}
            </h2>
            {"checks" in selected ? (
              <>
                <p>
                  {selected.location} · {selected.id}
                </p>
                <div className="drawer-brief">
                  <Sparkles size={18} />
                  <p>{selected.note}</p>
                </div>
                <h3>Requirement-by-requirement</h3>
                {requirements.map((r, i) => (
                  <div className="check-detail" key={r.id}>
                    <div>
                      <strong>{r.title}</strong>
                      <Status status={selected.checks[i]} />
                    </div>
                    <p>{r.rule}</p>
                    <small>Evidence: {r.evidence}</small>
                    <small>
                      Source: § {r.clause} · PDF page {r.page}
                    </small>
                    {i === 2 && (
                      <small>
                        Sample bidder turnover:{" "}
                        <strong>{selected.turnover}</strong>
                      </small>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <>
                <p>
                  {selected.category} · {selected.id}
                </p>
                <div className="drawer-brief">
                  <BookOpen size={19} />
                  <p>{selected.rule}</p>
                </div>
                <h3>Evidence chain</h3>
                <div className="evidence-step">
                  <span>01</span>
                  <div>
                    <strong>Tender source</strong>
                    <p>
                      Sample tender · § {selected.clause} · Page {selected.page}
                      {selected.id === "R06" ? " and page 28" : ""}
                    </p>
                  </div>
                </div>
                <div className="evidence-step">
                  <span>02</span>
                  <div>
                    <strong>Required evidence</strong>
                    <p>{selected.evidence}</p>
                  </div>
                </div>
                <div className="evidence-step">
                  <span>03</span>
                  <div>
                    <strong>Officer checkpoint</strong>
                    <p>
                      {selected.id === "R06"
                        ? "Resolve contradictory applicability before checking bidder evidence."
                        : "Confirm the extracted meaning and applicability before applying this rule."}
                    </p>
                  </div>
                </div>
              </>
            )}
            <div className="officer-note">
              <label htmlFor="officer-note">Officer review note</label>
              <textarea
                id="officer-note"
                placeholder="Record your observation or next step…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <p>
                Records a review observation only. Does not qualify or
                disqualify a bidder.
              </p>
              <button
                className="button dark"
                disabled={!note.trim()}
                onClick={() => {
                  log(
                    "Officer observation recorded",
                    `${selected.id}: ${note.trim()}`,
                  );
                  setReviewed((v) => [...new Set([...v, selected.id])]);
                  setToast("Review note added to the session audit trail");
                  setSelected(null);
                }}
              >
                <Check size={15} />
                Save review note
              </button>
              {reviewed.includes(selected.id) && (
                <small>
                  A previous observation is recorded in the audit trail.
                </small>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
function Stat({
  label,
  value,
  sub,
  icon: Icon,
  tone = "",
  progress,
}: {
  label: string;
  value: string;
  sub: string;
  icon: typeof Users;
  tone?: string;
  progress?: number;
}) {
  return (
    <section className={`stat panel ${tone}`}>
      <div>
        <span>{label}</span>
        <Icon size={17} />
      </div>
      <strong>{value}</strong>
      {progress !== undefined ? <Progress value={progress} /> : null}
      <p>{sub}</p>
    </section>
  );
}
function Legend({
  color,
  title,
  value,
}: {
  color: string;
  title: string;
  value: number;
}) {
  return (
    <div>
      <i style={{ background: color }} />
      <span>{title}</span>
      <strong>{value.toString().padStart(2, "0")}</strong>
    </div>
  );
}
function ActivityList({ audit }: { audit: typeof initialAudit }) {
  return (
    <div className="activity-list">
      {audit.map((a, i) => (
        <div className="activity-item" key={`${a.time}-${i}`}>
          <span className={`activity-icon ${a.kind}`}>
            {a.kind === "review" ? (
              <TriangleAlert size={14} />
            ) : a.kind === "file" ? (
              <FileText size={14} />
            ) : (
              <Check size={14} />
            )}
          </span>
          <div>
            <strong>{a.title}</strong>
            <p>{a.detail}</p>
          </div>
          <time>{a.time}</time>
        </div>
      ))}
    </div>
  );
}
