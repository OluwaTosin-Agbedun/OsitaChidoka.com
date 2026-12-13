import { SITE_CONFIG } from "./site-config";

/**
 * Automatically converts SharePoint, OneDrive, and general document links into direct download links by
 * appending or updating the `download=1` query parameter while preserving existing tokens (e.g. `?e=MRkHlg`).
 */
export function formatDocumentDownloadUrl(url: string | undefined | null): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed || trimmed === "#") return trimmed;

  // 1. If download=1 is already present as a parameter, leave unchanged
  if (/[\?&]download=1(&|$|#)/.test(trimmed)) {
    return trimmed;
  }

  // 2. If another download parameter exists (e.g., download=0 or download=false), replace it with download=1
  if (/([\?&]download=)[^&#]*/.test(trimmed)) {
    return trimmed.replace(/([\?&]download=)[^&#]*/, "$11");
  }

  // 3. Otherwise, append download=1 (preserving any # hash fragment if present)
  const hashIndex = trimmed.indexOf("#");
  const baseUrl = hashIndex !== -1 ? trimmed.slice(0, hashIndex) : trimmed;
  const hashPart = hashIndex !== -1 ? trimmed.slice(hashIndex) : "";

  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}download=1${hashPart}`;
}

/**
 * Generates a clean, human-readable, SEO-friendly URL slug from any text title.
 * Converts to lowercase, strips accents and special chars, replaces spaces with hyphens,
 * and collapses redundant hyphens.
 */
export function slugify(text: string | undefined | null): string {
  if (!text) return "";
  return text
    .toString()
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove accents
    .replace(/[^a-z0-9\s-]/g, "") // Remove special characters
    .replace(/\s+/g, "-") // Replace spaces with -
    .replace(/-+/g, "-") // Collapse consecutive -
    .replace(/^-+|-+$/g, ""); // Trim leading/trailing -
}

/**
 * Safely strips HTML tags and markdown formatting from a text string for use in meta descriptions.
 */
export function stripHtml(input: string | undefined | null): string {
  if (!input) return "";
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Formats an absolute production URL for canonical links and Open Graph meta tags.
 */
export function getAbsoluteUrl(path: string = "/"): string {
  const baseUrl = SITE_CONFIG.productionUrl.replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl}${cleanPath}`;
}

const MONTH_MAP: Record<string, number> = {
  january: 0, jan: 0,
  february: 1, feb: 1,
  march: 2, mar: 2,
  april: 3, apr: 3,
  may: 4,
  june: 5, jun: 5,
  july: 6, jul: 6,
  august: 7, aug: 7,
  september: 8, sep: 8, sept: 8,
  october: 9, oct: 9,
  november: 10, nov: 10,
  december: 11, dec: 11,
};

/**
 * Parses free-text dates including ordinal suffixes ("4th December 2026"),
 * DD/MM/YYYY ("04/12/2026"), ISO ("2026-12-04"), and "Month YYYY" ("July 2026").
 */
export function parseFlexibleDate(
  dateStr: string | undefined | null,
  fallbackYear?: number | string
): Date | null {
  const validFallbackYear =
    fallbackYear && /^\d{4}$/.test(String(fallbackYear).trim())
      ? Number(fallbackYear)
      : undefined;

  if (!dateStr || !dateStr.trim()) {
    return validFallbackYear ? new Date(validFallbackYear, 0, 1) : null;
  }

  let clean = dateStr
    .replace(/[•·]/g, " ")
    .replace(/\b(\d{4})\b(\s*[,;.-]?\s*\b\1\b)+/g, "$1")
    .replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, "$1")
    .replace(/\s+/g, " ")
    .trim();

  // 1. ISO YYYY-MM-DD (or starting with YYYY-MM-DD)
  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T|\s)/);
  if (isoMatch) {
    const yr = Number(isoMatch[1]);
    const mo = Number(isoMatch[2]) - 1;
    const dy = Number(isoMatch[3]);
    const d = new Date(yr, mo, dy);
    if (!isNaN(d.getTime())) return d;
  }

  // 2. Numeric DD/MM/YYYY or DD-MM-YYYY (defaults to DD/MM when both <= 12)
  const slashMatch = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (slashMatch) {
    const p1 = Number(slashMatch[1]);
    const p2 = Number(slashMatch[2]);
    const yr = Number(slashMatch[3]);
    const month = p2 > 12 ? p1 - 1 : p2 - 1;
    const day = p2 > 12 ? p2 : p1;
    const d = new Date(yr, month, day);
    if (!isNaN(d.getTime())) return d;
  }

  // Append fallback year if no 4-digit year present
  if (validFallbackYear && !/\b\d{4}\b/.test(clean)) {
    clean = `${clean} ${validFallbackYear}`;
  }

  // 3. "Day Month YYYY" (e.g., "4 December 2026" or "10 December, 2026")
  const dmyMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const monthIdx = MONTH_MAP[dmyMatch[2].toLowerCase()];
    const yr = Number(dmyMatch[3]);
    if (monthIdx !== undefined) {
      const d = new Date(yr, monthIdx, day);
      if (!isNaN(d.getTime())) return d;
    }
  }

  // 4. "Month Day, YYYY" (e.g., "December 4, 2026")
  const mdyMatch = clean.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (mdyMatch) {
    const monthIdx = MONTH_MAP[mdyMatch[1].toLowerCase()];
    const day = Number(mdyMatch[2]);
    const yr = Number(mdyMatch[3]);
    if (monthIdx !== undefined) {
      const d = new Date(yr, monthIdx, day);
      if (!isNaN(d.getTime())) return d;
    }
  }

  // 5. "Month YYYY" (e.g., "July 2026")
  const myMatch = clean.match(/^([A-Za-z]+),?\s+(\d{4})$/);
  if (myMatch) {
    const monthIdx = MONTH_MAP[myMatch[1].toLowerCase()];
    const yr = Number(myMatch[2]);
    if (monthIdx !== undefined) {
      const d = new Date(yr, monthIdx, 1);
      if (!isNaN(d.getTime())) return d;
    }
  }

  const parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) return parsed;

  return validFallbackYear ? new Date(validFallbackYear, 0, 1) : null;
}

