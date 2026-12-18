import { formatNumericDate } from "@/lib/workflow";

const LOANS_STORAGE_KEY = "loan_management.loans.v1";
const TODAY_DUE_SEED_KEY = "loan_management.today_due_seeded_date.v1";

/** Formats a numeric value using Indian locale currency style. */
export function formatINR(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/** Formats a YYYY-MM-DD date string to dd-mm-yyyy for display. */
export function formatDisplayDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(`${dateStr}T12:00:00`);
  return Number.isNaN(d.getTime()) ? dateStr : formatNumericDate(d);
}

/** Formats user input digits into Indian comma grouping (up to 2 decimal places). */
export function formatIndianNumberInput(raw) {
  const cleaned = String(raw ?? "").replace(/[^\d.]/g, "");
  if (!cleaned) return "";
  const dotIdx = cleaned.indexOf(".");
  const hasDot = dotIdx >= 0;
  let intPart = hasDot ? cleaned.slice(0, dotIdx) : cleaned;
  const decPart = hasDot ? cleaned.slice(dotIdx + 1).replace(/\./g, "").slice(0, 2) : "";
  if (intPart.length > 1) {
    intPart = intPart.replace(/^0+(?=\d)/, "");
  }
  const formattedInt =
    intPart.length > 3
      ? `${intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${intPart.slice(-3)}`
      : intPart;
  if (!hasDot) return formattedInt;
  return `${formattedInt || "0"}.${decPart}`;
}

/** Parses an Indian-formatted numeric string into a finite number or NaN. */
export function parseIndianNumber(val) {
  const clean = String(val ?? "").replace(/,/g, "");
  const num = Number.parseFloat(clean);
  return Number.isFinite(num) ? num : NaN;
}

/** Normalizes installment status to one of: pending, received, hold, return. */
export function normalizeInstallmentStatus(status) {
  const raw = String(status || "").trim().toLowerCase();
  if (raw === "received" || raw === "paid") return "received";
  if (raw === "hold") return "hold";
  if (raw === "return" || raw === "returned") return "return";
  return "pending";
}

function normalizeTdsSettlement(tdsSettlement) {
  if (!tdsSettlement || typeof tdsSettlement !== "object") {
    return { confirmed: false, receivedDate: "" };
  }
  return {
    confirmed: Boolean(tdsSettlement.confirmed),
    receivedDate: String(tdsSettlement.receivedDate || "").trim(),
  };
}

function normalizeScheduleRow(row, idx = 0) {
  const status = normalizeInstallmentStatus(row?.status);
  const amount = Math.max(0, Math.round(Number(row?.amount || 0) * 100) / 100);
  const rawReceived = Number(row?.receivedAmount ?? (status === "received" ? row?.paidAmount ?? amount : 0));
  const rawTds = Number(row?.tdsAmount ?? 0);
  const receivedAmount =
    status === "received" && Number.isFinite(rawReceived)
      ? Math.max(0, Math.round(rawReceived * 100) / 100)
      : 0;
  const tdsAmount =
    status === "received" && Number.isFinite(rawTds)
      ? Math.max(0, Math.round(rawTds * 100) / 100)
      : 0;
  const paidAmount =
    status === "received"
      ? Math.round((receivedAmount + tdsAmount) * 100) / 100
      : 0;
  const paymentMode =
    row?.paymentMode === "Cheque" || row?.paymentMode === "RTGS" ? row.paymentMode : "";
  const chequeNumber =
    paymentMode === "Cheque" ? String(row?.chequeNumber ?? "") : "";
  const hasDraftReceived =
    row?.draftReceivedAmount !== null &&
    row?.draftReceivedAmount !== undefined &&
    row?.draftReceivedAmount !== "";
  const rawDraftReceived = hasDraftReceived ? Number(row.draftReceivedAmount) : NaN;
  const hasDraftTds =
    row?.draftTdsAmount !== null &&
    row?.draftTdsAmount !== undefined &&
    row?.draftTdsAmount !== "";
  const rawDraftTds = hasDraftTds ? Number(row.draftTdsAmount) : NaN;

  return {
    ...row,
    installmentNo: row?.installmentNo ?? idx + 1,
    amount,
    status,
    receivedAmount,
    tdsAmount,
    paidAmount,
    draftReceivedAmount:
      status === "received"
        ? receivedAmount
        : Number.isFinite(rawDraftReceived)
          ? Math.max(0, Math.round(rawDraftReceived * 100) / 100)
          : null,
    draftTdsAmount:
      status === "received"
        ? tdsAmount
        : Number.isFinite(rawDraftTds)
          ? Math.max(0, Math.round(rawDraftTds * 100) / 100)
          : null,
    receivedDate: status === "pending" ? "" : String(row?.receivedDate || ""),
    paymentMode,
    chequeNumber,
    holdReason: status === "hold" ? String(row?.holdReason ?? "") : "",
    comments: String(row?.comments ?? ""),
  };
}

