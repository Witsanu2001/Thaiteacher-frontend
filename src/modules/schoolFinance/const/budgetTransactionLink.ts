import type { BalanceRow } from "../../../shared/funtion/types";

export function budgetTransactionLink(row: BalanceRow, date: string): string | null {
  const source = row.lastActivity;
  if (row.group || source?.kind === "balance") return null;
  const params = new URLSearchParams({sourceDate:date,sourceCategory:row.name});
  if (source?.kind === "project_expense") {
    if (source.sourceId) params.set("projectId",source.sourceId);
    return `/finance/projects?${params}`;
  }
  if (source?.kind === "loan_approval" || source?.kind === "loan_repayment") {
    if (source.sourceId) params.set("loanId",source.sourceId);
    return `/finance/loan-contracts?${params}`;
  }
  if (source?.sourceId?.startsWith("pexp_")) {
    params.set("entryId",source.sourceId);
    return `/finance/projects?${params}`;
  }
  // Older project records predate audit metadata; the target page verifies
  // matching expenses rather than inventing a particular project or actor.
  if (!source && /(?:^|\n)(?:โครงการ: .*? · )?กิจกรรม:/.test(row.note || "")) return `/finance/projects?${params}`;
  if (source?.kind === "cashbook") {
    if (source.sourceId) params.set("entryId",source.sourceId);
    return `/finance/income-expense?${params}`;
  }
  return null;
}