export function safeIsoDate(dateStr: string | undefined | null, defaultIso?: string): string {
  const fallback = defaultIso || new Date().toISOString();
  const d = parseFlexibleDate(dateStr);
  if (!d) return fallback;
  return d.toISOString();
}

export function safeSortTime(dateStr: string | undefined | null, fallbackYear?: number | string): number {
  const d = parseFlexibleDate(dateStr, fallbackYear);
  return d ? d.getTime() : 0;
}

/**
 * Formats an YYYY-MM-DD input into a clean human-readable date (e.g., "10 December 2026").
 */
export function formatCleanEssayDateFromIso(isoYmd: string): string {
  const d = parseFlexibleDate(isoYmd);
  if (!d) return isoYmd;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Extracts YYYY-MM-DD for an HTML <input type="date"> from free-text essay date + year.
 */
export function formatDatePickerValue(monthStr: string | undefined | null, yearVal?: number | string): string {
  const d = parseFlexibleDate(monthStr, yearVal);
  if (!d) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Resolves the canonical grouping year for an essay, preferring any explicit 4-digit year in `month`.
 */
export function getEssayYear(essay: { month?: string; year?: number; publishedAt?: string }): number {
  if (essay.month) {
    const yearMatch = essay.month.match(/\b(19\d{2}|20\d{2})\b/);
    if (yearMatch) return Number(yearMatch[1]);
  }
  if (essay.year && Number.isFinite(Number(essay.year))) {
    return Number(essay.year);
  }
  if (essay.publishedAt) {
    const d = parseFlexibleDate(essay.publishedAt);
    if (d) return d.getFullYear();
  }
  return new Date().getFullYear();
}

/**
 * Computes a reliable sort timestamp for an essay (handles ordinals, DD/MM/YYYY, Month YYYY, and publishedAt).
 */
export function getEssaySortTime(essay: { month?: string; year?: number; publishedAt?: string; createdAt?: string }): number {
  const fromMonth = safeSortTime(essay.month, essay.year);
  if (fromMonth > 0) return fromMonth;
  const fromPub = safeSortTime(essay.publishedAt || essay.createdAt);
  if (fromPub > 0) return fromPub;
  return essay.year ? new Date(essay.year, 0, 1).getTime() : 0;
}

export function sortEssaysNewestFirst<T extends { month?: string; year?: number; publishedAt?: string; createdAt?: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const diff = getEssaySortTime(b) - getEssaySortTime(a);
    if (diff !== 0) return diff;
    const pubDiff = safeSortTime(b.publishedAt || b.createdAt) - safeSortTime(a.publishedAt || a.createdAt);
    return pubDiff;
  });
}

/**
 * Sanitizes and formats an essay's month/date string so that duplicate years
 * (e.g., "27 August 2026 2026") never occur now or in future essays.
 */
export function formatEssayDate(monthStr: string | undefined | null, yearVal?: number | string): string {
  if (!monthStr) {
    return yearVal ? String(yearVal) : "";
  }

  // 1. Clean up duplicate 4-digit years (e.g., "2026 2026" or "2026, 2026")
  let clean = monthStr.replace(/\b(\d{4})\b(\s*[,;.-]?\s*\b\1\b)+/g, "$1").trim();

  // 2. Remove any extra year occurrences if yearVal is specified
  if (yearVal) {
    const yStr = String(yearVal).trim();
    const regex = new RegExp(`(\\b${yStr}\\b)(\\s*[,;.-]?\\s*\\b${yStr}\\b)+`, "g");
    clean = clean.replace(regex, "$1").trim();
  }

  // 3. If clean still has no 4-digit year and yearVal is provided, append the year cleanly
  if (yearVal && !/\b\d{4}\b/.test(clean)) {
    clean = `${clean} ${yearVal}`;
  }

  return clean;
}