function buildTodayDueDemoLoans(existingLoans = [], todayKey = getLocalIsoDate()) {
  const nowIso = new Date().toISOString();
  const prevOneMonth = addMonthsClamped(todayKey, -1);
  const prevTwoMonths = addMonthsClamped(todayKey, -2);
  const nextOneMonth = addMonthsClamped(todayKey, 1);
  const nextTwoMonths = addMonthsClamped(todayKey, 2);

  const specs = [
    {
      clientName: "Arjun Textiles",
      loanDate: prevOneMonth,
      tenureMonths: 3,
      loanAmount: 100000,
      receivableAmount: 120000,
      interestAmount: 20000,
      draweeBank: "HDFC BANK",
      draweeBankBranch: "RS PURAM",
      allocations: [
        { id: "demo-alloc-1a", company: "SN", principal: 60000, reward: 12000 },
        { id: "demo-alloc-1b", company: "SCE", principal: 40000, reward: 8000 },
      ],
      schedule: [
        {
          id: "demo-inst-1-1",
          installmentNo: 1,
          dueDate: todayKey,
          amount: 40000,
          status: "pending",
          paymentMode: "RTGS",
        },
        {
          id: "demo-inst-1-2",
          installmentNo: 2,
          dueDate: nextOneMonth,
          amount: 40000,
          status: "pending",
        },
        {
          id: "demo-inst-1-3",
          installmentNo: 3,
          dueDate: nextTwoMonths,
          amount: 40000,
          status: "pending",
        },
      ],
      paymentHistory: [],
    },
    {
      clientName: "Meera Exports",
      loanDate: prevTwoMonths,
      tenureMonths: 3,
      loanAmount: 90000,
      receivableAmount: 105000,
      interestAmount: 15000,
      draweeBank: "ICICI BANK",
      draweeBankBranch: "TIRUPPUR",
      allocations: [
        { id: "demo-alloc-2a", company: "AS", principal: 60000, reward: 10000 },
        { id: "demo-alloc-2b", company: "JC", principal: 30000, reward: 5000 },
      ],
      schedule: [
        {
          id: "demo-inst-2-1",
          installmentNo: 1,
          dueDate: prevOneMonth,
          amount: 35000,
          status: "received",
          receivedAmount: 34200,
          tdsAmount: 800,
          receivedDate: prevOneMonth,
          paymentMode: "RTGS",
        },
        {
          id: "demo-inst-2-2",
          installmentNo: 2,
          dueDate: todayKey,
          amount: 35000,
          status: "received",
          receivedAmount: 34300,
          tdsAmount: 700,
          receivedDate: todayKey,
          paymentMode: "Cheque",
          chequeNumber: "482910",
        },
        {
          id: "demo-inst-2-3",
          installmentNo: 3,
          dueDate: nextOneMonth,
          amount: 35000,
          status: "pending",
        },
      ],
      paymentHistory: [
        {
          id: "pay-inst-demo-inst-2-2",
          recordKind: "bank_receipt",
          installmentId: "demo-inst-2-2",
          installmentNo: 2,
          date: todayKey,
          amount: 34300,
          tdsAmount: 700,
          method: "Cheque",
          chequeNumber: "482910",
          note: "Installment #02",
          comments: "",
          updatedAt: nowIso,
        },
        {
          id: "pay-inst-demo-inst-2-1",
          recordKind: "bank_receipt",
          installmentId: "demo-inst-2-1",
          installmentNo: 1,
          date: prevOneMonth,
          amount: 34200,
          tdsAmount: 800,
          method: "RTGS",
          chequeNumber: "",
          note: "Installment #01",
          comments: "",
          updatedAt: nowIso,
        },
      ],
    },
    {
      clientName: "Karthik Steels",
      loanDate: prevOneMonth,
      tenureMonths: 3,
      loanAmount: 120000,
      receivableAmount: 135000,
      interestAmount: 15000,
      draweeBank: "STATE BANK OF INDIA",
      draweeBankBranch: "GANDHIPURAM",
      allocations: [
        { id: "demo-alloc-3a", company: "SN", principal: 70000, reward: 8750 },
        { id: "demo-alloc-3b", company: "ACE", principal: 50000, reward: 6250 },
      ],
      schedule: [
        {
          id: "demo-inst-3-1",
          installmentNo: 1,
          dueDate: todayKey,
          amount: 45000,
          status: "hold",
          receivedDate: todayKey,
          paymentMode: "Cheque",
          chequeNumber: "719304",
          holdReason: "Cheque clearance awaited",
        },
        {
          id: "demo-inst-3-2",
          installmentNo: 2,
          dueDate: nextOneMonth,
          amount: 45000,
          status: "pending",
        },
        {
          id: "demo-inst-3-3",
          installmentNo: 3,
          dueDate: nextTwoMonths,
          amount: 45000,
          status: "pending",
        },
      ],
      paymentHistory: [],
    },
  ];

  const acc = [...existingLoans];
  const created = [];
  for (const spec of specs) {
    const loanCode = generateUniqueLoanId(acc);
    const id = createUniqueLoanRecordId(acc);
    const loanObj = {
      id,
      recordType: "loan",
      loanId: loanCode,
      requestCode: loanCode,
      recipient: loanCode,
      clientName: spec.clientName,
      loanDate: spec.loanDate,
      disbursedDate: spec.loanDate,
      tenureMonths: spec.tenureMonths,
      loanAmount: spec.loanAmount,
      disbursedAmount: spec.loanAmount,
      principalAmount: spec.loanAmount,
      receivableAmount: spec.receivableAmount,
      interestAmount: spec.interestAmount,
      rewardAmount: spec.interestAmount,
      draweeBank: spec.draweeBank,
      draweeBankBranch: spec.draweeBankBranch,
      allocations: spec.allocations,
      schedule: spec.schedule.map((row, idx) =>
        normalizeScheduleRow({ ...row, loanId: loanCode }, idx)
      ),
      paymentHistory: spec.paymentHistory,
      tdsSettlement: { confirmed: false, receivedDate: "" },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    acc.push(loanObj);
    created.push(loanObj);
  }
  return created;
}

/** Loads persisted loans safely from browser storage and seeds sample Today's Dues once if empty. */
export function loadStoredLoans() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOANS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const normalized = Array.isArray(parsed)
      ? parsed.map((item) => ({
          ...item,
          ...(item?.draweeBank !== undefined
            ? { draweeBank: String(item.draweeBank || "").trim().toUpperCase() }
            : {}),
          ...(item?.draweeBankBranch !== undefined
            ? { draweeBankBranch: String(item.draweeBankBranch || "").trim().toUpperCase() }
            : {}),
          allocations: Array.isArray(item?.allocations) ? item.allocations : [],
          schedule: Array.isArray(item?.schedule)
            ? item.schedule.map((row, idx) => normalizeScheduleRow(row, idx))
            : [],
          paymentHistory: Array.isArray(item?.paymentHistory) ? item.paymentHistory : [],
          tdsSettlement: normalizeTdsSettlement(item?.tdsSettlement),
        }))
      : [];

    const todayKey = getLocalIsoDate();
    const hasTodayDue = normalized.some(
      (loan) =>
        isLoanRecord(loan) &&
        (loan.schedule || []).some((row) => String(row?.dueDate || "").trim() === todayKey)
    );
    const alreadySeededToday = window.localStorage.getItem(TODAY_DUE_SEED_KEY) === todayKey;

    if (!hasTodayDue && !alreadySeededToday) {
      const demoLoans = buildTodayDueDemoLoans(normalized, todayKey);
      const nextLoans = [...demoLoans, ...normalized];
      window.localStorage.setItem(LOANS_STORAGE_KEY, JSON.stringify(nextLoans));
      window.localStorage.setItem(TODAY_DUE_SEED_KEY, todayKey);
      return nextLoans;
    }

    return normalized;
  } catch {
    return [];
  }
}

