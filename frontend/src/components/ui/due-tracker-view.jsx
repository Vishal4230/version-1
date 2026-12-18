import { Fragment, useContext, useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  CalendarDays,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { DashStatCard, DashStatGrid } from "@/components/dashboards/dashboard-shared";
import { PortalContext } from "@/components/ui/incentive-filters";
import {
  INSTALLMENT_STATUS_BADGE,
  InlineInstallmentPaymentEditor,
  PaymentDatePicker,
} from "@/components/ui/loan-detail-view";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TABLE_PAGE_SIZE,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
} from "@/components/ui/table";
import { Highlight, RiseTitle, cardV, fileV } from "@/components/ui/view-motion";
import {
  buildDueTrackerRows,
  computeDueTrackerSummary,
  filterDueTrackerRows,
  formatDisplayDate,
  formatINR,
  getLocalIsoDate,
} from "@/lib/loan-schedule";

const DUE_TABS = [
  { id: "today", label: "Today's Dues" },
  { id: "all", label: "All Schedules" },
];

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "pending", label: "Pending" },
  { value: "received", label: "Received" },
  { value: "hold", label: "Hold" },
  { value: "return", label: "Return" },
];

/**
 * Due Tracker workspace showing Today's Dues and All Schedules with inline EMI updates.
 */
