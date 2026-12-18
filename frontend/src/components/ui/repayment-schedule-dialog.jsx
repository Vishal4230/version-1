import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { motion } from "motion/react";
import { ArrowLeft, CalendarDays, Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { PortalContext } from "@/components/ui/incentive-filters";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { E_OUT } from "@/components/ui/view-motion";
import {
  buildDefaultRepaymentSchedule,
  evaluateRepaymentSchedule,
  formatINR,
  formatIndianNumberInput,
  parseIndianNumber,
} from "@/lib/loan-schedule";

function toIsoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseIsoDate(value) {
  if (!value) return undefined;
  const d = new Date(`${value}T12:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function ScheduleDatePicker({ id, value, onChange }) {
  const portalRef = useContext(PortalContext);
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => parseIsoDate(value), [value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        type="button"
        className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-input bg-card px-3 text-left text-[13.5px] font-medium text-foreground shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] outline-none transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--foreground)_20%,var(--border))] focus-visible:border-[var(--fy-600)] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarDays className="size-4 flex-none text-muted-foreground/75" strokeWidth={1.75} />
          <span className={selected ? "truncate tabular-nums text-foreground" : "truncate font-normal text-muted-foreground/75"}>
            {selected ? format(selected, "dd-MM-yyyy") : "Select date"}
          </span>
        </span>
      </PopoverTrigger>
      <PopoverContent container={portalRef} align="start" sideOffset={4} className="w-auto gap-1.5 rounded-xl p-2">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            if (!date) return;
            onChange(toIsoDate(date));
            setOpen(false);
          }}
          className="bg-transparent p-0 [--cell-radius:8px] [--cell-size:--spacing(7)]"
          classNames={{
            caption_label: "text-[13px] font-semibold select-none",
            today: "rounded-(--cell-radius) bg-[var(--fy-soft)] text-[var(--fy-text)] font-semibold",
            weekday: "flex-1 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--fy-faint)] select-none",
          }}
        />
        <div className="flex items-center justify-end border-t border-border pt-1.5">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="fy-focus rounded-full px-2.5 py-0.5 text-[11.5px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Close
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function mapInitialScheduleRows(loan) {
  const existing = Array.isArray(loan?.schedule) && loan.schedule.length > 0
    ? loan.schedule
    : buildDefaultRepaymentSchedule({
        loanDate: loan?.loanDate ?? loan?.disbursedDate,
        tenureMonths: loan?.tenureMonths ?? 1,
        receivableAmount: loan?.receivableAmount ?? 0,
      });

  return existing.map((row, idx) => ({
    id: row.id || `inst-${Date.now()}-${idx + 1}`,
    installmentNo: idx + 1,
    dueDate: row.dueDate || "",
    amount: formatIndianNumberInput(String(row.amount ?? 0)),
    paidAmount: Number(row.paidAmount || 0),
  }));
}

/**
 * Modal dialog for setting up (on loan creation) or editing a loan's official repayment schedule.
 */
export function RepaymentScheduleDialog({ loan, mode = "setup", onBack, onClose, onSave }) {
  const isEdit = mode === "edit";
  const [rows, setRows] = useState(() => mapInitialScheduleRows(loan));
  const [error, setError] = useState(null);
  const boxRef = useRef(null);
  const id = useId();

  useEffect(() => {
    const prev = document.activeElement;
    boxRef.current?.querySelector("input,button:not([tabindex='-1'])")?.focus();
    const handleKeyDown = (e) => {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("[data-slot=select-content],[data-slot=popover-content]")
      ) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      prev?.focus?.();
    };
  }, [onClose]);

  const totalReceivable = Number(loan?.receivableAmount ?? 0);
  const summary = useMemo(
    () => evaluateRepaymentSchedule(rows, totalReceivable),
    [rows, totalReceivable]
  );

  const updateRow = (rowId, patch) => {
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));
    setError(null);
  };

  const resetEqualSplit = () => {
    const count = Math.max(1, rows.length);
    const totalPaise = Math.max(0, Math.round(totalReceivable * 100));
    const basePaise = Math.floor(totalPaise / count);
    const remainder = totalPaise % count;

    setRows((prev) =>
      prev.map((row, idx) => {
        const nextPaise = idx < remainder ? basePaise + 1 : basePaise;
        return {
          ...row,
          amount: formatIndianNumberInput((nextPaise / 100).toString()),
        };
      })
    );
    setError(null);
  };

  const submitSchedule = () => {
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const numLabel = String(i + 1).padStart(2, "0");
      if (!row.dueDate) {
        setError(`Select a due date for Installment #${numLabel}.`);
        document.getElementById(`${id}-date-${row.id}`)?.focus();
        return;
      }
      const parsedAmount = parseIndianNumber(row.amount);
      if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
        setError(`Enter a valid amount for Installment #${numLabel}.`);
        document.getElementById(`${id}-amt-${row.id}`)?.focus();
        return;
      }
      if (row.paidAmount > 0 && parsedAmount + 0.001 < row.paidAmount) {
        setError(
          `Installment #${numLabel} cannot be less than its already-received amount (${formatINR(row.paidAmount)}).`
        );
        document.getElementById(`${id}-amt-${row.id}`)?.focus();
        return;
      }
    }

    if (!summary.isMatched) {
      setError(
        `Total scheduled amount (${formatINR(summary.totalScheduled)}) must equal Total Receivable (${formatINR(summary.totalReceivable)}).`
      );
      return;
    }

    const normalizedRows = rows.map((row, idx) => ({
      id: row.id,
      installmentNo: idx + 1,
      dueDate: row.dueDate,
      amount: Math.round(parseIndianNumber(row.amount) * 100) / 100,
    }));

    onSave(loan.id, normalizedRows);
  };

  const loanCode = loan?.loanId || loan?.requestCode || "Loan";
  const diffDisplay =
    summary.difference < 0
      ? `-${formatINR(Math.abs(summary.difference))}`
      : formatINR(summary.difference);

  return (
    <motion.div
      className="fixed inset-0 z-[65] grid place-items-center p-3 sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close dialog"
        className="absolute inset-0 cursor-default bg-black/50 backdrop-blur-[5px]"
        onClick={onClose}
      />
      <motion.form
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submitSchedule();
        }}
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16 } }}
        transition={{ duration: 0.28, ease: E_OUT }}
        className="relative flex max-h-[92dvh] w-full max-w-[680px] xl:max-w-[720px] flex-col overflow-hidden rounded-[22px] border border-border/90 bg-card text-foreground shadow-[0_28px_80px_-20px_rgb(10_18_13/0.42)]"
      >
        {/* Ambient Header */}
        <div className="relative border-b border-border px-4 py-4 sm:px-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(85%_85%_at_18%_0%,color-mix(in_srgb,var(--fy-400)_16%,transparent),transparent_72%)]"
          />
          <div className="relative flex items-center justify-between gap-3 sm:items-start sm:gap-4">
            <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
              <span className="grid size-10.5 flex-none place-items-center rounded-xl border border-[color-mix(in_srgb,var(--fy-600)_24%,transparent)] bg-[var(--fy-soft)] text-[var(--fy-text)]">
                <CalendarDays className="size-5" strokeWidth={1.85} />
              </span>
              <div className="min-w-0">
                <h2
                  id={`${id}-title`}
                  className="truncate text-[17px] font-semibold leading-tight tracking-[-0.025em] text-foreground sm:text-[18px] sm:leading-snug"
                >
                  {isEdit ? "Edit Repayment Schedule" : "Setup Repayment Schedule"}
                </h2>
                <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">
                  {isEdit ? `${loanCode} · ` : ""}
                  {loan?.clientName || "Client"} · {rows.length} monthly{" "}
                  {rows.length === 1 ? "installment" : "installments"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="fy-focus inline-flex size-8 flex-none items-center justify-center rounded-full bg-muted/65 text-muted-foreground transition-colors hover:bg-[var(--fy-rose-bg)] hover:text-[var(--fy-rose)]"
            >
              <X className="size-4" strokeWidth={1.95} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="fy-scroll flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          {/* 3-Card Summary Strip: Total Receivable, Total Scheduled Amount, Difference */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="min-w-0 rounded-xl border border-border/80 bg-muted/40 px-3 py-2.5 sm:px-3.5">
              <span className="block truncate text-[10px] font-medium uppercase tracking-[0.04em] text-muted-foreground sm:text-[11px]">
                Total Receivable
              </span>
              <span className="mt-0.5 block truncate text-[15px] font-semibold tabular-nums tracking-[-0.02em] text-foreground sm:text-[17px]">
                {formatINR(summary.totalReceivable)}
              </span>
            </div>

            <div className="min-w-0 rounded-xl border border-border/80 bg-muted/40 px-3 py-2.5 sm:px-3.5">
              <span className="block truncate text-[10px] font-medium uppercase tracking-[0.04em] text-muted-foreground sm:text-[11px]">
                Total Scheduled Amount
              </span>
              <span className="mt-0.5 block truncate text-[15px] font-semibold tabular-nums tracking-[-0.02em] text-foreground sm:text-[17px]">
                {formatINR(summary.totalScheduled)}
              </span>
            </div>

            <div
              className={`col-span-2 min-w-0 rounded-xl border px-3.5 py-2.5 sm:col-span-1 ${
                summary.isMatched
                  ? "border-[color-mix(in_srgb,var(--fy-600)_26%,transparent)] bg-[color-mix(in_srgb,var(--fy-soft)_72%,var(--card))]"
                  : "border-[color-mix(in_srgb,var(--fy-rose)_30%,transparent)] bg-[color-mix(in_srgb,var(--fy-rose-bg)_55%,var(--card))]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`block truncate text-[10px] font-medium uppercase tracking-[0.04em] sm:text-[11px] ${
                    summary.isMatched ? "text-[var(--fy-text)]" : "text-[var(--fy-rose)]"
                  }`}
                >
                  Difference
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    summary.isMatched
                      ? "bg-[var(--fy-soft)] text-[var(--fy-text)]"
                      : "bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]"
                  }`}
                >
                  {summary.isMatched
                    ? "Matched"
                    : summary.diffPaise > 0
                      ? "Short"
                      : "Excess"}
                </span>
              </div>
              <span
                className={`mt-0.5 block truncate text-[15px] font-semibold tabular-nums tracking-[-0.02em] sm:text-[17px] ${
                  summary.isMatched ? "text-[var(--fy-text)]" : "text-[var(--fy-rose)]"
                }`}
              >
                {diffDisplay}
              </span>
            </div>
          </div>

          {/* Installments Section */}
          <section aria-labelledby={`${id}-s1`}>
            <div className="mb-3.5 flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="inline-flex h-5 items-center rounded-md bg-[var(--fy-soft)] px-1.5 text-[11px] font-semibold tabular-nums text-[var(--fy-text)]">
                  01
                </span>
                <h3 id={`${id}-s1`} className="truncate text-[13px] font-semibold tracking-[-0.01em] text-foreground">
                  Monthly Installments
                </h3>
                <div aria-hidden="true" className="h-px flex-1 bg-border/80" />
              </div>
              <button
                type="button"
                onClick={resetEqualSplit}
                className="fy-focus inline-flex h-7 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <RotateCcw className="size-3" strokeWidth={2} />
                Split Equally
              </button>
            </div>

            <div className="grid gap-2.5">
              {rows.map((row, idx) => {
                const rowLabel = String(idx + 1).padStart(2, "0");
                return (
                  <div
                    key={row.id}
                    className="rounded-xl border border-border bg-muted/25 p-3 transition-colors hover:border-[color-mix(in_srgb,var(--fy-600)_25%,var(--border))]"
                  >
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold tabular-nums text-muted-foreground">
                        Installment #{rowLabel}
                      </span>
                      {row.paidAmount > 0 ? (
                        <span className="rounded-full bg-[var(--fy-soft)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--fy-text)]">
                          Received: {formatINR(row.paidAmount)}
                        </span>
                      ) : null}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <label
                          htmlFor={`${id}-date-${row.id}`}
                          className="text-[12px] font-medium text-muted-foreground"
                        >
                          Due Date <span className="text-[var(--fy-rose)]">*</span>
                        </label>
                        <ScheduleDatePicker
                          id={`${id}-date-${row.id}`}
                          value={row.dueDate}
                          onChange={(nextDate) => updateRow(row.id, { dueDate: nextDate })}
                        />
                      </div>

                      <div className="grid gap-1.5">
                        <label
                          htmlFor={`${id}-amt-${row.id}`}
                          className="text-[12px] font-medium text-muted-foreground"
                        >
                          Installment Amount (₹) <span className="text-[var(--fy-rose)]">*</span>
                        </label>
                        <div className="relative flex h-10 items-stretch overflow-hidden rounded-xl border border-input bg-card shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--foreground)_20%,var(--border))] focus-within:border-[var(--fy-600)] focus-within:ring-[3px] focus-within:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)]">
                          <span
                            aria-hidden="true"
                            className="flex select-none items-center border-r border-border bg-muted/45 px-3 text-[13px] font-semibold text-muted-foreground"
                          >
                            ₹
                          </span>
                          <input
                            id={`${id}-amt-${row.id}`}
                            type="text"
                            inputMode="decimal"
                            placeholder="0"
                            value={row.amount}
                            onChange={(e) =>
                              updateRow(row.id, {
                                amount: formatIndianNumberInput(e.target.value),
                              })
                            }
                            className="h-full w-full min-w-0 bg-transparent px-3 text-[13.5px] font-semibold tabular-nums text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/70"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {!summary.isMatched ? (
            <p className="rounded-lg border border-[color-mix(in_srgb,var(--fy-amber)_30%,transparent)] bg-[var(--fy-amber-bg)] px-3 py-2 text-[12px] font-medium text-[var(--fy-amber)]">
              Total Scheduled Amount must match Total Receivable ({formatINR(summary.totalReceivable)}) before saving.
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-[color-mix(in_srgb,var(--fy-rose)_28%,transparent)] bg-[var(--fy-rose-bg)] px-3 py-2 text-[12.5px] font-medium text-[var(--fy-rose)]"
            >
              {error}
            </p>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-3.5 sm:px-6">
          {!isEdit && onBack ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onBack}
              className="h-10 w-full rounded-lg border-border bg-card px-4 text-[13.5px] font-medium text-foreground hover:bg-muted sm:h-9 sm:w-auto"
            >
              <ArrowLeft className="mr-1.5 size-3.5" strokeWidth={2} />
              Back
            </Button>
          ) : (
            <span className="hidden sm:inline" />
          )}
          <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onClose}
              className="h-10 flex-1 rounded-lg border-border bg-card px-4 text-[13.5px] font-medium text-foreground hover:bg-muted sm:h-9 sm:flex-none"
            >
              Cancel
            </Button>
            <button
              type="submit"
              disabled={!summary.isMatched}
              className="fy-primary fy-focus inline-flex h-10 flex-[1.3] items-center justify-center gap-1.5 rounded-lg px-4 text-[13.5px] font-medium shadow-[0_1px_2px_0_rgb(13_24_17/0.2)] transition-[filter,transform,opacity] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 sm:h-9 sm:flex-none"
            >
              <Check className="size-3.5" strokeWidth={2.2} />
              {isEdit ? "Save Schedule" : "Save Loan"}
            </button>
          </div>
        </div>
      </motion.form>
    </motion.div>
  );
}