/** Persists loans safely to browser storage. */
export function saveStoredLoans(loans) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOANS_STORAGE_KEY,
      JSON.stringify(Array.isArray(loans) ? loans : [])
    );
  } catch {
    // Ignore storage quota or restricted context errors.
  }
}

/** Generates a collision-safe sequential Loan ID such as LN-0001. */
export function generateUniqueLoanId(existingLoans = []) {
  const existingCodes = new Set();
  let maxSeq = 0;

  for (const item of existingLoans) {
    for (const candidate of [item?.loanId, item?.requestCode]) {
      const clean = String(candidate || "").trim().toUpperCase();
      if (!clean) continue;
      existingCodes.add(clean);
      const match = /^LN-(\d+)$/.exec(clean);
      if (match) {
        const seq = Number.parseInt(match[1], 10);
        if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
      }
    }
  }

  let nextSeq = maxSeq + 1;
  let nextCode = `LN-${String(nextSeq).padStart(4, "0")}`;
  while (existingCodes.has(nextCode)) {
    nextSeq += 1;
    nextCode = `LN-${String(nextSeq).padStart(4, "0")}`;
  }
  return nextCode;
}

/** Generates a unique internal record ID that cannot collide with existing records. */
export function createUniqueLoanRecordId(existingLoans = []) {
  const existingIds = new Set(existingLoans.map((item) => String(item?.id || "")));
  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let candidate = `loan-${randomPart}`;
  let counter = 1;
  while (existingIds.has(candidate)) {
    candidate = `loan-${randomPart}-${counter}`;
    counter += 1;
  }
  return candidate;
}

