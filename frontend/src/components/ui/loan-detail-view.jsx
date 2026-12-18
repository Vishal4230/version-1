import { Fragment, useContext, useId, useMemo, useState } from "react";
import { format } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import {
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  PauseCircle,
  Pencil,
  Receipt,
  Wallet,
  X,
} from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { PortalContext } from "@/components/ui/incentive-filters";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { E_IN, E_OUT, RiseTitle } from "@/components/ui/view-motion";
import {
  computeLoanRepaymentSummary,
  formatDisplayDate,
  formatINR,
  formatIndianNumberInput,
  normalizeInstallmentStatus,
  parseIndianNumber,
} from "@/lib/loan-schedule";

export const INSTALLMENT_STATUS_BADGE = {
  received: {
    label: "Received",
    cls: "bg-[var(--fy-soft)] text-[var(--fy-text)]",
  },
  hold: {
    label: "Hold",
    cls: "bg-[var(--fy-amber-bg)] text-[var(--fy-amber)]",
  },
  return: {
    label: "Return",
    cls: "bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]",
  },
  pending: {
    label: "Pending",
    cls: "bg-muted text-muted-foreground",
  },
};

const PAYMENT_MODE_OPTIONS = ["Cheque", "RTGS"];

const detailBlockV = {
  hidden: { opacity: 0, y: -14 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: E_OUT, delay },
  }),
};

const detailTabV = {
  hidden: { opacity: 0, y: -14 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: E_OUT, delay },
  }),
  exit: { opacity: 0, y: 10, transition: { duration: 0.18, ease: E_IN } },
};

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function toIsoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseIsoDate(value) {
  if (!value) return undefined;
  const d = new Date(`${value}T12:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function PaymentDatePicker({
  id,
  value,
  onChange,
  placeholder = "Select date",
  clearable = false,
  className = "",
}) {
  const portalRef = useContext(PortalContext);
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => parseIsoDate(value), [value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        type="button"
        className={`flex h-9.5 w-full items-center justify-between gap-2 rounded-xl border border-input bg-card px-3 text-left text-[13px] font-medium text-foreground shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] outline-none transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--foreground)_20%,var(--border))] focus-visible:border-[var(--fy-600)] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)] ${className}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarDays className="size-3.5 flex-none text-muted-foreground/75" strokeWidth={1.8} />
          <span
            className={
              selected
                ? "truncate tabular-nums text-foreground"
                : "truncate font-normal text-muted-foreground/75"
            }
          >
            {selected ? format(selected, "dd-MM-yyyy") : placeholder}
          </span>
        </span>
      </PopoverTrigger>
      <PopoverContent
        container={portalRef}
        align="start"
        sideOffset={4}
        className="w-auto gap-1.5 rounded-xl p-2"
      >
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
            weekday:
              "flex-1 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--fy-faint)] select-none",
          }}
        />
        <div
          className={`flex items-center border-t border-border pt-1.5 ${
            clearable && selected ? "justify-between" : "justify-end"
          }`}
        >
          {clearable && selected ? (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="fy-focus rounded-full px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--fy-rose)] hover:bg-[var(--fy-rose-bg)]"
            >
              Clear
            </button>
          ) : null}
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

function createInitialDraft(inst) {
  const rawStatus = normalizeInstallmentStatus(inst?.status);
  const status =
    rawStatus === "received" || rawStatus === "hold" || rawStatus === "return"
      ? rawStatus
      : "";
  const emiAmount = Math.max(0, Math.round(Number(inst?.amount || 0) * 100) / 100);
  const existingTds =
    rawStatus === "received"
      ? Number(inst?.tdsAmount ?? 0)
      : Number(inst?.draftTdsAmount ?? 0);
  const safeTds = Number.isFinite(existingTds) && existingTds >= 0 ? existingTds : 0;
  const computedDefaultReceived = Math.max(
    0,
    Math.round((emiAmount - safeTds) * 100) / 100
  );
  const hasSavedDraftReceived =
    inst?.draftReceivedAmount !== null &&
    inst?.draftReceivedAmount !== undefined &&
    inst?.draftReceivedAmount !== "" &&
    Number.isFinite(Number(inst.draftReceivedAmount)) &&
    (Number(inst.draftReceivedAmount) > 0 || safeTds >= emiAmount);
  const existingReceived =
    rawStatus === "received" && Number.isFinite(Number(inst?.receivedAmount))
      ? Number(inst.receivedAmount)
      : hasSavedDraftReceived
        ? Number(inst.draftReceivedAmount)
        : computedDefaultReceived;

  return {
    status,
    tdsAmount: formatIndianNumberInput(String(safeTds)),
    receivedAmount: formatIndianNumberInput(String(existingReceived)),
    receivedDate:
      rawStatus === "received" || rawStatus === "hold" || rawStatus === "return"
        ? inst?.receivedDate || todayIso()
        : "",
    paymentMode:
      inst?.paymentMode === "Cheque" || inst?.paymentMode === "RTGS"
        ? inst.paymentMode
        : "",
    chequeNumber:
      inst?.paymentMode === "Cheque" ? String(inst?.chequeNumber ?? "") : "",
    holdReason: rawStatus === "hold" ? String(inst?.holdReason ?? "") : "",
    comments: String(inst?.comments ?? ""),
  };
}

