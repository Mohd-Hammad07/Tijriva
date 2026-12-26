import * as XLSX from "xlsx";
import type { SaleRow } from "@/types/tijriva";

export type SupportedProvider =
  | "Foodics"
  | "Marn"
  | "Qoyod"
  | "Wafeq"
  | "Daftra"
  | "QuickBooks / Zoho / Odoo"
  | "Google Sheets"
  | "Custom JSON";

export interface ProviderSpec {
  id: SupportedProvider;
  category: "pos" | "accounting" | "generic";
  authMode: "partner-oauth" | "api-key" | "public-csv";
  defaultEndpointPlaceholder: string;
  defaultAuthHeader: string;
  requirement_en: string;
  requirement_ar: string;
}

export const PROVIDER_SPECS: Record<SupportedProvider, ProviderSpec> = {
  Foodics: {
    id: "Foodics",
    category: "pos",
    authMode: "partner-oauth",
    defaultEndpointPlaceholder: "https://api.foodics.com/v5/orders",
    defaultAuthHeader: "Authorization",
    requirement_en:
      "Requires Foodics App Marketplace partner agreement & OAuth Bearer token.",
    requirement_ar:
      "يتطلب اتفاقية شريك مع فودكس (App Marketplace) ورمز Bearer.",
  },
  Marn: {
    id: "Marn",
    category: "pos",
    authMode: "partner-oauth",
    defaultEndpointPlaceholder: "https://api.marnpos.com/v1/sales",
    defaultAuthHeader: "Authorization",
    requirement_en: "Requires Marn partner API credentials.",
    requirement_ar: "يتطلب بيانات اعتماد شريك مع مرن.",
  },
  Qoyod: {
    id: "Qoyod",
    category: "accounting",
    authMode: "api-key",
    defaultEndpointPlaceholder: "https://www.qoyod.com/api/2.0/invoices",
    defaultAuthHeader: "API-KEY",
    requirement_en: "Requires your Qoyod merchant API-KEY (ZATCA compliant).",
    requirement_ar: "يتطلب مفتاح API-KEY من حسابك في قيود.",
  },
  Wafeq: {
    id: "Wafeq",
    category: "accounting",
    authMode: "api-key",
    defaultEndpointPlaceholder: "https://api.wafeq.com/v1/invoices/",
    defaultAuthHeader: "Authorization",
    requirement_en:
      "Requires Wafeq ZATCA Phase 2 API key (Api-Key <token>).",
    requirement_ar: "يتطلب مفتاح وافق المتوافق مع المرحلة الثانية لزاتكا.",
  },
  Daftra: {
    id: "Daftra",
    category: "accounting",
    authMode: "api-key",
    defaultEndpointPlaceholder: "https://your-org.daftra.com/api2/invoices",
    defaultAuthHeader: "APIKEY",
    requirement_en: "Requires Daftra domain endpoint & APIKEY header.",
    requirement_ar: "يتطلب رابط دفترة ومفتاح APIKEY.",
  },
  "QuickBooks / Zoho / Odoo": {
    id: "QuickBooks / Zoho / Odoo",
    category: "accounting",
    authMode: "api-key",
    defaultEndpointPlaceholder: "https://your-erp.example.com/api/sales",
    defaultAuthHeader: "Authorization",
    requirement_en: "Requires OAuth/REST token from QuickBooks, Zoho, or Odoo.",
    requirement_ar: "يتطلب رمز REST / OAuth من نظامك المحاسبي.",
  },
  "Google Sheets": {
    id: "Google Sheets",
    category: "generic",
    authMode: "public-csv",
    defaultEndpointPlaceholder:
      "https://docs.google.com/spreadsheets/d/.../export?format=csv",
    defaultAuthHeader: "",
    requirement_en: "Published Google Sheet CSV URL (end-to-end v1 ready).",
    requirement_ar: "رابط CSV منشور من Google Sheets (جاهز للربط المباشر).",
  },
  "Custom JSON": {
    id: "Custom JSON",
    category: "generic",
    authMode: "api-key",
    defaultEndpointPlaceholder: "https://your-pos-middleware.example.com/sales",
    defaultAuthHeader: "Authorization",
    requirement_en: "Any HTTPS JSON endpoint or webhook payload.",
    requirement_ar: "أي نقطة نهاية HTTPS JSON أو Webhook.",
  },
};

