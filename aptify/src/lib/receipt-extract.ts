// Turns the raw text OCR read from a GCash / Maya receipt screenshot into structured fields.
// Pure functions, no browser or network needed, so it is easy to test and tune.
//
// Pipeline (classic information extraction):
//   1. Normalize   : split into lines, collapse spaces
//   2. Classify    : which provider is this receipt from (keyword scoring)
//   3. Extract     : amount, reference number, date (patterns + context scoring)
//   4. Validate    : compare against what the tenant says they are paying

export type Provider = "gcash" | "maya";

export type ReceiptReading = {
  provider: Provider | null;
  amount: number | null;
  reference: string | null; // as printed, e.g. "5034 567 890"
  date: string | null; // YYYY-MM-DD
};

export const EMPTY_READING: ReceiptReading = {
  provider: null,
  amount: null,
  reference: null,
  date: null,
};

// ---------- 1. Normalize ----------

function toLines(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
}

// ---------- 2. Provider ----------

function detectProvider(text: string): Provider | null {
  const gcash = (text.match(/g\s?-?\s?cash/gi) ?? []).length;
  const maya = (text.match(/pay\s?maya|maya/gi) ?? []).length;
  if (gcash === 0 && maya === 0) return null;
  return gcash >= maya ? "gcash" : "maya";
}

// ---------- 3a. Amount ----------

// OCR often reads the peso sign as P, PHP, £ or similar.
const MONEY = /(?:(₱|PHP|Php|php|P|£)\s?)?(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})(?!\d)/g;

const AMOUNT_WORDS = /total|amount|sent|paid|payment|send/;
const NOT_AMOUNT_WORDS = /balance|fee|charge|change|convenience/;

function detectAmount(lines: string[]): number | null {
  let best: { value: number; score: number } | null = null;

  lines.forEach((line, i) => {
    const lower = line.toLowerCase();
    const previous = (lines[i - 1] ?? "").toLowerCase();

    for (const m of line.matchAll(MONEY)) {
      const value = Number(m[2].replace(/,/g, "") + "." + m[3]);
      if (!(value > 0) || value >= 10_000_000) continue;

      let score = 0;
      if (m[1]) score += 2; // has a peso sign
      if (AMOUNT_WORDS.test(lower)) score += 3; // label on the same line
      else if (AMOUNT_WORDS.test(previous)) score += 2; // label on the line above
      if (NOT_AMOUNT_WORDS.test(lower)) score -= 6;
      else if (NOT_AMOUNT_WORDS.test(previous)) score -= 4;

      if (!best || score > best.score) best = { value, score };
    }
  });

  const found = best as { value: number; score: number } | null;
  return found && found.score >= 0 ? found.value : null;
}

// ---------- 3b. Reference number ----------

