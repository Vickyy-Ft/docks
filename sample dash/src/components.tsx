import {
  Check,
  X,
  Clock3,
  CircleHelp,
  FileQuestion,
  TriangleAlert,
} from "lucide-react";
import { statusLabels, type CheckStatus } from "./data";
export function Status({
  status,
  compact = false,
}: {
  status: CheckStatus;
  compact?: boolean;
}) {
  const Icon = {
    pass: Check,
    fail: X,
    missing: FileQuestion,
    mismatch: TriangleAlert,
    review: CircleHelp,
    pending: Clock3,
  }[status];
  return (
    <span
      className={`status ${status} ${compact ? "compact" : ""}`}
      title={statusLabels[status]}
    >
      <Icon size={compact ? 15 : 12} />
      <span className={compact ? "sr-only" : ""}>{statusLabels[status]}</span>
    </span>
  );
}
export function Progress({ value }: { value: number }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Checks completed"
    >
      <i style={{ width: `${value}%` }} />
    </div>
  );
}