/** Adds months to an ISO YYYY-MM-DD date while clamping to the target month's last day. */
export function addMonthsClamped(isoDateStr, monthsToAdd) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDateStr || "").trim());
  const baseDate = match
    ? {
        year: Number(match[1]),
        monthIndex: Number(match[2]) - 1,
        day: Number(match[3]),
      }
    : (() => {
        const now = new Date();
        return {
          year: now.getFullYear(),
          monthIndex: now.getMonth(),
          day: now.getDate(),
        };
      })();

  const totalMonths = baseDate.year * 12 + baseDate.monthIndex + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const maxDayInTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(baseDate.day, maxDayInTargetMonth);

  return `${targetYear}-${String(targetMonthIndex + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

/** Generates default monthly installment rows equally dividing the total receivable amount. */
export function buildDefaultRepaymentSchedule({ loanDate, tenureMonths, receivableAmount }) {
  const count = Math.max(1, Number.parseInt(tenureMonths, 10) || 1);
  const totalPaise = Math.max(0, Math.round(Number(receivableAmount || 0) * 100));
  const basePaise = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;
  const seed = Date.now();

  return Array.from({ length: count }, (_, idx) => {
    const amountPaise = idx < remainder ? basePaise + 1 : basePaise;
    return {
      id: `inst-${seed}-${idx + 1}`,
      installmentNo: idx + 1,
      dueDate: addMonthsClamped(loanDate, idx + 1),
      amount: amountPaise / 100,
      paidAmount: 0,
      receivedAmount: 0,
      tdsAmount: 0,
      receivedDate: "",
      paymentMode: "",
      chequeNumber: "",
      holdReason: "",
      comments: "",
      status: "pending",
    };
  });
}

/** Evaluates scheduled totals and difference against the loan's total receivable in exact paise. */
export function evaluateRepaymentSchedule(rows = [], receivableAmount = 0) {
  const receivablePaise = Math.max(0, Math.round(Number(receivableAmount || 0) * 100));
  let scheduledPaise = 0;

  for (const row of rows) {
    const amt = typeof row.amount === "number" ? row.amount : parseIndianNumber(row.amount);
    const rowAmtPaise = Number.isFinite(amt) && amt >= 0 ? Math.round(amt * 100) : 0;
    scheduledPaise += rowAmtPaise;
  }

  const diffPaise = receivablePaise - scheduledPaise;
  return {
    totalReceivable: receivablePaise / 100,
    totalScheduled: scheduledPaise / 100,
    difference: diffPaise / 100,
    diffPaise,
    isMatched: diffPaise === 0,
  };
}

/** Merges edited due dates and amounts onto an existing schedule without altering payment history. */
export function mergeEditedSchedule(existingSchedule = [], editedRows = [], loanCode = "") {
  const existingById = new Map(
    (Array.isArray(existingSchedule) ? existingSchedule : []).map((row) => [String(row?.id || ""), row])
  );

  return editedRows.map((row, idx) => {
    const existing = existingById.get(String(row?.id || ""));
    const parsedAmount =
      typeof row.amount === "number" ? row.amount : parseIndianNumber(row.amount);
    const cleanAmount = Number.isFinite(parsedAmount)
      ? Math.max(0, Math.round(parsedAmount * 100) / 100)
      : 0;
    const prevStatus = normalizeInstallmentStatus(existing?.status ?? row?.status);
    const preservedReceived =
      prevStatus === "received"
        ? Number(existing?.receivedAmount ?? existing?.paidAmount ?? row?.paidAmount ?? 0)
        : 0;
    const preservedTds =
      prevStatus === "received" ? Number(existing?.tdsAmount ?? 0) : 0;
    const receivedAmount = Number.isFinite(preservedReceived)
      ? Math.max(0, Math.round(preservedReceived * 100) / 100)
      : 0;
    const tdsAmount = Number.isFinite(preservedTds)
      ? Math.max(0, Math.round(preservedTds * 100) / 100)
      : 0;
    const paidAmount =
      prevStatus === "received"
        ? Math.round((receivedAmount + tdsAmount) * 100) / 100
        : 0;
    const cleanPaise = Math.round(cleanAmount * 100);
    const paidPaise = Math.round(paidAmount * 100);

    let status = "pending";
    if (prevStatus === "hold") {
      status = "hold";
    } else if (prevStatus === "return") {
      status = "return";
    } else if (prevStatus === "received" && cleanPaise > 0 && paidPaise >= cleanPaise) {
      status = "received";
    }

    const resolvedLoanId = String(loanCode || existing?.loanId || row?.loanId || "").trim();
    const preservedMode =
      existing?.paymentMode === "Cheque" || existing?.paymentMode === "RTGS"
        ? existing.paymentMode
        : "";
    const preservedCheque =
      preservedMode === "Cheque" ? String(existing?.chequeNumber ?? "") : "";

    return {
      ...(existing || {}),
      id: row?.id || existing?.id || `inst-${Date.now()}-${idx + 1}`,
      ...(resolvedLoanId ? { loanId: resolvedLoanId } : {}),
      installmentNo: idx + 1,
      dueDate: row.dueDate,
      amount: cleanAmount,
      paidAmount,
      receivedAmount: status === "received" ? receivedAmount : 0,
      tdsAmount: status === "received" ? tdsAmount : 0,
      draftReceivedAmount:
        status === "received"
          ? receivedAmount
          : existing?.draftReceivedAmount ?? null,
      draftTdsAmount:
        status === "received" ? tdsAmount : existing?.draftTdsAmount ?? null,
      receivedDate: status === "pending" ? "" : String(existing?.receivedDate || ""),
      paymentMode: preservedMode,
      chequeNumber: preservedCheque,
      holdReason: status === "hold" ? String(existing?.holdReason ?? "") : "",
      comments: String(existing?.comments ?? ""),
      status,
    };
  });
}

/** Computes exact loan repayment totals (separating bank receipts and TDS without double counting). */
export function computeLoanRepaymentSummary(loan) {
  const schedule = Array.isArray(loan?.schedule) ? loan.schedule : [];
  const receivableAmount = Number(loan?.receivableAmount ?? 0);

  let totalDuePaise = 0;
  let totalReceivedPaise = 0;
  let totalTdsPaise = 0;
  let receivedCount = 0;
  let holdCount = 0;
  let returnCount = 0;
  let pendingCount = 0;
  let tdsInstallmentsCount = 0;

  for (const rawRow of schedule) {
    const row = normalizeScheduleRow(rawRow);
    const rowDuePaise = Math.round(row.amount * 100);
    totalDuePaise += rowDuePaise;

    if (row.status === "received") {
      receivedCount += 1;
      const recPaise = Math.round(row.receivedAmount * 100);
      const tdsPaise = Math.round(row.tdsAmount * 100);
      totalReceivedPaise += recPaise;
      totalTdsPaise += tdsPaise;
      if (tdsPaise > 0) tdsInstallmentsCount += 1;
    } else if (row.status === "hold") {
      holdCount += 1;
    } else if (row.status === "return") {
      returnCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  const effectiveDuePaise =
    schedule.length > 0
      ? totalDuePaise
      : Math.max(0, Math.round(receivableAmount * 100));
  const totalSettledPaise = totalReceivedPaise + totalTdsPaise;
  const outstandingPaise = Math.max(0, effectiveDuePaise - totalSettledPaise);

  return {
    totalDueAmount: effectiveDuePaise / 100,
    totalReceivedAmount: totalReceivedPaise / 100,
    totalTdsAmount: totalTdsPaise / 100,
    totalSettledAmount: totalSettledPaise / 100,
    outstandingBalance: outstandingPaise / 100,
    receivedCount,
    holdCount,
    returnCount,
    pendingCount,
    tdsInstallmentsCount,
    isSettled: effectiveDuePaise > 0 && outstandingPaise === 0,
  };
}

function sortPaymentHistory(entries) {
  return [...entries].sort((a, b) => {
    const dateA = String(a?.date || "");
    const dateB = String(b?.date || "");
    if (dateA !== dateB) return dateB.localeCompare(dateA);
    const kindWeight = (entry) => (entry?.recordKind === "tds_settlement" ? 0 : 1);
    if (kindWeight(a) !== kindWeight(b)) return kindWeight(a) - kindWeight(b);
    return Number(b?.installmentNo || 0) - Number(a?.installmentNo || 0);
  });
}

/** Updates one installment's payment status/fields and syncs bank receipts & TDS confirmation without double counting. */
export function applyInstallmentPaymentUpdate(loan, installmentId, payload) {
  const prevSchedule = Array.isArray(loan?.schedule) ? loan.schedule : [];
  const prevSummary = computeLoanRepaymentSummary(loan);
  const prevTotalTdsPaise = Math.round(prevSummary.totalTdsAmount * 100);
  const nowIso = new Date().toISOString();
  const nextStatus = normalizeInstallmentStatus(payload?.status);

  let updatedInst = null;
  const nextSchedule = prevSchedule.map((rawRow, idx) => {
    const row = normalizeScheduleRow(rawRow, idx);
    if (String(row.id) !== String(installmentId)) return row;

    if (nextStatus === "received") {
      const tdsNum = Math.max(0, Math.round(Number(payload?.tdsAmount || 0) * 100) / 100);
      const receivedNum = Math.max(
        0,
        Math.round(Number(payload?.receivedAmount || 0) * 100) / 100
      );
      const paymentMode = payload?.paymentMode === "Cheque" ? "Cheque" : "RTGS";
      const chequeNumber =
        paymentMode === "Cheque" ? String(payload?.chequeNumber ?? "") : "";

      updatedInst = {
        ...row,
        status: "received",
        receivedAmount: receivedNum,
        tdsAmount: tdsNum,
        paidAmount: Math.round((receivedNum + tdsNum) * 100) / 100,
        draftReceivedAmount: receivedNum,
        draftTdsAmount: tdsNum,
        receivedDate: String(payload?.receivedDate || ""),
        paymentMode,
        chequeNumber,
        holdReason: "",
        comments: String(payload?.comments ?? "").trim(),
        updatedAt: nowIso,
      };
      return updatedInst;
    }

    const draftMode =
      payload?.paymentMode === "Cheque" || payload?.paymentMode === "RTGS"
        ? payload.paymentMode
        : "";
    const draftCheque =
      draftMode === "Cheque" ? String(payload?.chequeNumber ?? "") : "";
    const draftReceived =
      payload?.draftReceivedAmount !== null &&
      payload?.draftReceivedAmount !== undefined &&
      Number.isFinite(Number(payload.draftReceivedAmount))
        ? Math.max(0, Math.round(Number(payload.draftReceivedAmount) * 100) / 100)
        : row.draftReceivedAmount;
    const draftTds =
      payload?.draftTdsAmount !== null &&
      payload?.draftTdsAmount !== undefined &&
      Number.isFinite(Number(payload.draftTdsAmount))
        ? Math.max(0, Math.round(Number(payload.draftTdsAmount) * 100) / 100)
        : row.draftTdsAmount;

    if (nextStatus === "hold") {
      updatedInst = {
        ...row,
        status: "hold",
        receivedAmount: 0,
        tdsAmount: 0,
        paidAmount: 0,
        draftReceivedAmount: draftReceived,
        draftTdsAmount: draftTds,
        receivedDate: String(payload?.receivedDate ?? row.receivedDate ?? ""),
        paymentMode: draftMode,
        chequeNumber: draftCheque,
        holdReason: String(payload?.holdReason ?? "").trim(),
        comments: String(payload?.comments ?? "").trim(),
        updatedAt: nowIso,
      };
      return updatedInst;
    }

    if (nextStatus === "return") {
      updatedInst = {
        ...row,
        status: "return",
        receivedAmount: 0,
        tdsAmount: 0,
        paidAmount: 0,
        draftReceivedAmount: draftReceived,
        draftTdsAmount: draftTds,
        receivedDate: String(payload?.receivedDate ?? row.receivedDate ?? ""),
        paymentMode: draftMode,
        chequeNumber: draftCheque,
        holdReason: "",
        comments: String(payload?.comments ?? "").trim(),
        updatedAt: nowIso,
      };
      return updatedInst;
    }

    updatedInst = {
      ...row,
      status: "pending",
      receivedAmount: 0,
      tdsAmount: 0,
      paidAmount: 0,
      draftReceivedAmount: draftReceived,
      draftTdsAmount: draftTds,
      receivedDate: "",
      paymentMode: draftMode,
      chequeNumber: draftCheque,
      holdReason: "",
      comments: String(payload?.comments ?? "").trim(),
      updatedAt: nowIso,
    };
    return updatedInst;
  });

  const tempLoan = { ...loan, schedule: nextSchedule };
  const nextSummary = computeLoanRepaymentSummary(tempLoan);
  const nextTotalTdsPaise = Math.round(nextSummary.totalTdsAmount * 100);
  const tdsChanged = nextTotalTdsPaise !== prevTotalTdsPaise;

  const existingHistory = Array.isArray(loan?.paymentHistory) ? loan.paymentHistory : [];
  const bankReceiptId = `pay-inst-${installmentId}`;
  const filteredHistory = existingHistory.filter((entry) => {
    const isSameInstReceipt =
      String(entry?.installmentId || "") === String(installmentId) ||
      String(entry?.id || "") === bankReceiptId;
    if (isSameInstReceipt) return false;
    if ((tdsChanged || nextTotalTdsPaise <= 0) && entry?.recordKind === "tds_settlement") {
      return false;
    }
    return true;
  });

  if (updatedInst && updatedInst.status === "received") {
    filteredHistory.push({
      id: bankReceiptId,
      recordKind: "bank_receipt",
      installmentId: updatedInst.id,
      installmentNo: updatedInst.installmentNo,
      date: updatedInst.receivedDate,
      amount: updatedInst.receivedAmount,
      tdsAmount: updatedInst.tdsAmount,
      method: updatedInst.paymentMode,
      chequeNumber: updatedInst.chequeNumber,
      note: `Installment #${String(updatedInst.installmentNo).padStart(2, "0")}`,
      comments: updatedInst.comments,
      updatedAt: nowIso,
    });
  }

  const nextTdsSettlement =
    tdsChanged || nextTotalTdsPaise <= 0
      ? { confirmed: false, receivedDate: "" }
      : normalizeTdsSettlement(loan?.tdsSettlement);

  return {
    updatedLoan: {
      ...loan,
      schedule: nextSchedule,
      paymentHistory: sortPaymentHistory(filteredHistory),
      tdsSettlement: nextTdsSettlement,
      updatedAt: nowIso,
    },
    tdsWasReset: tdsChanged && prevTotalTdsPaise > 0 && Boolean(loan?.tdsSettlement?.confirmed),
  };
}