export function DueTrackerView({
  q = "",
  loans = [],
  onUpdateInstallmentPayment,
  onOpenLoan,
}) {
  const filterId = useId();
  const portalRef = useContext(PortalContext);

  const [activeTab, setActiveTab] = useState("today");
  const [localSearch, setLocalSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editingRowKey, setEditingRowKey] = useState(null);
  const [page, setPage] = useState(1);

  const todayKey = getLocalIsoDate();

  const allRows = useMemo(
    () => buildDueTrackerRows(loans, todayKey),
    [loans, todayKey]
  );

  const todayRows = useMemo(
    () => allRows.filter((row) => row.isToday),
    [allRows]
  );

  const activeTabRows = activeTab === "today" ? todayRows : allRows;

  const summary = useMemo(
    () => computeDueTrackerSummary(allRows, activeTabRows),
    [allRows, activeTabRows]
  );

  const isAllTab = activeTab === "all";

  const filteredRows = useMemo(() => {
    let list = filterDueTrackerRows(allRows, {
      tab: activeTab,
      search: isAllTab ? localSearch : "",
      fromDate: isAllTab ? fromDate : "",
      toDate: isAllTab ? toDate : "",
      status: isAllTab ? statusFilter : "all",
    });

    if (String(q || "").trim()) {
      list = filterDueTrackerRows(list, {
        tab: activeTab,
        search: q,
      });
    }

    return list;
  }, [allRows, activeTab, isAllTab, localSearch, fromDate, toDate, statusFilter, q]);

  const hasLocalFilters = Boolean(
    isAllTab && (localSearch.trim() || fromDate || toDate || statusFilter !== "all")
  );

  const hasAnySearch = Boolean((isAllTab ? localSearch.trim() : "") || String(q || "").trim());
  const highlightQuery = ((isAllTab ? localSearch.trim() : "") || String(q || "").trim()).toLowerCase();

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / TABLE_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * TABLE_PAGE_SIZE;
    return filteredRows.slice(start, start + TABLE_PAGE_SIZE);
  }, [filteredRows, safePage]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setEditingRowKey(null);
    setPage(1);
  };

  const resetFilters = () => {
    setLocalSearch("");
    setFromDate("");
    setToDate("");
    setStatusFilter("all");
    setPage(1);
  };

  const toggleEditor = (rowKey) => {
    setEditingRowKey((prev) => (prev === rowKey ? null : rowKey));
  };

  const handleSaveInline = (row, payload) => {
    onUpdateInstallmentPayment?.(row.loanId, row.installmentId, payload);
    setEditingRowKey(null);
  };

  const todayDueNote =
    summary.todayCount === 0
      ? `No installments due on ${formatDisplayDate(todayKey)}`
      : `${summary.todayCount} ${summary.todayCount === 1 ? "installment" : "installments"} due today${
          summary.todayReceivedCount > 0 ? ` · ${summary.todayReceivedCount} received` : ""
        }`;

  const statusFilterLabel =
    STATUS_FILTER_OPTIONS.find((opt) => opt.value === statusFilter)?.label || "All Statuses";

  return (
    <>
      {/* Header + Tabs */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-1 sm:mb-5 sm:px-0">
        <div className="min-w-0">
          <RiseTitle text="Due Tracker" id="fy-h-due-tracker" />
          <motion.p variants={fileV} className="mt-1.5 hidden text-muted-foreground sm:block">
            Track today&apos;s EMI collections and full client repayment schedules in one place.
          </motion.p>
        </div>

        <motion.div
          variants={fileV}
          role="tablist"
          aria-label="Due Tracker views"
          className="inline-flex w-full items-center gap-1 rounded-2xl border border-border/80 bg-card p-1 shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] sm:w-auto"
        >
          {DUE_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const count = tab.id === "today" ? todayRows.length : allRows.length;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(tab.id)}
                className={`fy-focus inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-[12px] font-semibold transition-colors sm:flex-none sm:gap-2 sm:px-3.5 sm:text-[13px] ${
                  active
                    ? "bg-[var(--fy-600)] text-white shadow-[0_1px_2px_0_rgb(13_24_17/0.18)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums text-[11.5px] font-semibold ${
                    active ? "text-white/85" : "text-muted-foreground/80"
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </motion.div>
      </div>

      {/* 4 Summary Cards */}
      <div className="mb-4 sm:mb-5">
        <DashStatGrid>
          <DashStatCard
            hero
            title="Today's Due Amount"
            value={summary.todayDueAmount}
            currency
            note={todayDueNote}
            actionLabel="View today's dues"
            onOpen={() => handleTabChange("today")}
          />
          <DashStatCard
            title="Received Amount"
            value={summary.receivedAmount}
            currency
            pill={`Count: ${summary.receivedCount}`}
            note={summary.receivedTdsAmount > 0 ? `TDS ${formatINR(summary.receivedTdsAmount)}` : undefined}
            actionLabel="View received installments in All Schedules"
            onOpen={() => {
              setActiveTab("all");
              setStatusFilter("received");
              setEditingRowKey(null);
              setPage(1);
            }}
          />
          <DashStatCard
            title="Pending Amount"
            value={summary.pendingAmount}
            currency
            pill={`Count: ${summary.pendingCount}`}
            note={summary.pendingOverdueCount > 0 ? `${summary.pendingOverdueCount} overdue` : undefined}
            actionLabel="View pending installments in All Schedules"
            onOpen={() => {
              setActiveTab("all");
              setStatusFilter("pending");
              setEditingRowKey(null);
              setPage(1);
            }}
          />
          <DashStatCard
            title="Hold Amount"
            value={summary.holdAmount}
            currency
            pill={`Count: ${summary.holdCount}`}
            actionLabel="View on-hold installments in All Schedules"
            onOpen={() => {
              setActiveTab("all");
              setStatusFilter("hold");
              setEditingRowKey(null);
              setPage(1);
            }}
          />
        </DashStatGrid>
      </div>

      {/* Filters & Schedule Table Card */}
      <motion.section
        variants={cardV}
        aria-label={activeTab === "today" ? "Today's dues table" : "All schedules table"}
        className="flex flex-col overflow-hidden rounded-[20px] border border-border/80 bg-card shadow-[var(--fy-shadow)]"
      >
        {/* Filters Bar (All Schedules only) */}
        {isAllTab ? (
          <div className="border-b border-border/70 bg-muted/20 px-4 py-3.5 sm:px-6">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.4fr)_1fr_1fr_1fr] lg:items-end">
            {/* Search Filter */}
            <div className="grid gap-1">
              <label
                htmlFor={`${filterId}-search`}
                className="text-[11.5px] font-medium text-muted-foreground"
              >
                Search
              </label>
              <div className="relative flex h-9.5 items-center rounded-xl border border-input bg-card px-3 shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--foreground)_20%,var(--border))] focus-within:border-[var(--fy-600)] focus-within:ring-[3px] focus-within:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)]">
                <Search className="mr-2 size-3.5 flex-none text-muted-foreground/75" strokeWidth={1.85} />
                <input
                  id={`${filterId}-search`}
                  type="search"
                  autoComplete="off"
                  value={localSearch}
                  onChange={(e) => {
                    setLocalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search loan ID, drawee name, cheque..."
                  className="h-full w-full min-w-0 bg-transparent text-[13px] font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/75 [&::-webkit-search-cancel-button]:hidden"
                />
                {localSearch ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalSearch("");
                      setPage(1);
                    }}
                    aria-label="Clear search"
                    className="fy-focus ml-1 inline-flex size-5 flex-none items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-3" strokeWidth={2.2} />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Date Range: From */}
            <div className="grid gap-1">
              <label
                htmlFor={`${filterId}-from-date`}
                className="text-[11.5px] font-medium text-muted-foreground"
              >
                From Date
              </label>
              <PaymentDatePicker
                id={`${filterId}-from-date`}
                value={fromDate}
                clearable
                placeholder="From date"
                onChange={(next) => {
                  setFromDate(next);
                  setPage(1);
                }}
              />
            </div>

            {/* Date Range: To */}
            <div className="grid gap-1">
              <label
                htmlFor={`${filterId}-to-date`}
                className="text-[11.5px] font-medium text-muted-foreground"
              >
                To Date
              </label>
              <PaymentDatePicker
                id={`${filterId}-to-date`}
                value={toDate}
                clearable
                placeholder="To date"
                onChange={(next) => {
                  setToDate(next);
                  setPage(1);
                }}
              />
            </div>

            {/* Status Filter */}
            <div className="grid gap-1">
              <label
                htmlFor={`${filterId}-status`}
                className="text-[11.5px] font-medium text-muted-foreground"
              >
                Status
              </label>
              <div className="flex items-center gap-2">
                <Select
                  value={statusFilter}
                  onValueChange={(nextVal) => {
                    setStatusFilter(nextVal || "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id={`${filterId}-status`}
                    className="flex h-9.5 w-full items-center justify-between rounded-xl border border-input bg-card px-3 py-0 text-[13px] font-medium text-foreground shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--foreground)_20%,var(--border))] focus-visible:border-[var(--fy-600)] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)] data-[size=default]:h-9.5"
                  >
                    <SelectValue>{() => statusFilterLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent container={portalRef} align="start" sideOffset={4}>
                    {STATUS_FILTER_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {hasLocalFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    title="Reset filters"
                    aria-label="Reset due tracker filters"
                    className="fy-focus grid h-9.5 w-9.5 flex-none place-items-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <RotateCcw className="size-3.5" strokeWidth={2} />
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
        ) : null}

        {/* Empty State */}
        {filteredRows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex max-w-md flex-col items-center gap-2.5">
              <span className="grid size-11 place-items-center rounded-2xl bg-[var(--fy-soft)] text-[var(--fy-text)]">
                <CalendarDays className="size-5" strokeWidth={1.85} />
              </span>
              <h2 className="text-[15px] font-semibold text-foreground">
                {activeTabRows.length === 0
                  ? activeTab === "today"
                    ? `No installments due today (${formatDisplayDate(todayKey)})`
                    : "No repayment schedules available"
                  : "No schedules match your filters"}
              </h2>
              <p className="text-[13px] text-muted-foreground">
                {activeTabRows.length === 0 && activeTab === "today" && allRows.length > 0
                  ? "Switch to All Schedules to view past, upcoming, or overdue installments across all clients."
                  : hasAnySearch || hasLocalFilters
                    ? "Try adjusting or resetting your search, date range, status, or overdue filters."
                    : "Create a loan in Loan Management to start tracking installment due dates."}
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                {hasLocalFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="fy-focus inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-[12.5px] font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <RotateCcw className="size-3.5" strokeWidth={2} />
                    Reset Filters
                  </button>
                ) : null}
                {activeTab === "today" && allRows.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleTabChange("all")}
                    className="fy-primary fy-focus inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-semibold"
                  >
                    View All Schedules ({allRows.length})
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Mobile & Small Tablet Card List */}
            <div className="grid grid-cols-1 divide-y divide-border/70 sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:p-4 md:hidden">
              {pagedRows.map((row) => {
                const statusBadge =
                  INSTALLMENT_STATUS_BADGE[row.status] || INSTALLMENT_STATUS_BADGE.pending;
                const isExpanded = editingRowKey === row.key;
                const inst = row.installment;

                return (
                  <div
                    key={row.key}
                    className={`space-y-2.5 p-3.5 text-[12.5px] sm:rounded-2xl sm:border sm:border-border/75 sm:bg-card ${
                      isExpanded ? "sm:col-span-2" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenLoan?.(row.loan)}
                            className="fy-focus rounded text-left text-[12.5px] font-semibold tabular-nums text-[var(--fy-text)] hover:underline"
                          >
                            <Highlight text={row.loanCode} q={highlightQuery} />
                          </button>
                          <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                            · #{String(row.installmentNo).padStart(2, "0")}
                          </span>
                          {row.isOverdue ? (
                            <span className="text-[11px] font-semibold text-[var(--fy-rose)]">
                              · Overdue
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-[14px] font-semibold text-foreground">
                          <Highlight text={row.clientName} q={highlightQuery} />
                        </p>
                      </div>

                      <div className="flex flex-none items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleEditor(row.key)}
                          aria-expanded={isExpanded}
                          className={`fy-focus inline-flex h-8 items-center rounded-lg border px-2.5 text-[11.5px] font-semibold transition-colors ${
                            isExpanded
                              ? "border-[var(--fy-600)] bg-[var(--fy-soft)] text-[var(--fy-text)]"
                              : "border-border bg-card text-foreground hover:bg-muted"
                          }`}
                        >
                          {isExpanded ? "Close" : "Update"}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
                      <span className="tabular-nums">
                        Due:{" "}
                        <strong className="font-semibold text-foreground">
                          {formatDisplayDate(row.dueDate)}
                        </strong>
                      </span>
                      {row.status === "received" && inst.receivedDate ? (
                        <span className="truncate tabular-nums">
                          Paid {formatDisplayDate(inst.receivedDate)}
                        </span>
                      ) : row.status === "hold" && inst.holdReason ? (
                        <span className="max-w-[180px] truncate text-[var(--fy-amber)]">
                          {inst.holdReason}
                        </span>
                      ) : row.status === "return" ? (
                        <span className="max-w-[180px] truncate text-[var(--fy-rose)]">
                          {inst.receivedDate ? `${formatDisplayDate(inst.receivedDate)} · ` : ""}
                          {inst.paymentMode
                            ? `${inst.paymentMode}${
                                inst.paymentMode === "Cheque" && inst.chequeNumber
                                  ? ` #${inst.chequeNumber}`
                                  : ""
                              }`
                            : "Returned"}
                        </span>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-muted/40 p-2.5 min-[460px]:grid-cols-4">
                      <div className="min-w-0">
                        <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                          Due Amt
                        </span>
                        <span className="block truncate font-semibold tabular-nums text-foreground">
                          {formatINR(row.dueAmount)}
                        </span>
                      </div>
                      <div className="min-w-0 text-right min-[460px]:text-left">
                        <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                          Received
                        </span>
                        <span className="block truncate font-medium tabular-nums text-[var(--fy-text)]">
                          {formatINR(row.receivedAmount)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                          TDS
                        </span>
                        <span className="block truncate font-medium tabular-nums text-foreground">
                          {formatINR(row.tdsAmount)}
                        </span>
                      </div>
                      <div className="min-w-0 text-right">
                        <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                          Balance
                        </span>
                        <span className="block truncate font-medium tabular-nums text-foreground">
                          {formatINR(row.balance)}
                        </span>
                      </div>
                    </div>

                    {isExpanded ? (
                      <InlineInstallmentPaymentEditor
                        key={`dt-mobile-editor-${row.key}-${inst.updatedAt || ""}`}
                        installment={inst}
                        contextLabel={`${row.loanCode} · ${row.clientName}`}
                        onCancel={() => setEditingRowKey(null)}
                        onSave={(payload) => handleSaveInline(row, payload)}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:flex md:flex-1 md:flex-col">
              <Table stable className="min-w-[1060px] text-left">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-14 pl-6 pr-3">#</TableHead>
                    <TableHead>Loan ID</TableHead>
                    <TableHead>Drawee Name</TableHead>
                    <TableHead>Installment</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead className="text-right">Due Amount</TableHead>
                    <TableHead className="text-right">Received Amount</TableHead>
                    <TableHead className="text-right">TDS</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="w-24 pr-6 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedRows.map((row, idx) => {
                    const rowNum = (safePage - 1) * TABLE_PAGE_SIZE + idx + 1;
                    const statusBadge =
                      INSTALLMENT_STATUS_BADGE[row.status] ||
                      INSTALLMENT_STATUS_BADGE.pending;
                    const isExpanded = editingRowKey === row.key;
                    const inst = row.installment;
                    const dateTooltip =
                      row.status === "received" && inst.receivedDate
                        ? `Paid ${formatDisplayDate(inst.receivedDate)}${
                            inst.paymentMode ? ` · ${inst.paymentMode}` : ""
                          }${
                            inst.paymentMode === "Cheque" && inst.chequeNumber
                              ? ` #${inst.chequeNumber}`
                              : ""
                          }`
                        : row.status === "hold" && inst.holdReason
                          ? `${
                              inst.receivedDate
                                ? `${formatDisplayDate(inst.receivedDate)} · `
                                : ""
                            }${inst.holdReason}`
                          : row.status === "return"
                            ? `${
                                inst.receivedDate
                                  ? `${formatDisplayDate(inst.receivedDate)} · `
                                  : ""
                              }${inst.paymentMode || "Returned"}`
                            : row.isOverdue
                              ? "Overdue"
                              : undefined;

                    return (
                      <Fragment key={row.key}>
                        <TableRow className={isExpanded ? "bg-muted/30" : undefined}>
                          <TableCell className="pl-6 pr-3 text-[13px] tabular-nums text-muted-foreground">
                            {String(rowNum).padStart(2, "0")}
                          </TableCell>
                          <TableCell className="font-semibold tabular-nums text-foreground">
                            <button
                              type="button"
                              onClick={() => onOpenLoan?.(row.loan)}
                              className="fy-focus rounded text-left text-foreground transition-colors hover:text-[var(--fy-text)] hover:underline"
                            >
                              <Highlight text={row.loanCode} q={highlightQuery} />
                            </button>
                          </TableCell>
                          <TableCell className="font-normal text-foreground">
                            <Highlight text={row.clientName} q={highlightQuery} />
                          </TableCell>
                          <TableCell className="font-normal tabular-nums text-foreground">
                            #{String(row.installmentNo).padStart(2, "0")}
                          </TableCell>
                          <TableCell
                            title={dateTooltip}
                            className={`tabular-nums ${
                              row.isOverdue
                                ? "font-medium text-[var(--fy-rose)]"
                                : "font-normal text-muted-foreground"
                            }`}
                          >
                            {formatDisplayDate(row.dueDate)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-foreground">
                            {formatINR(row.dueAmount)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-[var(--fy-text)]">
                            {formatINR(row.receivedAmount)}
                          </TableCell>
                          <TableCell className="text-right font-normal tabular-nums text-muted-foreground">
                            {formatINR(row.tdsAmount)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-foreground">
                            {formatINR(row.balance)}
                          </TableCell>
                          <TableCell className="text-center">
                            <span
                              className={`inline-flex items-center rounded-full px-3 py-0.5 text-[11.5px] font-medium ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          </TableCell>
                          <TableCell className="pr-6 text-right">
                            <button
                              type="button"
                              onClick={() => toggleEditor(row.key)}
                              aria-expanded={isExpanded}
                              className={`fy-focus inline-flex h-7.5 items-center rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                                isExpanded
                                  ? "border-[var(--fy-600)] bg-[var(--fy-soft)] text-[var(--fy-text)]"
                                  : "border-border bg-card text-foreground hover:bg-muted"
                              }`}
                            >
                              {isExpanded ? "Close" : "Update"}
                            </button>
                          </TableCell>
                        </TableRow>

                        {isExpanded ? (
                          <TableRow data-empty="true" className="bg-transparent hover:bg-transparent">
                            <TableCell
                              colSpan={11}
                              className="bg-muted/15 px-6 py-4 whitespace-normal"
                            >
                              <InlineInstallmentPaymentEditor
                                key={`dt-desktop-editor-${row.key}-${inst.updatedAt || ""}`}
                                installment={inst}
                                contextLabel={`${row.loanCode} · ${row.clientName}`}
                                onCancel={() => setEditingRowKey(null)}
                                onSave={(payload) => handleSaveInline(row, payload)}
                              />
                            </TableCell>
                          </TableRow>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <TablePagination
              page={safePage}
              totalItems={filteredRows.length}
              pageSize={TABLE_PAGE_SIZE}
              onPageChange={(nextPage) => {
                setEditingRowKey(null);
                setPage(nextPage);
              }}
            />
          </>
        )}
      </motion.section>
    </>
  );
}
