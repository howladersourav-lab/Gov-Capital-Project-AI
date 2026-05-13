import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const statusColors: Record<string, string> = {
  // Project status
  draft: "bg-muted text-muted-foreground",
  active: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  on_hold: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  completed: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  halted: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  // Approval status
  pending: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  in_review: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  clarification_needed: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  // Tender status
  internal_review: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  published: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  closed: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  evaluated: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  awarded: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  // Bid status
  submitted: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  eligibility_check: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  technical_eval: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  commercial_eval: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  shortlisted: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  // Review/report status
  under_review: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  finalised: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  submitted_report: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  // Closure
  initiated: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  pcr_draft: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  review: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
};

const riskColors: Record<string, string> = {
  low: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  medium: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  high: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const fundingColors: Record<string, string> = {
  government_own: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  development_fund: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  world_bank: "bg-navy-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100",
  mdb: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  donor: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
};

function formatLabel(val: string): string {
  return val.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      data-testid={`status-badge-${status}`}
      className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium", statusColors[status] ?? "bg-muted text-muted-foreground")}
    >
      {formatLabel(status)}
    </span>
  );
}

export function RiskBadge({ level }: { level: string }) {
  return (
    <span
      data-testid={`risk-badge-${level}`}
      className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold", riskColors[level] ?? "bg-muted text-muted-foreground")}
    >
      {formatLabel(level)} Risk
    </span>
  );
}

export function FundingBadge({ source }: { source: string }) {
  return (
    <span
      data-testid={`funding-badge-${source}`}
      className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium", fundingColors[source] ?? "bg-muted text-muted-foreground")}
    >
      {formatLabel(source)}
    </span>
  );
}