/** Updates Total TDS confirmation and maintains a single separate TDS settlement record without double counting. */
export function applyTdsSettlementUpdate(loan, { confirmed, receivedDate = "" }) {
  const summary = computeLoanRepaymentSummary(loan);
  const nowIso = new Date().toISOString();
  const existingHistory = Array.isArray(loan?.paymentHistory) ? loan.paymentHistory : [];
  const baseHistory = existingHistory.filter(
    (entry) => entry?.recordKind !== "tds_settlement"
  );

  if (!confirmed || summary.totalTdsAmount <= 0) {
    return {
      ...loan,
      tdsSettlement: { confirmed: false, receivedDate: "" },
      paymentHistory: sortPaymentHistory(baseHistory),
      updatedAt: nowIso,
    };
  }

  const cleanDate = String(receivedDate || "").trim();
  if (cleanDate) {
    baseHistory.push({
      id: `tds-settlement-${loan?.id || "loan"}`,
      recordKind: "tds_settlement",
      date: cleanDate,
      amount: summary.totalTdsAmount,
      method: "TDS Settlement",
      note: `Total TDS Received (${summary.tdsInstallmentsCount} ${
        summary.tdsInstallmentsCount === 1 ? "installment" : "installments"
      })`,
      updatedAt: nowIso,
    });
  }

  return {
    ...loan,
    tdsSettlement: { confirmed: true, receivedDate: cleanDate },
    paymentHistory: sortPaymentHistory(baseHistory),
    updatedAt: nowIso,
  };
}