// OCR often misreads the period in "Ref No." as a comma or colon, so allow those too.
const REF_LABEL =
  /(?:ref(?:erence)?[.,:;]?\s*(?:no[.,:;]?|number|num[.,:;]?|id|#)?|trans(?:action)?[.,:;]?\s*(?:no[.,:;]?|number|id|#))\s*[:#.,;]*\s*(.*)$/i;

// GCash prints its reference as 4-3-6 digits ("5047 850 152186"). Used only as a fallback
// when the "Ref No." label itself could not be read.
const GCASH_REF_SHAPE = /\b\d{4}\s\d{3}\s\d{4,6}\b/;

function cleanReference(raw: string): string | null {
  const groups = raw.trim().split(/[ -]+/).filter(Boolean);
  if (groups.length === 0 || !/^[A-Z0-9]+$/i.test(groups[0])) return null;

  const parts = [groups[0]];
  // Numeric references are printed in groups ("5034 567 890"). Keep absorbing digit groups,
  // but stop at short ones (a day number such as "05") and at years, so a date printed on the
  // same line is not swallowed. Letter+digit references (Maya style) are a single token.
  if (/^\d+$/.test(groups[0])) {
    let total = groups[0].length;
    for (const g of groups.slice(1)) {
      if (!/^\d{3,}$/.test(g) || /^20\d{2}$/.test(g) || total + g.length > 16) break;
      parts.push(g);
      total += g.length;
    }
  }

  const value = parts.join(" ");
  const compact = value.replace(/[^A-Z0-9]/gi, "");
  const digits = compact.replace(/\D/g, "").length;
  if (compact.length < 6 || digits < 4) return null;
  return value;
}

function detectReference(lines: string[]): string | null {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(REF_LABEL);
    if (!m) continue;
    // The number is on the same line, or (Maya style) on the next one.
    const sameLine = cleanReference(m[1] ?? "");
    if (sameLine) return sameLine;
    const nextLine = lines[i + 1] ? cleanReference(lines[i + 1]) : null;
    if (nextLine) return nextLine;
  }
  for (const line of lines) {
    const shape = line.match(GCASH_REF_SHAPE);
    if (shape) return shape[0].replace(/\s+/g, " ");
  }
  return null;
}

// ---------- 3c. Date ----------

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

const MONTH_RE =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const MDY = new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})\\b`, "i");
const DMY = new RegExp(`\\b(\\d{1,2})\\s+${MONTH_RE}\\.?,?\\s+(20\\d{2})\\b`, "i");
const ISO = /\b(20\d{2})-(\d{2})-(\d{2})\b/;

function toIso(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d.toISOString().slice(0, 10);
}

function monthNumber(name: string) {
  return MONTHS[name.slice(0, 3).toLowerCase()];
}

function detectDate(text: string): string | null {
  const mdy = text.match(MDY);
  if (mdy) {
    const iso = toIso(Number(mdy[3]), monthNumber(mdy[1]), Number(mdy[2]));
    if (iso) return iso;
  }
  const dmy = text.match(DMY);
  if (dmy) {
    const iso = toIso(Number(dmy[3]), monthNumber(dmy[2]), Number(dmy[1]));
    if (iso) return iso;
  }
  const iso = text.match(ISO);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  return null;
}

// ---------- Public: extract ----------

export function extractReceipt(text: string): ReceiptReading {
  const lines = toLines(text);
  const joined = lines.join("\n");
  return {
    provider: detectProvider(joined),
    amount: detectAmount(lines),
    reference: detectReference(lines),
    date: detectDate(joined),
  };
}

export function hasAnything(r: ReceiptReading) {
  return r.provider !== null || r.amount !== null || r.reference !== null || r.date !== null;
}

// ---------- 4. Validate against what the tenant entered ----------

export type Check = { tone: "ok" | "warn" | "info"; text: string };

const PROVIDER_NAME: Record<Provider, string> = { gcash: "GCash", maya: "Maya" };
const MAX_AGE_DAYS = 60;

export function checkReading(
  r: ReceiptReading,
  expected: { amount: number; provider: Provider },
  fmtMoney: (n: number) => string,
  fmtDate: (iso: string) => string,
  todayIso: string
): Check[] {
  const checks: Check[] = [];

  // Provider
  if (r.provider === null) {
    checks.push({ tone: "info", text: "Couldn't tell if this is a GCash or Maya receipt." });
  } else if (r.provider !== expected.provider) {
    checks.push({
      tone: "warn",
      text: `This looks like a ${PROVIDER_NAME[r.provider]} receipt, but you chose ${PROVIDER_NAME[expected.provider]}.`,
    });
  } else {
    checks.push({ tone: "ok", text: `Looks like a ${PROVIDER_NAME[r.provider]} receipt.` });
  }

  // Amount
  if (r.amount === null) {
    checks.push({ tone: "info", text: "Couldn't read the amount." });
  } else if (Math.abs(r.amount - expected.amount) < 0.005) {
    checks.push({ tone: "ok", text: `Amount matches (${fmtMoney(r.amount)}).` });
  } else {
    checks.push({
      tone: "warn",
      text: `The receipt shows ${fmtMoney(r.amount)}, but you are paying ${fmtMoney(expected.amount)}.`,
    });
  }

  // Reference number
  if (r.reference === null) {
    checks.push({ tone: "info", text: "Couldn't find a reference number. Type it in if you have one." });
  } else {
    checks.push({ tone: "ok", text: `Reference number found: ${r.reference}.` });
  }

  // Date
  if (r.date !== null) {
    const ageDays = Math.round(
      (Date.parse(todayIso + "T00:00:00Z") - Date.parse(r.date + "T00:00:00Z")) / 86_400_000
    );
    if (ageDays < -1) {
      checks.push({ tone: "warn", text: `The receipt date (${fmtDate(r.date)}) is in the future.` });
    } else if (ageDays > MAX_AGE_DAYS) {
      checks.push({ tone: "warn", text: `The receipt is dated ${fmtDate(r.date)}, which is over ${MAX_AGE_DAYS} days ago.` });
    } else {
      checks.push({ tone: "ok", text: `Dated ${fmtDate(r.date)}.` });
    }
  }

  return checks;
}

// ---------- 5. Validate against the payment record (landlord side) ----------

// Compare references ignoring spaces, dashes and letter case.
export function normalizeReference(value: string): string {
  return value.replace(/[^A-Z0-9]/gi, "").toUpperCase();
}

export type PaymentRecord = {
  amount: number; // what the tenant said they sent
  method: Provider; // the method the tenant chose
  typedReference: string | null; // the reference number the tenant entered
  sentOn: string; // YYYY-MM-DD the tenant sent the payment in the app
};

export function checkForLandlord(
  r: ReceiptReading,
  p: PaymentRecord,
  fmtMoney: (n: number) => string,
  fmtDate: (iso: string) => string,
  duplicateReference: boolean
): Check[] {
  const checks: Check[] = [];

  // Provider
  if (r.provider === null) {
    checks.push({ tone: "info", text: "Couldn't tell if this is a GCash or Maya receipt." });
  } else if (r.provider !== p.method) {
    checks.push({
      tone: "warn",
      text: `The receipt looks like ${PROVIDER_NAME[r.provider]}, but the tenant chose ${PROVIDER_NAME[p.method]}.`,
    });
  } else {
    checks.push({ tone: "ok", text: `Looks like a ${PROVIDER_NAME[r.provider]} receipt.` });
  }

  // Amount
  if (r.amount === null) {
    checks.push({ tone: "info", text: "Couldn't read the amount from the image." });
  } else if (Math.abs(r.amount - p.amount) < 0.005) {
    checks.push({ tone: "ok", text: `The receipt amount matches (${fmtMoney(r.amount)}).` });
  } else {
    checks.push({
      tone: "warn",
      text: `The receipt shows ${fmtMoney(r.amount)}, but the tenant entered ${fmtMoney(p.amount)}.`,
    });
  }

  // Reference number
  const typed = p.typedReference?.trim() || null;
  if (r.reference && typed) {
    if (normalizeReference(r.reference) === normalizeReference(typed)) {
      checks.push({ tone: "ok", text: "The reference number matches what the tenant entered." });
    } else {
      checks.push({
        tone: "warn",
        text: `The receipt reference (${r.reference}) is different from what the tenant entered (${typed}).`,
      });
    }
  } else if (r.reference) {
    checks.push({ tone: "info", text: `Reference number on the receipt: ${r.reference}.` });
  } else if (typed) {
    checks.push({ tone: "info", text: "Couldn't find the reference number on the image to compare." });
  } else {
    checks.push({ tone: "info", text: "No reference number found." });
  }

  // Reused receipt
  if (duplicateReference) {
    checks.push({
      tone: "warn",
      text: "This reference number is already on another payment. Make sure this receipt isn't being reused.",
    });
  }

  // Date (compared with the day the tenant sent it)
  if (r.date !== null) {
    const ageDays = Math.round(
      (Date.parse(p.sentOn + "T00:00:00Z") - Date.parse(r.date + "T00:00:00Z")) / 86_400_000
    );
    if (ageDays < -1) {
      checks.push({ tone: "warn", text: `The receipt date (${fmtDate(r.date)}) is after the day it was sent.` });
    } else if (ageDays > MAX_AGE_DAYS) {
      checks.push({ tone: "warn", text: `The receipt is dated ${fmtDate(r.date)}, over ${MAX_AGE_DAYS} days before it was sent.` });
    } else {
      checks.push({ tone: "ok", text: `Dated ${fmtDate(r.date)}.` });
    }
  }

  return checks;
}