/**
 * Basic SSRF guard: allow only public HTTPS URLs (blocks localhost, private IPs, metadata IPs).
 */
export function validateSafeHttpsUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Only https:// endpoints are permitted.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    throw new Error("Private or local network addresses are not allowed.");
  }

  return parsed;
}

function toNum(v: unknown, fallback = 0): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  const cleaned = String(v ?? "")
    .replace(/SAR|ريال|ر\.س|,/gi, "")
    .trim();
  if (!cleaned) return fallback;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function toDateStr(v: unknown): string {
  const s = String(v ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const ts = Date.parse(s);
  if (!Number.isNaN(ts)) return new Date(ts).toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

/**
 * Normalizes heterogeneous Foodics / Marn / Qoyod / Wafeq / Daftra / generic payloads into SaleRow[].
 */
export function normalizeProviderPayload(
  provider: string,
  payload: unknown
): SaleRow[] {
  let records: Record<string, unknown>[] = [];

  if (Array.isArray(payload)) {
    records = payload.filter(
      (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
    );
  } else if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    const candidateArray =
      obj.data ??
      obj.orders ??
      obj.invoices ??
      obj.results ??
      obj.items ??
      obj.rows;
    if (Array.isArray(candidateArray)) {
      records = candidateArray.filter(
        (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
      );
    }
  }

  const out: SaleRow[] = [];

  for (const rec of records) {
    // Handle nested Foodics/Qoyod/Wafeq line items if present
    const lineItems =
      (Array.isArray(rec.products) && rec.products) ||
      (Array.isArray(rec.line_items) && rec.line_items) ||
      (Array.isArray(rec.invoice_items) && rec.invoice_items) ||
      null;

    const parentDate =
      rec.business_date ??
      rec.closed_at ??
      rec.issue_date ??
      rec.created_at ??
      rec.date ??
      rec.sale_date;

    if (lineItems && lineItems.length > 0) {
      for (const li of lineItems) {
        if (!li || typeof li !== "object") continue;
        const item = li as Record<string, unknown>;
        const productName = String(
          item.name ??
            item.product_name ??
            item.product ??
            item.description ??
            `${provider} Item`
        ).trim();
        const category = String(
          item.category ?? item.category_name ?? provider
        ).trim();
        const quantity = Math.max(
          1,
          toNum(item.quantity ?? item.qty ?? item.units, 1)
        );
        const revenue = toNum(
          item.total_price ??
            item.net_sales ??
            item.revenue ??
            item.total ??
            item.amount,
          0
        );
        const cost = toNum(
          item.total_cost ?? item.cost ?? item.cogs ?? item.unit_cost,
          Math.round(revenue * 0.65)
        );
        if (revenue > 0 || cost > 0) {
          out.push({
            date: toDateStr(item.date ?? parentDate),
            product: productName,
            category,
            quantity,
            revenue,
            cost,
          });
        }
      }
      continue;
    }

    const product = String(
      rec.product ??
        rec.item_name ??
        rec.name ??
        rec.title ??
        rec.reference ??
        `${provider} Order`
    ).trim();

    const category = String(
      rec.category ?? rec.branch_name ?? rec.group ?? provider
    ).trim();

    const quantity = Math.max(
      1,
      toNum(rec.quantity ?? rec.qty ?? rec.units ?? 1, 1)
    );

    const revenue = toNum(
      rec.revenue ??
        rec.net_sales ??
        rec.total_price ??
        rec.grand_total ??
        rec.total ??
        rec.amount ??
        rec.sales,
      0
    );

    const cost = toNum(
      rec.cost ?? rec.cogs ?? rec.total_cost ?? rec.expense,
      0
    );

    if (revenue > 0 || cost > 0) {
      out.push({
        date: toDateStr(parentDate),
        product,
        category,
        quantity,
        revenue,
        cost,
      });
    }
  }

  return out;
}

/**
 * Parses CSV text (e.g., from a published Google Sheets CSV export) into SaleRow[].
 */
export function parseCsvStringToSaleRows(
  csvText: string,
  fallbackCategory = "Google Sheets"
): SaleRow[] {
  const wb = XLSX.read(csvText, { type: "string", raw: true });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[sheetName],
    { defval: "" }
  );

  return normalizeProviderPayload(fallbackCategory, rows);
}