/** Checks whether a record represents a loan entry created in Loan Management. */
export function isLoanRecord(record) {
  return Boolean(
    record &&
      (record.recordType === "loan" ||
        (Number.isFinite(Number(record.loanAmount)) &&
          Number.isFinite(Number(record.receivableAmount))))
  );
}

/** Returns local YYYY-MM-DD date string for today or a supplied Date instance. */
export function getLocalIsoDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Flattens all loan schedules into normalized Due Tracker rows backed by the single loan store. */
export function buildDueTrackerRows(loans = [], todayKey = getLocalIsoDate()) {
  const rows = [];

  for (const loan of Array.isArray(loans) ? loans : []) {
    if (!isLoanRecord(loan)) continue;
    const schedule = Array.isArray(loan.schedule) ? loan.schedule : [];
    const loanCode = String(loan.loanId || loan.requestCode || "Loan").trim();
    const clientName = String(loan.clientName || loan.recipient || "Client").trim();

    for (let idx = 0; idx < schedule.length; idx += 1) {
      const inst = normalizeScheduleRow(schedule[idx], idx);
      const installmentNo = Number(inst.installmentNo ?? idx + 1);
      const installmentId = inst.id || `inst-${installmentNo}`;
      const dueDate = String(inst.dueDate || "").trim();
      const dueAmount = inst.amount;
      const receivedAmount = inst.status === "received" ? inst.receivedAmount : 0;
      const tdsAmount = inst.status === "received" ? inst.tdsAmount : 0;
      const balance =
        inst.status === "received"
          ? Math.max(0, Math.round((dueAmount - receivedAmount - tdsAmount) * 100) / 100)
          : dueAmount;
      const isToday = Boolean(dueDate && dueDate === todayKey);
      const isOverdue = Boolean(dueDate && dueDate < todayKey && inst.status !== "received");

      rows.push({
        key: `${loan.id}::${installmentId}`,
        loanId: loan.id,
        loanCode,
        clientName,
        installmentId,
        installmentNo,
        dueDate,
        dueAmount,
        receivedAmount,
        tdsAmount,
        balance,
        status: inst.status,
        isToday,
        isOverdue,
        installment: inst,
        loan,
      });
    }
  }

  return rows.sort((a, b) => {
    const dateA = a.dueDate || "9999-12-31";
    const dateB = b.dueDate || "9999-12-31";
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    const codeCmp = a.loanCode.localeCompare(b.loanCode);
    if (codeCmp !== 0) return codeCmp;
    return a.installmentNo - b.installmentNo;
  });
}