export function InlineInstallmentPaymentEditor({
  installment,
  contextLabel = "",
  onSave,
  onCancel,
}) {
  const formId = useId();
  const portalRef = useContext(PortalContext);
  const emiAmount = Math.max(0, Math.round(Number(installment?.amount || 0) * 100) / 100);
  const [draft, setDraft] = useState(() => createInitialDraft(installment));
  const [error, setError] = useState(null);

  const handleStatusChange = (nextStatus) => {
    setError(null);
    const resolvedStatus =
      nextStatus === "received" || nextStatus === "hold" || nextStatus === "return"
        ? nextStatus
        : "";
    setDraft((prev) => {
      if (resolvedStatus === "received") {
        const parsedTds = parseIndianNumber(prev.tdsAmount);
        const tdsNum = Number.isFinite(parsedTds) && parsedTds >= 0 ? parsedTds : 0;
        const nextReceived = Math.max(
          0,
          Math.round((emiAmount - tdsNum) * 100) / 100
        );
        return {
          ...prev,
          status: "received",
          tdsAmount: prev.tdsAmount === "" ? "0" : prev.tdsAmount,
          receivedAmount:
            prev.receivedAmount === ""
              ? formatIndianNumberInput(String(nextReceived))
              : prev.receivedAmount,
          receivedDate: prev.receivedDate || todayIso(),
        };
      }
      if (resolvedStatus === "hold") {
        return {
          ...prev,
          status: "hold",
          receivedDate: prev.receivedDate || todayIso(),
        };
      }
      if (resolvedStatus === "return") {
        return {
          ...prev,
          status: "return",
          receivedDate: prev.receivedDate || todayIso(),
        };
      }
      return {
        ...prev,
        status: "",
        receivedDate: "",
      };
    });
  };

  const handleTdsChange = (rawValue) => {
    setError(null);
    const formattedTds = formatIndianNumberInput(rawValue);
    const parsedTds = parseIndianNumber(formattedTds);
    const tdsNum = Number.isFinite(parsedTds) && parsedTds >= 0 ? parsedTds : 0;
    const nextReceived = Math.max(
      0,
      Math.round((emiAmount - tdsNum) * 100) / 100
    );

    setDraft((prev) => ({
      ...prev,
      tdsAmount: formattedTds,
      receivedAmount: formatIndianNumberInput(String(nextReceived)),
    }));
  };

  const handlePaymentModeChange = (mode) => {
    setError(null);
    setDraft((prev) => ({
      ...prev,
      paymentMode: mode,
      chequeNumber: mode === "RTGS" ? "" : prev.chequeNumber,
    }));
  };

  const handleSubmit = (e) => {
    e?.preventDefault?.();
    setError(null);

    const tdsNum = draft.tdsAmount === "" ? 0 : parseIndianNumber(draft.tdsAmount);
    if (!Number.isFinite(tdsNum) || tdsNum < 0) {
      setError("Enter a valid TDS Amount (0 or greater).");
      return;
    }
    if (Math.round(tdsNum * 100) > Math.round(emiAmount * 100)) {
      setError(`TDS Amount cannot exceed the EMI amount (${formatINR(emiAmount)}).`);
      return;
    }
    const receivedNum =
      draft.receivedAmount === "" ? 0 : parseIndianNumber(draft.receivedAmount);
    if (!Number.isFinite(receivedNum) || receivedNum < 0) {
      setError("Enter a valid Received Amount.");
      return;
    }
    if (Math.round((receivedNum + tdsNum) * 100) > Math.round(emiAmount * 100)) {
      setError(
        `Received Amount + TDS Amount cannot exceed the EMI amount (${formatINR(emiAmount)}).`
      );
      return;
    }

    if (draft.status === "received") {
      if (!draft.receivedDate) {
        setError("Select a Received Date.");
        return;
      }
      if (draft.paymentMode !== "Cheque" && draft.paymentMode !== "RTGS") {
        setError("Select a Payment Mode (Cheque or RTGS).");
        return;
      }
      if (draft.paymentMode === "Cheque" && !draft.chequeNumber.trim()) {
        setError("Enter the Cheque Number.");
        return;
      }

      onSave({
        status: "received",
        receivedAmount: Math.round(receivedNum * 100) / 100,
        tdsAmount: Math.round(tdsNum * 100) / 100,
        receivedDate: draft.receivedDate,
        paymentMode: draft.paymentMode,
        chequeNumber: draft.paymentMode === "Cheque" ? draft.chequeNumber.trim() : "",
        comments: draft.comments,
      });
      return;
    }

    if (draft.status === "hold") {
      if (!draft.holdReason.trim()) {
        setError("Enter a Hold Reason.");
        return;
      }
      onSave({
        status: "hold",
        holdReason: draft.holdReason,
        draftReceivedAmount: Math.round(receivedNum * 100) / 100,
        draftTdsAmount: Math.round(tdsNum * 100) / 100,
        receivedDate: draft.receivedDate,
        paymentMode: draft.paymentMode,
        chequeNumber: draft.paymentMode === "Cheque" ? draft.chequeNumber.trim() : "",
        comments: draft.comments,
      });
      return;
    }

    if (draft.status === "return") {
      if (draft.paymentMode === "Cheque" && !draft.chequeNumber.trim()) {
        setError("Enter the Cheque Number.");
        return;
      }
      onSave({
        status: "return",
        draftReceivedAmount: Math.round(receivedNum * 100) / 100,
        draftTdsAmount: Math.round(tdsNum * 100) / 100,
        receivedDate: draft.receivedDate,
        paymentMode: draft.paymentMode,
        chequeNumber: draft.paymentMode === "Cheque" ? draft.chequeNumber.trim() : "",
        comments: draft.comments,
      });
      return;
    }

    if (draft.paymentMode === "Cheque" && !draft.chequeNumber.trim()) {
      setError("Enter the Cheque Number.");
      return;
    }

    onSave({
      status: "pending",
      draftReceivedAmount: Math.round(receivedNum * 100) / 100,
      draftTdsAmount: Math.round(tdsNum * 100) / 100,
      receivedDate: "",
      paymentMode: draft.paymentMode,
      chequeNumber: draft.paymentMode === "Cheque" ? draft.chequeNumber.trim() : "",
      comments: draft.comments,
    });
  };

  const instLabel = String(installment?.installmentNo ?? 1).padStart(2, "0");

  return (
    <div className="rounded-2xl border border-[color-mix(in_srgb,var(--fy-600)_24%,var(--border))] bg-muted/35 p-3.5 sm:p-4">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 pb-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-foreground">
            Update Installment #{instLabel}
          </p>
          <p className="text-[11.5px] tabular-nums text-muted-foreground">
            {contextLabel ? (
              <>
                <span className="font-semibold text-foreground/85">{contextLabel}</span>
                <span aria-hidden="true"> · </span>
              </>
            ) : null}
            Due {formatDisplayDate(installment?.dueDate)} · EMI Amount {formatINR(emiAmount)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="grid gap-1.5">
            <label
              htmlFor={`${formId}-received-amount`}
              className="text-[12px] font-medium text-muted-foreground"
            >
              Received Amount (₹)
            </label>
            <div className="relative flex h-9.5 items-stretch overflow-hidden rounded-xl border border-input bg-card shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] focus-within:border-[var(--fy-600)] focus-within:ring-[3px] focus-within:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)]">
              <span
                aria-hidden="true"
                className="flex select-none items-center border-r border-border bg-muted/45 px-2.5 text-[12.5px] font-semibold text-muted-foreground"
              >
                ₹
              </span>
              <input
                id={`${formId}-received-amount`}
                type="text"
                inputMode="decimal"
                value={draft.receivedAmount}
                onChange={(e) => {
                  setError(null);
                  setDraft((prev) => ({
                    ...prev,
                    receivedAmount: formatIndianNumberInput(e.target.value),
                  }));
                }}
                className="h-full w-full min-w-0 bg-transparent px-3 text-[13px] font-semibold tabular-nums text-foreground outline-none"
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <label
              htmlFor={`${formId}-tds-amount`}
              className="text-[12px] font-medium text-muted-foreground"
            >
              TDS Amount (₹)
            </label>
            <div className="relative flex h-9.5 items-stretch overflow-hidden rounded-xl border border-input bg-card shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] focus-within:border-[var(--fy-600)] focus-within:ring-[3px] focus-within:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)]">
              <span
                aria-hidden="true"
                className="flex select-none items-center border-r border-border bg-muted/45 px-2.5 text-[12.5px] font-semibold text-muted-foreground"
              >
                ₹
              </span>
              <input
                id={`${formId}-tds-amount`}
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={draft.tdsAmount}
                onChange={(e) => handleTdsChange(e.target.value)}
                className="h-full w-full min-w-0 bg-transparent px-3 text-[13px] font-semibold tabular-nums text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/70"
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <label
              htmlFor={`${formId}-received-date`}
              className="text-[12px] font-medium text-muted-foreground"
            >
              Received Date
            </label>
            <PaymentDatePicker
              id={`${formId}-received-date`}
              value={draft.receivedDate}
              onChange={(nextDate) => {
                setError(null);
                setDraft((prev) => ({ ...prev, receivedDate: nextDate }));
              }}
            />
          </div>
        </div>

        <div
          className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
            draft.paymentMode === "Cheque" ? "lg:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          <div className="grid gap-1.5">
            <span className="text-[12px] font-medium text-muted-foreground">
              Payment Mode
            </span>
            <div className="grid h-9.5 grid-cols-2 gap-1.5 rounded-xl border border-input bg-card p-1 shadow-[0_1px_2px_0_rgb(19_26_21/0.04)]">
              {PAYMENT_MODE_OPTIONS.map((mode) => {
                const active = draft.paymentMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handlePaymentModeChange(mode)}
                    className={`fy-focus rounded-lg text-[12.5px] font-semibold transition-colors ${
                      active
                        ? "bg-[var(--fy-soft)] text-[var(--fy-text)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--fy-600)_35%,transparent)]"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          {draft.paymentMode === "Cheque" ? (
            <div className="grid gap-1.5">
              <label
                htmlFor={`${formId}-cheque-no`}
                className="text-[12px] font-medium text-muted-foreground"
              >
                Cheque Number <span className="text-[var(--fy-rose)]">*</span>
              </label>
              <input
                id={`${formId}-cheque-no`}
                type="text"
                autoComplete="off"
                placeholder="e.g. 004512"
                value={draft.chequeNumber}
                onChange={(e) => {
                  setError(null);
                  setDraft((prev) => ({ ...prev, chequeNumber: e.target.value }));
                }}
                className="h-9.5 w-full rounded-xl border border-input bg-card px-3 text-[13px] font-medium tabular-nums text-foreground shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] outline-none transition-[border-color,box-shadow] placeholder:font-normal placeholder:text-muted-foreground/70 focus:border-[var(--fy-600)] focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)]"
              />
            </div>
          ) : null}

          <div className="grid gap-1.5">
            <label
              htmlFor={`${formId}-comments`}
              className="text-[12px] font-medium text-muted-foreground"
            >
              Comments
            </label>
            <input
              id={`${formId}-comments`}
              type="text"
              placeholder="Optional payment note"
              value={draft.comments}
              onChange={(e) => {
                setError(null);
                setDraft((prev) => ({ ...prev, comments: e.target.value }));
              }}
              className="h-9.5 w-full rounded-xl border border-input bg-card px-3 text-[13px] text-foreground shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus:border-[var(--fy-600)] focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)]"
            />
          </div>

          <div className="grid gap-1.5">
            <label
              htmlFor={`${formId}-status`}
              className="text-[12px] font-medium text-muted-foreground"
            >
              Status
            </label>
            <Select
              value={draft.status || "pending"}
              onValueChange={(nextVal) =>
                handleStatusChange(nextVal === "pending" ? "" : nextVal || "")
              }
            >
              <SelectTrigger
                id={`${formId}-status`}
                className="flex h-9.5 w-full items-center justify-between rounded-xl border border-input bg-card px-3 py-0 text-[13px] font-medium text-foreground shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--foreground)_20%,var(--border))] focus-visible:border-[var(--fy-600)] focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)] data-[size=default]:h-9.5"
              >
                <SelectValue placeholder="Pending (Select status)">
                  {(val) =>
                    val === "received" ? (
                      <span className="font-semibold text-[var(--fy-text)]">
                        Received
                      </span>
                    ) : val === "hold" ? (
                      <span className="font-semibold text-[var(--fy-amber)]">
                        Hold
                      </span>
                    ) : val === "return" ? (
                      <span className="font-semibold text-[var(--fy-rose)]">
                        Return
                      </span>
                    ) : (
                      <span className="font-normal text-muted-foreground/85">
                        Pending (Select status)
                      </span>
                    )
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent container={portalRef} align="start" sideOffset={4}>
                <SelectItem value="pending">Pending (Clear status)</SelectItem>
                <SelectItem value="received">Received</SelectItem>
                <SelectItem value="hold">Hold</SelectItem>
                <SelectItem value="return">Return</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {draft.status === "hold" ? (
          <div className="space-y-2.5 pt-0.5">
            <div className="grid gap-1.5">
              <label
                htmlFor={`${formId}-hold-reason`}
                className="text-[12px] font-medium text-muted-foreground"
              >
                Hold Reason <span className="text-[var(--fy-rose)]">*</span>
              </label>
              <input
                id={`${formId}-hold-reason`}
                type="text"
                placeholder="Reason for placing installment on hold"
                value={draft.holdReason}
                onChange={(e) => {
                  setError(null);
                  setDraft((prev) => ({ ...prev, holdReason: e.target.value }));
                }}
                className="h-9.5 w-full rounded-xl border border-input bg-card px-3 text-[13px] text-foreground shadow-[0_1px_2px_0_rgb(19_26_21/0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus:border-[var(--fy-600)] focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--fy-600)_15%,transparent)]"
              />
            </div>
            <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--fy-amber)]">
              <PauseCircle className="size-3.5 shrink-0" strokeWidth={2} />
              Placing an installment on Hold does not reduce the outstanding balance.
            </p>
          </div>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-[color-mix(in_srgb,var(--fy-rose)_28%,transparent)] bg-[var(--fy-rose-bg)] px-3 py-2 text-[12px] font-medium text-[var(--fy-rose)]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-3.5 flex w-full flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3 sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none">
        <button
          type="button"
          onClick={onCancel}
          className="fy-focus inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-border bg-card px-3.5 text-[12.5px] font-medium text-foreground transition-colors hover:bg-muted sm:h-8.5"
        >
          <X className="size-3.5" strokeWidth={2} />
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="fy-primary fy-focus inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-[12.5px] font-semibold shadow-[0_1px_2px_0_rgb(13_24_17/0.2)] transition-[filter,transform] active:translate-y-px sm:h-8.5"
        >
          <Check className="size-3.5" strokeWidth={2.2} />
          Save
        </button>
      </div>
    </div>
  );
}

/**
 * Client & Loan Details page rendered when opening a loan record from Loan Management.
 */
export function LoanDetailView({
  record,
  onBack,
  onEditSchedule,
  onUpdateInstallmentPayment,
  onUpdateTdsSettlement,
}) {
  const [activeTab, setActiveTab] = useState("shares");
  const [hasSwitchedTab, setHasSwitchedTab] = useState(false);
  const [prevRecordId, setPrevRecordId] = useState(record?.id ?? "");
  const [editingInstallmentId, setEditingInstallmentId] = useState(null);
  const tdsDateId = useId();

  if ((record?.id ?? "") !== prevRecordId) {
    setPrevRecordId(record?.id ?? "");
    setActiveTab("shares");
    setHasSwitchedTab(false);
    setEditingInstallmentId(null);
  }

  const loanCode = record?.loanId || record?.requestCode || "Loan";
  const clientName = record?.clientName || "Client";
  const loanDate = record?.loanDate || record?.disbursedDate || "";
  const loanAmount = Number(record?.loanAmount ?? record?.disbursedAmount ?? 0);
  const receivableAmount = Number(record?.receivableAmount ?? 0);
  const interestAmount = Number(
    record?.interestAmount ?? Math.max(0, receivableAmount - loanAmount)
  );
  const tenureMonths = Number(record?.tenureMonths || 0);
  const schedule = Array.isArray(record?.schedule) ? record.schedule : [];
  const paymentHistory = Array.isArray(record?.paymentHistory)
    ? record.paymentHistory
    : [];

  const summary = computeLoanRepaymentSummary(record);
  const tdsSettlement = record?.tdsSettlement || {
    confirmed: false,
    receivedDate: "",
  };
  const showTdsConfirmation = summary.totalTdsAmount > 0;
  const tdsConfirmed = Boolean(showTdsConfirmation && tdsSettlement.confirmed);

  const toggleEditor = (instId) => {
    setEditingInstallmentId((prev) =>
      String(prev) === String(instId) ? null : instId
    );
  };

  const handleSaveInlinePayment = (installmentId, payload) => {
    onUpdateInstallmentPayment?.(record.id, installmentId, payload);
    setEditingInstallmentId(null);
  };

  const kpiCards = [
    {
      id: "loan-amount",
      title: "Loan Amount",
      value: formatINR(loanAmount),
    },
    {
      id: "total-receivable",
      title: "Total Receivable",
      value: formatINR(receivableAmount),
      note: `${schedule.length} scheduled ${schedule.length === 1 ? "installment" : "installments"}`,
    },
    {
      id: "received-amount",
      title: "Received Amount",
      value: formatINR(summary.totalReceivedAmount),
      note:
        summary.totalTdsAmount > 0
          ? `${summary.receivedCount} of ${schedule.length} received · TDS ${formatINR(summary.totalTdsAmount)}`
          : `${summary.receivedCount} of ${schedule.length} installments received`,
    },
    {
      id: "outstanding-balance",
      title: "Outstanding Balance",
      value: formatINR(summary.outstandingBalance),
      highlight: true,
      note: summary.isSettled ? "Loan closed" : "Remaining balance due",
    },
  ];

  const namedShares = (Array.isArray(record?.allocations) ? record.allocations : []).filter(
    (alloc) => {
      const co = String(alloc?.company || "").trim();
      return co && co !== loanCode && co !== "LOAN" && Number(alloc?.principal || 0) > 0;
    }
  );

  const totalSharePrincipal = namedShares.reduce(
    (sum, s) => sum + Number(s.principal || 0),
    0
  );
  const shareRows = namedShares.map((share, idx) => {
    const principal = Math.round(Number(share.principal || 0) * 100) / 100;
    const pct =
      totalSharePrincipal > 0
        ? Math.round((principal / totalSharePrincipal) * 1000) / 10
        : 0;
    const fallbackInterest =
      totalSharePrincipal > 0
        ? Math.round(interestAmount * (principal / totalSharePrincipal) * 100) / 100
        : 0;
    const shareInterest =
      share.reward !== undefined && share.reward !== null
        ? Math.round(Number(share.reward || 0) * 100) / 100
        : fallbackInterest;
    const shareReceivable = Math.round((principal + shareInterest) * 100) / 100;
    return {
      id: share.id || `share-${idx + 1}`,
      rowNo: idx + 1,
      company: String(share.company || "").trim(),
      pct,
      principal,
      interest: shareInterest,
      receivable: shareReceivable,
    };
  });
  const shareTotals = shareRows.reduce(
    (acc, row) => ({
      principal: Math.round((acc.principal + row.principal) * 100) / 100,
      interest: Math.round((acc.interest + row.interest) * 100) / 100,
      receivable: Math.round((acc.receivable + row.receivable) * 100) / 100,
    }),
    { principal: 0, interest: 0, receivable: 0 }
  );

  const detailTabs = [
    { id: "shares", label: "Share Details", icon: Building2 },
    { id: "repayment", label: "Repayment Schedule", icon: CalendarDays },
  ];

  return (
    <>
      {/* Breadcrumb Bar */}
      <motion.div
        custom={0.04}
        variants={detailBlockV}
        initial="hidden"
        animate="show"
        className="mb-2.5 flex min-w-0 flex-wrap items-center gap-2 px-1 sm:px-0"
      >
        <button
          type="button"
          onClick={onBack}
          className="fy-focus inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
        >
          <ChevronLeft className="size-4" strokeWidth={2} />
          <span>Loan Management</span>
        </button>

        <ChevronRight
          aria-hidden="true"
          className="size-3.5 text-muted-foreground/60"
          strokeWidth={2}
        />

        <span className="truncate text-[13.5px] font-medium text-foreground">
          {clientName}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${
            summary.isSettled
              ? "border-border bg-muted text-muted-foreground"
              : "border-[color-mix(in_srgb,var(--fy-600)_24%,transparent)] bg-[var(--fy-soft)] text-[var(--fy-text)]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${
              summary.isSettled ? "bg-muted-foreground/70" : "bg-[var(--fy-600)]"
            }`}
          />
          {summary.isSettled ? "Closed" : "Active"}
        </span>
      </motion.div>

      {/* Client & Loan Header */}
      <div className="mb-4 min-w-0 px-1 sm:mb-5 sm:px-0">
        <RiseTitle
          text={clientName}
          id="fy-h-loan-detail"
          delay={0.08}
          className="text-[clamp(18px,5vw,21px)] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-[24px] xl:text-[26px] 2xl:text-[27px]"
        />
        <motion.p
          custom={0.1}
          variants={detailBlockV}
          initial="hidden"
          animate="show"
          className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted-foreground sm:text-[13.5px]"
        >
          <span className="font-semibold text-foreground tabular-nums">{loanCode}</span>
          <span aria-hidden="true">·</span>
          <span>
            {tenureMonths || schedule.length}{" "}
            {(tenureMonths || schedule.length) === 1 ? "Month" : "Months"}
          </span>
          <span aria-hidden="true">·</span>
          <span>Loan Date: {formatDisplayDate(loanDate)}</span>
          {namedShares.length > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Shares:{" "}
                {namedShares
                  .map((s) => `${s.company} (${formatINR(s.principal)})`)
                  .join(", ")}
              </span>
            </>
          ) : null}
          {record?.draweeBank ? (
            <>
              <span aria-hidden="true">·</span>
              <span>Drawee Bank: {String(record.draweeBank).toUpperCase()}</span>
            </>
          ) : null}
          {record?.draweeBankBranch ? (
            <>
              <span aria-hidden="true">·</span>
              <span>Drawee Bank Branch: {String(record.draweeBankBranch).toUpperCase()}</span>
            </>
          ) : null}
        </motion.p>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:mb-5 sm:gap-[14px] xl:grid-cols-4 2xl:gap-4">
        {kpiCards.map((card, idx) => (
          <motion.article
            key={card.id}
            custom={0.16 + idx * 0.05}
            variants={detailBlockV}
            initial="hidden"
            animate="show"
            whileHover={{ y: -4, transition: { duration: 0.45, ease: E_OUT } }}
            className="relative flex min-h-[100px] min-w-0 flex-col rounded-[18px] bg-card p-3 shadow-[var(--fy-shadow)] min-[380px]:p-3.5 sm:min-h-[112px] sm:rounded-[20px] sm:p-[18px] xl:min-h-[120px] 2xl:p-5"
          >
            <h2 className="text-[11.5px] font-medium tracking-[-0.01em] text-muted-foreground min-[380px]:text-[12px] sm:text-[13.5px] 2xl:text-[14.5px]">
              {card.title}
            </h2>

            <p
              className={`mt-auto truncate pt-2 text-[clamp(14px,4.1vw,18px)] font-medium leading-tight tracking-[-0.025em] tabular-nums text-foreground sm:text-[22px] xl:text-[26px] ${
                card.note ? "mb-1.5" : ""
              }`}
            >
              {card.value}
            </p>

            {card.note ? (
              <p
                className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-[12px] 2xl:text-[13px] ${
                  card.highlight ? "text-[var(--fy-text)]" : "text-muted-foreground"
                }`}
              >
                <span className="min-w-0 truncate">{card.note}</span>
              </p>
            ) : null}
          </motion.article>
        ))}
      </div>

      {/* Sub-tabs Bar */}
      <motion.div
        custom={0.36}
        variants={detailBlockV}
        initial="hidden"
        animate="show"
        role="tablist"
        aria-label="Loan detail sections"
        className="fy-scroll mb-4 flex items-center gap-5 overflow-x-auto border-b border-border px-1 sm:mb-5 sm:gap-7"
      >
        {detailTabs.map((tab) => {
          const TabIcon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setHasSwitchedTab(true);
                setActiveTab(tab.id);
              }}
              className={`fy-focus relative inline-flex shrink-0 items-center gap-2 border-b-2 pb-3 pt-1 text-[13.5px] transition-colors ${
                active
                  ? "border-[var(--fy-700)] font-semibold text-foreground"
                  : "border-transparent font-medium text-muted-foreground hover:text-foreground"
              }`}
            >
              <TabIcon className="size-4" strokeWidth={1.85} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </motion.div>

      <AnimatePresence mode="wait">
        {activeTab === "shares" ? (
          <motion.div
            key="tab-shares"
            custom={hasSwitchedTab ? 0.02 : 0.42}
            variants={detailTabV}
            initial="hidden"
            animate="show"
            exit="exit"
          >
            {/* Share Details Section */}
            <section
              className="overflow-hidden rounded-[20px] border border-border/80 bg-card shadow-[var(--fy-shadow)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-9 flex-none place-items-center rounded-xl bg-[var(--fy-soft)] text-[var(--fy-text)]">
                    <Building2 className="size-4.5" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
                      Share Details
                    </h2>
                    <p className="hidden text-[12.5px] text-muted-foreground sm:block sm:truncate">
                      Company-wise loan split and receivable breakdown for {loanCode}.
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums text-muted-foreground">
                  {shareRows.length} {shareRows.length === 1 ? "company" : "companies"}
                </span>
              </div>

              {shareRows.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                  <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
                    <Building2 className="size-4" strokeWidth={1.85} />
                  </span>
                  <p className="text-[13.5px] font-medium text-foreground">
                    No company share details recorded
                  </p>
                  <p className="max-w-sm text-[12px] text-muted-foreground">
                    Company shares added while creating or editing {loanCode} will appear here.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile & Small Tablet Share Cards */}
                  <div className="grid grid-cols-1 divide-y divide-border/60 sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:p-4 md:hidden">
                    {shareRows.map((share) => (
                      <div key={share.id} className="space-y-2 p-3.5 text-[12.5px] sm:rounded-2xl sm:border sm:border-border/75 sm:bg-card">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="tabular-nums text-muted-foreground">
                              #{String(share.rowNo).padStart(2, "0")}
                            </span>
                            <span className="truncate font-semibold text-foreground">
                              {share.company}
                            </span>
                          </div>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                            {share.pct}% share
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-2.5 min-[400px]:grid-cols-3">
                          <div className="min-w-0">
                            <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                              Loan Amount
                            </span>
                            <span className="block truncate font-semibold tabular-nums text-foreground">
                              {formatINR(share.principal)}
                            </span>
                          </div>
                          <div className="min-w-0 text-right min-[400px]:text-left">
                            <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-[var(--fy-text)]">
                              Interest
                            </span>
                            <span className="block truncate font-medium tabular-nums text-[var(--fy-text)]">
                              {formatINR(share.interest)}
                            </span>
                          </div>
                          <div className="col-span-2 flex items-center justify-between border-t border-border/50 pt-1.5 min-[400px]:col-span-1 min-[400px]:block min-[400px]:border-t-0 min-[400px]:pt-0 min-[400px]:text-right">
                            <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                              Receivable
                            </span>
                            <span className="block truncate font-semibold tabular-nums text-foreground">
                              {formatINR(share.receivable)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between bg-muted/35 px-3.5 py-3 text-[13px] font-semibold sm:col-span-2 sm:rounded-xl sm:border sm:border-border/75">
                      <span className="text-foreground">
                        Total ({shareRows.length}{" "}
                        {shareRows.length === 1 ? "company" : "companies"})
                      </span>
                      <div className="text-right tabular-nums">
                        <span className="text-foreground">{formatINR(shareTotals.principal)}</span>
                        <span className="ml-2 text-[var(--fy-text)]">· {formatINR(shareTotals.receivable)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Desktop & Tablet Share Table */}
                  <div className="hidden md:block">
                    <Table className="min-w-[680px] text-left">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-16 pl-6 pr-4">#</TableHead>
                          <TableHead>Company Name</TableHead>
                          <TableHead className="text-right">Share %</TableHead>
                          <TableHead className="text-right">Loan Amount</TableHead>
                          <TableHead className="text-right">Interest Share</TableHead>
                          <TableHead className="pr-6 text-right">Receivable Share</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shareRows.map((share) => (
                          <TableRow key={share.id}>
                            <TableCell className="pl-6 pr-4 text-[13px] tabular-nums text-muted-foreground">
                              {String(share.rowNo).padStart(2, "0")}
                            </TableCell>
                            <TableCell className="font-semibold text-foreground">
                              {share.company}
                            </TableCell>
                            <TableCell className="text-right font-normal tabular-nums text-muted-foreground">
                              {share.pct}%
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums text-foreground">
                              {formatINR(share.principal)}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums text-[var(--fy-text)]">
                              {formatINR(share.interest)}
                            </TableCell>
                            <TableCell className="pr-6 text-right font-semibold tabular-nums text-foreground">
                              {formatINR(share.receivable)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter>
                        <TableRow className="hover:bg-transparent">
                          <TableCell className="pl-6 pr-4 font-semibold text-foreground" colSpan={2}>
                            Total ({shareRows.length}{" "}
                            {shareRows.length === 1 ? "company" : "companies"})
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-muted-foreground">
                            100%
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums text-foreground">
                            {formatINR(shareTotals.principal)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-[var(--fy-text)]">
                            {formatINR(shareTotals.interest)}
                          </TableCell>
                          <TableCell className="pr-6 text-right font-bold tabular-nums text-foreground">
                            {formatINR(shareTotals.receivable)}
                          </TableCell>
                        </TableRow>
                      </TableFooter>
                    </Table>
                  </div>
                </>
              )}
            </section>
          </motion.div>
        ) : (
          <motion.div
            key="tab-repayment"
            custom={hasSwitchedTab ? 0.02 : 0.42}
            variants={detailTabV}
            initial="hidden"
            animate="show"
            exit="exit"
          >
            {/* Official Repayment Schedule Section */}
            <section
              className="mb-4 overflow-hidden rounded-[20px] border border-border/80 bg-card shadow-[var(--fy-shadow)] sm:mb-5"
            >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 flex-none place-items-center rounded-xl bg-[var(--fy-soft)] text-[var(--fy-text)]">
              <CalendarDays className="size-4.5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
                Repayment Schedule
              </h2>
              <p className="hidden text-[12.5px] text-muted-foreground sm:block sm:truncate">
                Official installment schedule. Click Update on any EMI row to record payments inline.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onEditSchedule?.(record)}
            className="fy-primary fy-focus inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-semibold shadow-[0_1px_2px_0_rgb(13_24_17/0.2)] transition-[filter,transform] active:translate-y-px"
          >
            <Pencil className="size-3.5" strokeWidth={2} />
            {schedule.length > 0 ? "Edit Schedule" : "Setup Schedule"}
          </button>
        </div>

        {schedule.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[14px] font-medium text-foreground">
              No repayment schedule saved yet
            </p>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Click Setup Schedule to configure monthly due dates and installment amounts.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile & Small Tablet Installment Cards */}
            <div className="grid grid-cols-1 divide-y divide-border/60 sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:p-4 md:hidden">
              {schedule.map((inst, idx) => {
                const instNo = inst.installmentNo ?? idx + 1;
                const rowId = inst.id || `inst-${instNo}`;
                const status = normalizeInstallmentStatus(inst.status);
                const amount = Number(inst.amount || 0);
                const received = status === "received" ? Number(inst.receivedAmount || 0) : 0;
                const tds = status === "received" ? Number(inst.tdsAmount || 0) : 0;
                const balance =
                  status === "received"
                    ? Math.max(0, Math.round((amount - received - tds) * 100) / 100)
                    : amount;
                const statusBadge =
                  INSTALLMENT_STATUS_BADGE[status] || INSTALLMENT_STATUS_BADGE.pending;
                const isExpanded = String(editingInstallmentId) === String(rowId);

                return (
                  <div
                    key={rowId}
                    className={`space-y-2.5 p-3.5 text-[12.5px] sm:rounded-2xl sm:border sm:border-border/75 sm:bg-card ${
                      isExpanded ? "sm:col-span-2" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-muted-foreground">
                          #{String(instNo).padStart(2, "0")}
                        </span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {formatDisplayDate(inst.dueDate)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleEditor(rowId)}
                          aria-expanded={isExpanded}
                          className={`fy-focus inline-flex h-7.5 items-center gap-1 rounded-lg border px-2.5 text-[11.5px] font-semibold transition-colors ${
                            isExpanded
                              ? "border-[var(--fy-600)] bg-[var(--fy-soft)] text-[var(--fy-text)]"
                              : "border-border bg-card text-foreground hover:bg-muted"
                          }`}
                        >
                          {isExpanded ? "Close" : "Update"}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-2.5 min-[400px]:grid-cols-3">
                      <div className="min-w-0">
                        <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                          Due Amount
                        </span>
                        <span className="block truncate font-semibold tabular-nums text-foreground">
                          {formatINR(amount)}
                        </span>
                      </div>
                      <div className="min-w-0 text-right min-[400px]:text-left">
                        <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                          Received
                        </span>
                        <span className="block truncate font-medium tabular-nums text-[var(--fy-text)]">
                          {formatINR(received)}
                        </span>
                        {tds > 0 ? (
                          <span className="block truncate text-[10px] tabular-nums text-muted-foreground">
                            TDS: {formatINR(tds)}
                          </span>
                        ) : null}
                      </div>
                      <div className="col-span-2 flex items-center justify-between border-t border-border/50 pt-1.5 min-[400px]:col-span-1 min-[400px]:block min-[400px]:border-t-0 min-[400px]:pt-0 min-[400px]:text-right">
                        <span className="block truncate text-[10px] uppercase tracking-[0.04em] text-muted-foreground">
                          Balance
                        </span>
                        <span className="block truncate font-medium tabular-nums text-foreground">
                          {formatINR(balance)}
                        </span>
                      </div>
                    </div>

                    {status === "hold" && inst.holdReason ? (
                      <p className="text-[11.5px] text-[var(--fy-amber)]">
                        {inst.receivedDate ? `${formatDisplayDate(inst.receivedDate)} · ` : ""}
                        Hold Reason: {inst.holdReason}
                      </p>
                    ) : status === "return" ? (
                      <p className="text-[11.5px] text-[var(--fy-rose)]">
                        {inst.receivedDate ? `${formatDisplayDate(inst.receivedDate)} · ` : ""}
                        {inst.paymentMode
                          ? `${inst.paymentMode}${
                              inst.paymentMode === "Cheque" && inst.chequeNumber
                                ? ` #${inst.chequeNumber}`
                                : ""
                            }`
                          : "Returned"}
                      </p>
                    ) : status === "pending" && inst.paymentMode ? (
                      <p className="text-[11.5px] text-muted-foreground">
                        {inst.paymentMode}
                        {inst.paymentMode === "Cheque" && inst.chequeNumber
                          ? ` #${inst.chequeNumber}`
                          : ""}
                      </p>
                    ) : null}

                    {isExpanded ? (
                      <InlineInstallmentPaymentEditor
                        key={`mobile-editor-${rowId}`}
                        installment={inst}
                        onCancel={() => setEditingInstallmentId(null)}
                        onSave={(payload) => handleSaveInlinePayment(rowId, payload)}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Schedule Table */}
            <div className="hidden md:block">
              <Table className="min-w-[860px] text-left">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-16 pl-6 pr-4">#</TableHead>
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
                  {schedule.map((inst, idx) => {
                    const instNo = inst.installmentNo ?? idx + 1;
                    const rowId = inst.id || `inst-${instNo}`;
                    const status = normalizeInstallmentStatus(inst.status);
                    const amount = Number(inst.amount || 0);
                    const received =
                      status === "received" ? Number(inst.receivedAmount || 0) : 0;
                    const tds = status === "received" ? Number(inst.tdsAmount || 0) : 0;
                    const balance =
                      status === "received"
                        ? Math.max(0, Math.round((amount - received - tds) * 100) / 100)
                        : amount;
                    const statusBadge =
                      INSTALLMENT_STATUS_BADGE[status] || INSTALLMENT_STATUS_BADGE.pending;
                    const isExpanded = String(editingInstallmentId) === String(rowId);
                    const dateNote =
                      status === "hold" && inst.holdReason
                        ? `${inst.receivedDate ? `${formatDisplayDate(inst.receivedDate)} · ` : ""}${inst.holdReason}`
                        : status === "return"
                          ? `${inst.receivedDate ? `${formatDisplayDate(inst.receivedDate)} · ` : ""}${inst.paymentMode || "Returned"}`
                          : status === "received" && inst.receivedDate
                            ? `Paid ${formatDisplayDate(inst.receivedDate)}${inst.paymentMode ? ` · ${inst.paymentMode}` : ""}`
                            : inst.paymentMode || undefined;

                    return (
                      <Fragment key={rowId}>
                        <TableRow className={isExpanded ? "bg-muted/30" : undefined}>
                          <TableCell className="pl-6 pr-4 text-[13px] tabular-nums text-muted-foreground">
                            {String(instNo).padStart(2, "0")}
                          </TableCell>
                          <TableCell
                            title={dateNote}
                            className="font-normal tabular-nums text-muted-foreground"
                          >
                            {formatDisplayDate(inst.dueDate)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-foreground">
                            {formatINR(amount)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-[var(--fy-text)]">
                            {formatINR(received)}
                          </TableCell>
                          <TableCell className="text-right font-normal tabular-nums text-muted-foreground">
                            {formatINR(tds)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-foreground">
                            {formatINR(balance)}
                          </TableCell>
                          <TableCell className="text-center">
                            <span
                              className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-0.5 text-[11.5px] font-medium ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          </TableCell>
                          <TableCell className="pr-6 text-right">
                            <button
                              type="button"
                              onClick={() => toggleEditor(rowId)}
                              aria-expanded={isExpanded}
                              className={`fy-focus inline-flex h-7.5 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                                isExpanded
                                  ? "border-[var(--fy-600)] bg-[var(--fy-soft)] text-[var(--fy-text)]"
                                  : "border-border bg-card text-foreground hover:bg-muted"
                              }`}
                            >
                              <Pencil className="size-3" strokeWidth={2} />
                              {isExpanded ? "Close" : "Update"}
                            </button>
                          </TableCell>
                        </TableRow>
                        {isExpanded ? (
                          <TableRow data-empty="true" className="bg-transparent hover:bg-transparent">
                            <TableCell colSpan={8} className="whitespace-normal px-6 py-3.5">
                              <InlineInstallmentPaymentEditor
                                key={`desktop-editor-${rowId}`}
                                installment={inst}
                                onCancel={() => setEditingInstallmentId(null)}
                                onSave={(payload) => handleSaveInlinePayment(rowId, payload)}
                              />
                            </TableCell>
                          </TableRow>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow className="hover:bg-transparent">
                    <TableCell className="pl-6 pr-4 font-semibold text-foreground" colSpan={2}>
                      Total ({schedule.length}{" "}
                      {schedule.length === 1 ? "installment" : "installments"})
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums text-foreground">
                      {formatINR(summary.totalDueAmount)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-[var(--fy-text)]">
                      {formatINR(summary.totalReceivedAmount)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums text-muted-foreground">
                      {formatINR(summary.totalTdsAmount)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-foreground">
                      {formatINR(summary.outstandingBalance)}
                    </TableCell>
                    <TableCell className="text-center text-[12px] font-semibold text-muted-foreground">
                      {summary.isSettled ? "Closed" : "Active"}
                    </TableCell>
                    <TableCell className="pr-6" />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>

            {/* Bottom Total TDS Details Card & Confirmation Strip */}
            <div className="border-t border-border/80 bg-muted/25 px-4 py-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/80 bg-card px-4 py-3">
                <div>
                  <span className="block text-[10.5px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                    Total TDS
                  </span>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                    <span className="text-[16px] font-semibold tabular-nums text-foreground">
                      {formatINR(summary.totalTdsAmount)}
                    </span>
                    {showTdsConfirmation ? (
                      <span
                        className={`text-[12px] font-medium ${
                          tdsConfirmed
                            ? "text-[var(--fy-text)]"
                            : "text-muted-foreground"
                        }`}
                      >
                        {tdsConfirmed
                          ? tdsSettlement.receivedDate
                            ? `Received on ${formatDisplayDate(tdsSettlement.receivedDate)}`
                            : "Received — select date"
                          : "Not Received"}
                      </span>
                    ) : null}
                  </div>
                </div>

                {showTdsConfirmation ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[12.5px] font-semibold text-foreground">
                        Total TDS Received?
                      </span>
                      <div
                        role="group"
                        aria-label="Total TDS Received?"
                        className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5"
                      >
                        <button
                          type="button"
                          aria-pressed={tdsConfirmed}
                          onClick={() =>
                            onUpdateTdsSettlement?.(record.id, {
                              confirmed: true,
                              receivedDate: tdsSettlement.receivedDate || "",
                            })
                          }
                          className={`fy-focus rounded-md px-3 py-1 text-[12px] font-semibold transition-colors ${
                            tdsConfirmed
                              ? "bg-[var(--fy-700)] text-[#f2f8f4] shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          aria-pressed={!tdsConfirmed}
                          onClick={() =>
                            onUpdateTdsSettlement?.(record.id, {
                              confirmed: false,
                              receivedDate: "",
                            })
                          }
                          className={`fy-focus rounded-md px-3 py-1 text-[12px] font-semibold transition-colors ${
                            !tdsConfirmed
                              ? "bg-foreground text-background shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          No
                        </button>
                      </div>
                    </div>

                    {tdsConfirmed ? (
                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                        <label
                          htmlFor={tdsDateId}
                          className="text-[12px] font-medium text-muted-foreground"
                        >
                          TDS Received Date <span className="text-[var(--fy-rose)]">*</span>
                        </label>
                        <div className="w-full sm:w-[175px]">
                          <PaymentDatePicker
                            id={tdsDateId}
                            value={tdsSettlement.receivedDate}
                            placeholder="Select TDS date"
                            onChange={(nextDate) =>
                              onUpdateTdsSettlement?.(record.id, {
                                confirmed: true,
                                receivedDate: nextDate,
                              })
                            }
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </>
        )}
      </section>

      {/* Payment History Section (separate Bank Receipts & TDS Settlement records, no double counting) */}
      <motion.section
        custom={hasSwitchedTab ? 0.08 : 0.48}
        variants={detailBlockV}
        initial="hidden"
        animate="show"
        className="overflow-hidden rounded-[20px] border border-border/80 bg-card shadow-[var(--fy-shadow)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 flex-none place-items-center rounded-xl bg-muted text-foreground">
              <Wallet className="size-4.5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
                Payment History
              </h2>
              <p className="hidden text-[12.5px] text-muted-foreground sm:block sm:truncate">
                Separate bank receipts and TDS settlement records for {loanCode}.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums text-muted-foreground">
            {paymentHistory.length} {paymentHistory.length === 1 ? "record" : "records"}
          </span>
        </div>

        {paymentHistory.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
              <Receipt className="size-4" strokeWidth={1.85} />
            </span>
            <p className="text-[13.5px] font-medium text-foreground">
              No payments recorded yet
            </p>
            <p className="max-w-sm text-[12px] text-muted-foreground">
              Bank receipts and TDS settlement records for {loanCode} will appear here when saved.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {paymentHistory.map((payment, idx) => {
              const isTdsRecord = payment.recordKind === "tds_settlement";
              const methodMeta =
                payment.method === "Cheque" && payment.chequeNumber
                  ? `Cheque Number: ${payment.chequeNumber}`
                  : payment.method
                    ? `Mode: ${payment.method}`
                    : "";
              const tdsDeducted = Number(payment.tdsAmount || 0);

              return (
                <div
                  key={payment.id || idx}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-[14px] sm:px-6"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isTdsRecord ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e0f2fe] px-2.5 py-0.5 text-[11px] font-semibold text-[#0369a1] dark:bg-[#102d40] dark:text-[#7dd3fc]">
                          <Receipt className="size-3.5" strokeWidth={2} />
                          TDS Settlement
                        </span>
                      ) : null}
                      <p className="text-[14.5px] font-semibold text-foreground sm:text-[15px]">
                        {String(
                          payment.note ||
                            `Installment #${String(payment.installmentNo ?? idx + 1).padStart(2, "0")}`
                        ).replace(/\s*·\s*Bank Receipt\s*$/i, "")}
                      </p>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13.5px] tabular-nums text-muted-foreground">
                      <span>Date: {formatDisplayDate(payment.date)}</span>
                      {methodMeta ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{methodMeta}</span>
                        </>
                      ) : null}
                      {!isTdsRecord && tdsDeducted > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>TDS Deducted: {formatINR(tdsDeducted)}</span>
                        </>
                      ) : null}
                      {payment.comments ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{payment.comments}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <span className="text-[15px] font-semibold tabular-nums text-[var(--fy-text)]">
                    {formatINR(payment.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
