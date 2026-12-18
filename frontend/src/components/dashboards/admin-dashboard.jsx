import { useMemo } from "react";
import {
  COMPANY_CODES,
  DashBarChart,
  DashGauge,
  DashQueueCard,
  DashStatCard,
  DashStatGrid,
  DashViewHead,
  formatDisplayDate,
  formatINR,
  getFirstName,
  matchesDashboardQuery,
} from "@/components/dashboards/dashboard-shared";
import { Highlight } from "@/components/ui/view-motion";
import {
  buildDueTrackerRows,
  computeDueTrackerSummary,
  computeLoanRepaymentSummary,
  getLocalIsoDate,
  isLoanRecord,
} from "@/lib/loan-schedule";
import { APP_SECTIONS } from "@/lib/rbac";

/**
 * Dedicated Loan Management overview dashboard rendered exclusively for Admin.
 */
export function AdminDashboardView({
  q,
  incentives = [],
  currentUser,
  onGo,
  onOpenIncentive,
}) {
  const loans = useMemo(
    () => (Array.isArray(incentives) ? incentives.filter(isLoanRecord) : []),
    [incentives]
  );

  const filteredLoans = useMemo(
    () => loans.filter((item) => matchesDashboardQuery(item, q)),
    [loans, q]
  );

  const todayKey = getLocalIsoDate();

  const dueRows = useMemo(
    () => buildDueTrackerRows(loans, todayKey),
    [loans, todayKey]
  );

  const dueSummary = useMemo(
    () => computeDueTrackerSummary(dueRows, dueRows),
    [dueRows]
  );

  const metrics = useMemo(() => {
    let totalLoanPaise = 0;
    let totalReceivablePaise = 0;
    let totalInterestPaise = 0;
    let totalDuePaise = 0;
    let totalReceivedPaise = 0;
    let totalTdsPaise = 0;
    let totalSettledPaise = 0;
    let totalOutstandingPaise = 0;
    let activeLoansCount = 0;
    let closedLoansCount = 0;
    let totalInstallmentsCount = 0;
    let receivedInstallmentsCount = 0;
    let pendingInstallmentsCount = 0;
    let holdInstallmentsCount = 0;
    let returnInstallmentsCount = 0;
    let overdueInstallmentsCount = 0;

    for (const row of dueRows) {
      if (row.isOverdue && row.status === "pending") {
        overdueInstallmentsCount += 1;
      }
    }

    for (const loan of loans) {
      const loanPaise = Math.max(0, Math.round(Number(loan?.loanAmount ?? loan?.disbursedAmount ?? 0) * 100));
      const recPaise = Math.max(0, Math.round(Number(loan?.receivableAmount ?? 0) * 100));
      const intPaise = Math.max(
        0,
        Math.round(Number(loan?.interestAmount ?? Math.max(0, (recPaise - loanPaise) / 100)) * 100)
      );

      totalLoanPaise += loanPaise;
      totalReceivablePaise += recPaise;
      totalInterestPaise += intPaise;

      const rep = computeLoanRepaymentSummary(loan);
      if (rep.isSettled) {
        closedLoansCount += 1;
      } else {
        activeLoansCount += 1;
      }

      totalDuePaise += Math.round(rep.totalDueAmount * 100);
      totalReceivedPaise += Math.round(rep.totalReceivedAmount * 100);
      totalTdsPaise += Math.round(rep.totalTdsAmount * 100);
      totalSettledPaise += Math.round(rep.totalSettledAmount * 100);
      totalOutstandingPaise += Math.round(rep.outstandingBalance * 100);

      receivedInstallmentsCount += rep.receivedCount;
      pendingInstallmentsCount += rep.pendingCount;
      holdInstallmentsCount += rep.holdCount;
      returnInstallmentsCount += rep.returnCount;
      totalInstallmentsCount += Array.isArray(loan?.schedule) ? loan.schedule.length : 0;
    }

    const repaymentPct =
      totalDuePaise > 0 ? Math.min(100, (totalSettledPaise / totalDuePaise) * 100) : 0;

    return {
      totalLoans: loans.length,
      totalLoanAmount: totalLoanPaise / 100,
      totalReceivableAmount: totalReceivablePaise / 100,
      totalInterestAmount: totalInterestPaise / 100,
      totalReceivedAmount: totalReceivedPaise / 100,
      totalTdsAmount: totalTdsPaise / 100,
      totalOutstandingBalance: totalOutstandingPaise / 100,
      activeLoansCount,
      closedLoansCount,
      totalInstallmentsCount,
      receivedInstallmentsCount,
      pendingInstallmentsCount,
      holdInstallmentsCount,
      returnInstallmentsCount,
      overdueInstallmentsCount,
      repaymentPct,
    };
  }, [loans, dueRows]);

  const companyShareBars = useMemo(() => {
    const byCompanyPaise = new Map();

    for (const loan of loans) {
      for (const alloc of Array.isArray(loan?.allocations) ? loan.allocations : []) {
        const code = String(alloc?.company || "").trim().toUpperCase();
        if (!code) continue;
        const amtPaise = Math.max(0, Math.round(Number(alloc?.amount ?? alloc?.principal ?? 0) * 100));
        byCompanyPaise.set(code, (byCompanyPaise.get(code) || 0) + amtPaise);
      }
    }

    const activeEntries = Array.from(byCompanyPaise.entries())
      .filter(([, paise]) => paise > 0)
      .sort((a, b) => b[1] - a[1]);

    const selectedCodes = activeEntries.map(([code]) => code);
    for (const fallbackCode of COMPANY_CODES) {
      if (selectedCodes.length >= 6) break;
      if (!selectedCodes.includes(fallbackCode)) {
        selectedCodes.push(fallbackCode);
      }
    }

    return selectedCodes.slice(0, 8).map((code, index) => ({
      key: code,
      label: code,
      shortLabel: code,
      value: (byCompanyPaise.get(code) || 0) / 100,
      tone: index % 2 === 0 ? "dark" : "light",
    }));
  }, [loans]);

  const getLoanBadge = (loan) => {
    const { isSettled } = computeLoanRepaymentSummary(loan);
    return isSettled
      ? { text: "Closed", cls: "bg-muted text-muted-foreground" }
      : { text: "Active", cls: "bg-[var(--fy-soft)] text-[var(--fy-text)]" };
  };

  const firstName = getFirstName(currentUser);

  return (
    <>
      <DashViewHead
        title={`${firstName}'s Dashboard`}
        sub="Overview of client loans, company shares, collections, and repayment progress."
        headingId="fy-h-dashboard"
      />

      <DashStatGrid>
        <DashStatCard
          hero
          title="Total Loan Amount"
          value={metrics.totalLoanAmount}
          currency
          pill={`Loans: ${metrics.totalLoans}`}
          note={`${metrics.activeLoansCount} active · ${metrics.closedLoansCount} closed`}
          actionLabel="Open Loan Management"
          onOpen={() => onGo?.(APP_SECTIONS.LOAN_MANAGEMENT)}
        />
        <DashStatCard
          title="Total Receivable"
          value={metrics.totalReceivableAmount}
          currency
          pill={`Interest: ${formatINR(metrics.totalInterestAmount)}`}
          note={`Across ${metrics.totalInstallmentsCount} installments`}
          actionLabel="Open Loan Management"
          onOpen={() => onGo?.(APP_SECTIONS.LOAN_MANAGEMENT)}
        />
        <DashStatCard
          title="Received Amount"
          value={metrics.totalReceivedAmount}
          currency
          pill={`Count: ${metrics.receivedInstallmentsCount}`}
          note={
            metrics.totalTdsAmount > 0
              ? `TDS ${formatINR(metrics.totalTdsAmount)}`
              : `${dueSummary.todayCount} due today`
          }
          actionLabel="Open Due Tracker"
          onOpen={() => onGo?.(APP_SECTIONS.DUE_TRACKER)}
        />
        <DashStatCard
          title="Outstanding Balance"
          value={metrics.totalOutstandingBalance}
          currency
          pill={`Pending: ${metrics.pendingInstallmentsCount}`}
          note={
            metrics.overdueInstallmentsCount > 0
              ? `${metrics.overdueInstallmentsCount} overdue`
              : metrics.holdInstallmentsCount > 0
                ? `${metrics.holdInstallmentsCount} on hold`
                : "All schedules on track"
          }
          actionLabel="Open Due Tracker"
          onOpen={() => onGo?.(APP_SECTIONS.DUE_TRACKER)}
        />
      </DashStatGrid>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-12 xl:mt-4 xl:gap-4">
        <div className="md:col-span-7">
          <DashBarChart
            title="Company Share Allocation"
            subtitle="Principal invested across participating company accounts."
            items={companyShareBars}
            valueFormatter={formatINR}
            emptyHint="Create a client loan in Loan Management to populate company share metrics."
          />
        </div>

        <div className="md:col-span-5">
          <DashGauge
            title="Repayment Recovery Rate"
            subtitle="Received installments vs pending and hold/return across all loans."
            primaryPercent={metrics.repaymentPct}
            centerLabel="Recovered"
            segments={[
              {
                key: "received",
                label: "Received",
                value: metrics.receivedInstallmentsCount,
                stroke: "var(--fy-700)",
              },
              {
                key: "pending",
                label: "Pending",
                value: metrics.pendingInstallmentsCount,
                stroke: "var(--fy-400)",
              },
              {
                key: "hold-return",
                label: "Hold / Return",
                value: metrics.holdInstallmentsCount + metrics.returnInstallmentsCount,
                hatch: true,
              },
            ]}
          />
        </div>
      </div>

      <div className="mt-3 xl:mt-4">
        <DashQueueCard
          title="Recent Loans"
          subtitle="Click any loan to inspect company share details, split settlement, and repayment schedule."
          badgeText={`${filteredLoans.length} ${filteredLoans.length === 1 ? "loan" : "loans"}`}
          headerAction={
            <button
              type="button"
              onClick={() => onGo?.(APP_SECTIONS.LOAN_MANAGEMENT)}
              className="fy-focus inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-[12px] font-medium text-foreground transition-colors hover:bg-muted"
            >
              View all loans
            </button>
          }
          items={filteredLoans.slice(0, 6)}
          q={q}
          emptyTitle="No loan records yet"
          emptyDesc="Click Add Client to create a loan with company shares and a repayment schedule."
          getBadge={getLoanBadge}
          renderTitleBadges={(loan) => {
            const loanCode = loan.loanId || loan.requestCode;
            const tenureLabel = loan.tenureMonths
              ? `${loan.tenureMonths} ${loan.tenureMonths === 1 ? "Month" : "Months"}`
              : null;
            return (
              <>
                {loanCode ? (
                  <span className="rounded-md bg-card px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground shadow-[inset_0_0_0_1px_var(--border)]">
                    <Highlight text={loanCode} q={q} />
                  </span>
                ) : null}
                {tenureLabel ? (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {tenureLabel}
                  </span>
                ) : null}
              </>
            );
          }}
          renderMeta={(loan) => {
            const shares = (loan.allocations || [])
              .filter((a) => Number(a.principal ?? a.amount ?? 0) > 0)
              .map((a) => `${a.company} (${formatINR(a.principal ?? a.amount ?? 0)})`)
              .join(", ");
            const rep = computeLoanRepaymentSummary(loan);
            const totalInst = Array.isArray(loan.schedule) ? loan.schedule.length : 0;
            return `Loan Date: ${formatDisplayDate(loan.loanDate || loan.disbursedDate)} · Paid ${rep.receivedCount}/${totalInst}${
              shares ? ` · Shares: ${shares}` : ""
            }`;
          }}
          renderAmounts={(loan) => {
            const loanAmt = Number(loan.loanAmount ?? loan.disbursedAmount ?? 0);
            const recAmt = Number(loan.receivableAmount ?? 0);
            return (
              <div className="text-left sm:text-right">
                <p className="text-[13.5px] font-semibold tabular-nums text-[var(--fy-text)]">
                  {formatINR(recAmt)}
                </p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  Loan: {formatINR(loanAmt)}
                </p>
              </div>
            );
          }}
          onSelectItem={(loan) => onOpenIncentive?.(loan)}
          actionLabel="Open loan"
        />
      </div>
    </>
  );
}