/** Filters Due Tracker rows by tab scope, search query, due-date range, status, and overdue state. */
export function filterDueTrackerRows(
  rows = [],
  {
    tab = "today",
    search = "",
    fromDate = "",
    toDate = "",
    status = "all",
    overdue = "all",
  } = {}
) {
  const query = String(search || "").trim().toLowerCase();
  const cleanFrom = String(fromDate || "").trim();
  const cleanTo = String(toDate || "").trim();
  const cleanStatus = String(status || "all").trim().toLowerCase();
  const cleanOverdue = String(overdue || "all").trim().toLowerCase();

  return rows.filter((row) => {
    if (tab === "today" && !row.isToday) return false;

    if (cleanFrom && (!row.dueDate || row.dueDate < cleanFrom)) return false;
    if (cleanTo && (!row.dueDate || row.dueDate > cleanTo)) return false;

    if (cleanStatus !== "all" && row.status !== cleanStatus) return false;

    if (cleanOverdue === "overdue" && !row.isOverdue) return false;
    if (cleanOverdue === "ontime" && row.isOverdue) return false;

    if (query) {
      const instPad = String(row.installmentNo).padStart(2, "0");
      const haystack = [
        row.loanCode,
        row.clientName,
        `#${instPad}`,
        instPad,
        row.status,
        row.installment?.paymentMode,
        row.installment?.chequeNumber,
        row.installment?.holdReason,
        row.installment?.comments,
        row.loan?.draweeBank,
        row.loan?.draweeBankBranch,
        formatDisplayDate(row.dueDate),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/** Computes summary card totals (in exact paise) for Today's Dues and the active tab rows. */
export function computeDueTrackerSummary(allRows = [], scopeRows = []) {
  let todayDuePaise = 0;
  let todayCount = 0;
  let todayReceivedCount = 0;

  for (const row of allRows) {
    if (!row.isToday) continue;
    todayCount += 1;
    todayDuePaise += Math.round(Number(row.dueAmount || 0) * 100);
    if (row.status === "received") todayReceivedCount += 1;
  }

  let receivedPaise = 0;
  let receivedTdsPaise = 0;
  let receivedCount = 0;
  let pendingPaise = 0;
  let pendingCount = 0;
  let pendingOverdueCount = 0;
  let holdPaise = 0;
  let holdCount = 0;
  let returnPaise = 0;
  let returnCount = 0;
  let dueScopePaise = 0;
  let balanceScopePaise = 0;

  for (const row of scopeRows) {
    const dueP = Math.round(Number(row.dueAmount || 0) * 100);
    const recP = Math.round(Number(row.receivedAmount || 0) * 100);
    const tdsP = Math.round(Number(row.tdsAmount || 0) * 100);
    const balP = Math.round(Number(row.balance || 0) * 100);

    dueScopePaise += dueP;
    balanceScopePaise += balP;

    if (row.status === "received") {
      receivedCount += 1;
      receivedPaise += recP;
      receivedTdsPaise += tdsP;
    } else if (row.status === "hold") {
      holdCount += 1;
      holdPaise += dueP;
    } else if (row.status === "return") {
      returnCount += 1;
      returnPaise += dueP;
    } else {
      pendingCount += 1;
      pendingPaise += dueP;
      if (row.isOverdue) pendingOverdueCount += 1;
    }
  }

  return {
    todayDueAmount: todayDuePaise / 100,
    todayCount,
    todayReceivedCount,
    receivedAmount: receivedPaise / 100,
    receivedTdsAmount: receivedTdsPaise / 100,
    receivedCount,
    pendingAmount: pendingPaise / 100,
    pendingCount,
    pendingOverdueCount,
    holdAmount: holdPaise / 100,
    holdCount,
    returnAmount: returnPaise / 100,
    returnCount,
    scopeDueAmount: dueScopePaise / 100,
    scopeBalanceAmount: balanceScopePaise / 100,
  };
}

