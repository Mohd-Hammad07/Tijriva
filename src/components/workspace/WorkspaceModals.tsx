"use client";

import { useEffect, useState } from "react";
import {
  ArrowUp,
  CheckCircle2,
  Code2,
  Copy,
  KeyRound,
  Link2,
  Lock,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import type { ConnectorItem, SaleRow } from "@/types/tijriva";
import { CONNECTORS_DATA } from "@/data/sampleCafeData";
import {
  PROVIDER_SPECS,
  type SupportedProvider,
} from "@/lib/connectorAdapters";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { isSupabaseClientConfigured, supabase } from "@/lib/supabase";
import { useCanHover } from "@/lib/useMediaCapabilities";

const SAMPLE_FOODICS_JSON = JSON.stringify(
  {
    data: [
      {
        business_date: "2026-09-01",
        products: [
          { name: "Iced latte", category: "Cold Coffee", quantity: 310, total_price: 6200, total_cost: 3720 },
          { name: "Spanish latte", category: "Signature Coffee", quantity: 240, total_price: 5280, total_cost: 3485 },
          { name: "Honey cake", category: "Desserts", quantity: 95, total_price: 2090, total_cost: 1902 },
        ],
      },
      {
        business_date: "2026-10-01",
        products: [
          { name: "Iced latte", category: "Cold Coffee", quantity: 350, total_price: 7000, total_cost: 4200 },
          { name: "Spanish latte", category: "Signature Coffee", quantity: 270, total_price: 5940, total_cost: 4650 },
          { name: "Honey cake", category: "Desserts", quantity: 110, total_price: 2420, total_cost: 2202 },
        ],
      },
    ],
  },
  null,
  2
);

export function WorkspaceModals() {
  const { lang, modal, setModal, setUser, loadCustomData, pushToast } =
    useTijrivaStore();
  const ar = lang === "ar";

  const [connectorTab, setConnectorTab] = useState<
    "connectors" | "ingest" | "api-docs"
  >("connectors");

  // Waitlist request state
  const [reqSystem, setReqSystem] = useState<ConnectorItem | null>(null);
  const [reqEmail, setReqEmail] = useState("");
  const [reqLoading, setReqLoading] = useState(false);

  // Google Sheets live sync state
  const [showSheetsForm, setShowSheetsForm] = useState(false);
  const [sheetUrl, setSheetUrl] = useState("");
  const [syncLoading, setSyncLoading] = useState(false);

  // Partner / API token sync state
  const [apiProvider, setApiProvider] = useState<SupportedProvider | null>(null);
  const [apiEndpoint, setApiEndpoint] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiAuthHeader, setApiAuthHeader] = useState("Authorization");
  const [apiError, setApiError] = useState("");

  // Raw JSON payload ingest state
  const [ingestProvider, setIngestProvider] =
    useState<SupportedProvider>("Foodics");
  const [rawJson, setRawJson] = useState("");
  const [ingestError, setIngestError] = useState("");

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqSystem || reqLoading) return;
    setReqLoading(true);
    try {
      const res = await fetch("/api/integrations/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemName: reqSystem.name,
          contactEmail: reqEmail,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        pushToast(data.error || "Request failed.", "coral");
        return;
      }
      pushToast(
        ar
          ? `تم تسجيل طلب ربط ${reqSystem.name}`
          : `${reqSystem.name} integration requested`,
        "teal"
      );
      setReqEmail("");
      setReqSystem(null);
    } catch {
      pushToast(ar ? "تعذر إرسال الطلب." : "Network error.", "coral");
    } finally {
      setReqLoading(false);
    }
  };

  const handleGoogleSheetsSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetUrl.trim() || syncLoading) return;
    setSyncLoading(true);
    setApiError("");
    try {
      const res = await fetch("/api/integrations/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "google-sheets",
          provider: "Google Sheets",
          endpointUrl: sheetUrl.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        rows?: SaleRow[];
        sourceName?: string;
        rowCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.rows) {
        setApiError(data.error || "Failed to sync Google Sheet.");
        return;
      }
      loadCustomData(data.rows, data.sourceName || "Google Sheets (Live)");
      setModal(null);
      pushToast(
        ar
          ? `تم استيراد ${data.rowCount} صفاً من Google Sheets وتحديث المستشار.`
          : `Synced ${data.rowCount} rows from Google Sheets to Workspace & AI Advisor.`,
        "teal"
      );
    } catch {
      setApiError("Network error while syncing Google Sheets.");
    } finally {
      setSyncLoading(false);
    }
  };

  const handleProviderApiSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiProvider || syncLoading) return;
    setSyncLoading(true);
    setApiError("");
    try {
      const res = await fetch("/api/integrations/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "provider-api",
          provider: apiProvider,
          endpointUrl: apiEndpoint.trim(),
          apiKey: apiKey.trim(),
          authHeader: apiAuthHeader.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        rows?: SaleRow[];
        sourceName?: string;
        rowCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.rows) {
        setApiError(data.error || "Provider API sync failed.");
        return;
      }
      loadCustomData(data.rows, data.sourceName || `${apiProvider} · Live API`);
      setModal(null);
      pushToast(
        ar
          ? `تم جلب ${data.rowCount} صفاً من ${apiProvider} وتغذية المستشار الذكي.`
          : `Synced ${data.rowCount} rows from ${apiProvider} into AI Advisor.`,
        "teal"
      );
    } catch {
      setApiError("Network error connecting to provider endpoint.");
    } finally {
      setSyncLoading(false);
    }
  };

  const handleJsonIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawJson.trim() || syncLoading) return;
    setSyncLoading(true);
    setIngestError("");
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        setIngestError(ar ? "صيغة JSON غير صالحة." : "Invalid JSON syntax.");
        setSyncLoading(false);
        return;
      }

      const res = await fetch("/api/advisor/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: ingestProvider,
          payload: parsed,
          lang,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        rows?: SaleRow[];
        sourceName?: string;
        rowCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.rows) {
        setIngestError(data.error || "Could not ingest JSON rows.");
        return;
      }
      loadCustomData(data.rows, data.sourceName || `${ingestProvider} · API`);
      setModal(null);
      pushToast(
        ar
          ? `تمت تغذية مساحة العمل والمستشار الذكي بـ ${data.rowCount} صفاً.`
          : `Fed ${data.rowCount} normalized rows to Workspace & AI Advisor.`,
        "teal"
      );
    } catch {
      setIngestError("Network error during JSON ingestion.");
    } finally {
      setSyncLoading(false);
    }
  };

  if (modal === "connector") {
    const curlSnippet = `curl -X POST http://localhost:3000/api/advisor/ingest \\
  -H "Content-Type: application/json" \\
  -d '{
    "provider": "Foodics",
    "sourceName": "Riyadh Olaya Branch",
    "payload": [
      { "date": "2026-09-01", "product": "Iced latte", "category": "Cold Coffee", "quantity": 310, "revenue": 6200, "cost": 3720 }
    ],
    "question": "What is my margin and top recommendation?",
    "lang": "${lang}"
  }'`;

    return (
      <div
        className="fixed inset-0 z-50 bg-[#172554]/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={ar ? "ربط نظامك الحالي" : "Connect Your System"}
      >
        <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-3xl w-full max-h-[92dvh] overflow-y-auto border border-[#D9DCEB]">
          {/* Header */}
          <div className="sticky top-0 z-10 bg-white px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#D9DCEB] flex items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-base text-[#172554]">
                {ar
                  ? "ربط نقاط البيع والمحاسبة وواجهة تغذية المستشار"
                  : "Connect POS, Accounting & AI Advisor API"}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {ar
                  ? "لا يتم تفعيل أي حالة اتصال إلا بعد التحقق الفعلي من البيانات."
                  : "Partner connectors stay honest until real credentials sync live data."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModal(null)}
              aria-label={ar ? "إغلاق" : "Close modal"}
              className="cursor-pointer min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-500 hover:text-[#172554] hover:bg-[#F6F7FB] inline-flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Modal Sub-Tabs */}
          <div className="px-6 py-2.5 bg-[#F6F7FB] border-b border-[#D9DCEB] flex flex-wrap gap-2">
            {[
              {
                id: "connectors" as const,
                en: "POS & Accounting",
                ar: "نقاط البيع والمحاسبة",
                Icon: Link2,
              },
              {
                id: "ingest" as const,
                en: "JSON / API Ingest",
                ar: "تغذية JSON / API",
                Icon: UploadCloud,
              },
              {
                id: "api-docs" as const,
                en: "AI Advisor API",
                ar: "واجهة المستشار الذكي",
                Icon: Code2,
              },
            ].map(({ id, en, ar: arLbl, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setConnectorTab(id);
                  setApiError("");
                  setIngestError("");
                }}
                className={`cursor-pointer px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  connectorTab === id
                    ? "bg-[#172554] text-white"
                    : "bg-white border border-[#D9DCEB] text-[#172554] hover:border-[#5B3CC5]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{ar ? arLbl : en}</span>
              </button>
            ))}
          </div>

          <div className="p-6 space-y-5">
            {connectorTab === "connectors" && (
              <>
                {/* Generic Ready v1 Connectors */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setModal("upload")}
                    className="cursor-pointer text-start p-4 rounded-xl border border-[#0F9D91]/40 bg-[#0F9D91]/5 hover:bg-[#0F9D91]/10 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#172554]">
                        CSV / Excel Export (.xlsx)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#0F9D91] text-white text-[10px] font-semibold">
                        {ar ? "جاهز" : "Ready"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {ar
                        ? "رفع مباشر مع مطابقة الأعمدة وفحص الجودة."
                        : "Direct upload with column confirmation & quality checks."}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowSheetsForm((v) => !v);
                      setApiProvider(null);
                      setReqSystem(null);
                    }}
                    className="cursor-pointer text-start p-4 rounded-xl border border-[#0F9D91]/40 bg-[#0F9D91]/5 hover:bg-[#0F9D91]/10 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#172554]">
                        Google Sheets (Live CSV)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#0F9D91] text-white text-[10px] font-semibold">
                        {ar ? "جاهز" : "Ready"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {ar
                        ? "مزامنة مباشرة عبر رابط CSV منشور."
                        : "Fetch live rows from a published CSV URL."}
                    </p>
                  </button>
                </div>

                {showSheetsForm && (
                  <form
                    onSubmit={handleGoogleSheetsSync}
                    className="bg-[#F6F7FB] border border-[#0F9D91]/40 rounded-xl p-4 space-y-3"
                  >
                    <label className="block text-xs font-bold text-[#172554]">
                      {ar
                        ? "رابط Google Sheets CSV المنشور (https://)"
                        : "Published Google Sheets CSV URL (https://)"}
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        required
                        value={sheetUrl}
                        onChange={(e) => setSheetUrl(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/.../export?format=csv"
                        className="flex-1 px-3 py-2 rounded-lg border border-[#D9DCEB] bg-white text-xs text-[#172554]"
                      />
                      <button
                        type="submit"
                        disabled={syncLoading}
                        className="cursor-pointer disabled:opacity-50 px-4 py-2 rounded-lg bg-[#0F9D91] hover:bg-[#0B7A70] text-white text-xs font-semibold"
                      >
                        {syncLoading
                          ? ar
                            ? "جارٍ المزامنة..."
                            : "Syncing..."
                          : ar
                            ? "مزامنة الآن"
                            : "Sync Sheet"}
                      </button>
                    </div>
                    {apiError && (
                      <p className="text-xs text-[#C2273B]">{apiError}</p>
                    )}
                  </form>
                )}

                {/* Partner POS & ZATCA Accounting Connectors */}
                {CONNECTORS_DATA.map((group) => (
                  <div key={group.group_en}>
                    <h4 className="text-xs font-bold text-slate-600 mb-2">
                      {ar ? group.group_ar : group.group_en}
                    </h4>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {group.items.map((item) => {
                        const spec =
                          PROVIDER_SPECS[item.name as SupportedProvider];
                        return (
                          <div
                            key={item.name}
                            className="p-3.5 rounded-xl border border-[#D9DCEB] bg-[#F6F7FB] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-[#172554]">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-slate-600 truncate">
                                {ar ? item.note_ar : item.note_en}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const prov = item.name as SupportedProvider;
                                  setApiProvider(prov);
                                  setApiEndpoint(
                                    spec?.defaultEndpointPlaceholder || ""
                                  );
                                  setApiAuthHeader(
                                    spec?.defaultAuthHeader || "Authorization"
                                  );
                                  setApiKey("");
                                  setApiError("");
                                  setReqSystem(null);
                                  setShowSheetsForm(false);
                                }}
                                className="cursor-pointer px-2.5 py-1 rounded-lg bg-white border border-[#D9DCEB] hover:border-[#5B3CC5] text-[11px] font-semibold text-[#172554] inline-flex items-center gap-1"
                              >
                                <KeyRound className="w-3 h-3 text-[#0F9D91]" />
                                <span>{ar ? "ربط API" : "Connect API"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReqSystem(item);
                                  setApiProvider(null);
                                  setShowSheetsForm(false);
                                }}
                                className="cursor-pointer text-[11px] font-semibold text-[#5B3CC5] hover:underline"
                              >
                                {ar ? "اطلب" : "Request"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Partner / API Credential Form */}
                {apiProvider && (
                  <form
                    onSubmit={handleProviderApiSync}
                    className="bg-[#172554] text-white p-5 rounded-xl space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-white">
                          {ar
                            ? `مزامنة ${apiProvider} عبر API`
                            : `Connect ${apiProvider} via API`}
                        </p>
                        <p className="text-[11px] text-[#CAD3EA] mt-0.5">
                          {ar
                            ? PROVIDER_SPECS[apiProvider]?.requirement_ar
                            : PROVIDER_SPECS[apiProvider]?.requirement_en}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setApiProvider(null)}
                        className="cursor-pointer text-[#CAD3EA] hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                      <input
                        type="url"
                        required
                        value={apiEndpoint}
                        onChange={(e) => setApiEndpoint(e.target.value)}
                        placeholder="https://api.example.com/v1/orders"
                        className="px-3 py-2 rounded-lg text-[#172554] bg-white"
                      />
                      <input
                        type="password"
                        required
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={
                          ar
                            ? "مفتاح API أو Bearer Token"
                            : "Partner API Key / Bearer Token"
                        }
                        className="px-3 py-2 rounded-lg text-[#172554] bg-white"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[11px] text-[#CAD3EA]">
                        <span>{ar ? "ترويسة المصادقة:" : "Auth header:"}</span>
                        <input
                          type="text"
                          value={apiAuthHeader}
                          onChange={(e) => setApiAuthHeader(e.target.value)}
                          className="w-32 px-2 py-1 rounded bg-white/10 border border-white/20 text-white text-[11px] font-num"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={syncLoading}
                        className="cursor-pointer disabled:opacity-50 px-4 py-2 rounded-lg bg-[#0F9D91] hover:bg-[#0B7A70] text-white text-xs font-semibold"
                      >
                        {syncLoading
                          ? ar
                            ? "جارٍ الاتصال..."
                            : "Fetching..."
                          : ar
                            ? "مزامنة وتغذية المستشار"
                            : "Sync & Feed AI Advisor"}
                      </button>
                    </div>

                    {apiError && (
                      <p className="text-xs text-[#F2A93B]">{apiError}</p>
                    )}
                  </form>
                )}

                {/* Honest Integration Request Form */}
                {reqSystem && (
                  <form
                    onSubmit={handleRequestSubmit}
                    className="bg-[#172554] text-white p-4 rounded-xl flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="email"
                      required
                      value={reqEmail}
                      onChange={(e) => setReqEmail(e.target.value)}
                      placeholder={`owner@cafe.sa (${reqSystem.name})`}
                      className="flex-1 px-3 py-2 rounded-lg text-xs text-[#172554] bg-white"
                    />
                    <button
                      type="submit"
                      disabled={reqLoading}
                      className="cursor-pointer disabled:opacity-50 px-4 py-2 rounded-lg bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white text-xs font-semibold"
                    >
                      {reqLoading
                        ? ar
                          ? "جارٍ الإرسال..."
                          : "Saving..."
                        : ar
                          ? "إرسال الطلب"
                          : "Notify me"}
                    </button>
                  </form>
                )}
              </>
            )}

            {connectorTab === "ingest" && (
              <form onSubmit={handleJsonIngest} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-[#172554]">
                      {ar ? "مصدر البيانات:" : "Provider format:"}
                    </span>
                    <select
                      value={ingestProvider}
                      onChange={(e) =>
                        setIngestProvider(e.target.value as SupportedProvider)
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#D9DCEB] bg-white text-[#172554]"
                    >
                      {[
                        "Foodics",
                        "Marn",
                        "Qoyod",
                        "Wafeq",
                        "Daftra",
                        "QuickBooks / Zoho / Odoo",
                        "Custom JSON",
                      ].map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRawJson(SAMPLE_FOODICS_JSON)}
                    className="cursor-pointer px-3 py-1.5 rounded-lg border border-[#D9DCEB] hover:border-[#5B3CC5] text-xs font-semibold text-[#5B3CC5]"
                  >
                    {ar
                      ? "تحميل نموذج Foodics JSON"
                      : "Load Sample Foodics JSON"}
                  </button>
                </div>

                <textarea
                  rows={8}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  placeholder={
                    ar
                      ? "الصق مخرجات JSON من Foodics أو Wafeq أو Qoyod هنا..."
                      : "Paste Foodics, Wafeq, Qoyod, or custom POS JSON payload here..."
                  }
                  className="w-full p-3.5 rounded-xl border border-[#D9DCEB] bg-[#F6F7FB] font-num text-xs text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#5B3CC5]/25"
                />

                {ingestError && (
                  <p className="text-xs text-[#C2273B]">{ingestError}</p>
                )}

                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] text-slate-600">
                    {ar
                      ? "يتم تطبيع الصفوف عبر /api/advisor/ingest وحساب الأرباح وتغذية المستشار فوراً."
                      : "Normalizes via POST /api/advisor/ingest, computes metrics, and grounds the AI Advisor."}
                  </p>
                  <button
                    type="submit"
                    disabled={syncLoading || !rawJson.trim()}
                    className="cursor-pointer disabled:opacity-50 px-5 py-2.5 rounded-xl bg-[#0F9D91] hover:bg-[#0B7A70] text-white text-xs font-semibold shrink-0"
                  >
                    {syncLoading
                      ? ar
                        ? "جارٍ المعالجة..."
                        : "Ingesting..."
                      : ar
                        ? "تغذية المستشار الذكي"
                        : "Feed AI Advisor"}
                  </button>
                </div>
              </form>
            )}

            {connectorTab === "api-docs" && (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl bg-[#F6F7FB] border border-[#D9DCEB] p-4 space-y-1.5">
                  <p className="font-bold text-[#172554]">
                    {ar
                      ? "كيف يتعلّم المستشار الذكي من بياناتك؟"
                      : "How Tijriva feeds data to the AI Advisor"}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    {ar
                      ? "تيجريفا لا تعدّل أوزان النموذج اللغوي عشوائياً، بل تغذّي النموذج المفعّل (Ollama المحلي مفتوح المصدر أو Gemini) بالأرقام المحسوبة برمجياً لضمان دقة 100% بالريال السعودي."
                      : "Rather than fine-tuning weights (which risks hallucinated figures), Tijriva normalizes POS & accounting exports via POST /api/advisor/ingest, computes exact SAR metrics in code, and grounds your configured model (local Ollama or Gemini) strictly on verified figures."}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#172554] font-num">
                      POST /api/advisor/ingest
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(curlSnippet);
                        pushToast(
                          ar ? "تم نسخ الأمر." : "cURL copied.",
                          "teal"
                        );
                      }}
                      className="cursor-pointer inline-flex items-center gap-1 text-[#5B3CC5] font-semibold hover:underline"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{ar ? "نسخ cURL" : "Copy cURL"}</span>
                    </button>
                  </div>

                  <pre className="p-4 rounded-xl bg-[#172554] text-[#CAD3EA] overflow-x-auto text-[11px] font-num leading-relaxed">
                    {curlSnippet}
                  </pre>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-[11px]">
                  <div className="p-3 rounded-xl border border-[#D9DCEB]">
                    <p className="font-bold text-[#172554] font-num">
                      POST /api/integrations/sync
                    </p>
                    <p className="text-slate-600 mt-1">
                      {ar
                        ? "مزامنة Google Sheets أو Foodics/Wafeq/Qoyod/Daftra عبر مفتاح API."
                        : "Syncs live Google Sheets CSV or Foodics/Wafeq/Qoyod/Daftra APIs."}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl border border-[#D9DCEB]">
                    <p className="font-bold text-[#172554] font-num">
                      POST /api/analyze
                    </p>
                    <p className="text-slate-600 mt-1">
                      {ar
                        ? "محادثة المستشار الذكي ببث مباشر مع تتبع الصفوف (Ollama / Gemini)."
                        : "Streams grounded bilingual answers with row citations (Ollama or Gemini)."}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (modal === "auth") {
    return <RealAuthModal />;
  }

  return null;
}

function RealAuthModal() {
  const {
    lang,
    user,
    setModal,
    setUser,
    refreshSavedDatasets,
    signOutUser,
    pushToast,
  } = useTijrivaStore();
  const ar = lang === "ar";
  const configured = isSupabaseClientConfigured();

  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !configured) {
      setAuthError(
        ar
          ? "إعدادات Supabase غير مكتملة في ملف .env. يمكنك استخدام النموذج التجريبي أو إكمال مفاتيح المشروع."
          : "Supabase keys in .env are still placeholders. Configure them to activate client accounts."
      );
      return;
    }

    setBusy(true);
    setAuthError("");
    try {
      if (authTab === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo:
              typeof window !== "undefined"
                ? `${window.location.origin}/auth/confirm`
                : undefined,
          },
        });
        if (error) throw error;
        if (data.session?.user && data.session.access_token) {
          const loggedIn = {
            id: data.session.user.id,
            email: data.session.user.email || email.trim(),
            accessToken: data.session.access_token,
          };
          setUser(loggedIn);
          await refreshSavedDatasets(loggedIn);
          setModal(null);
          pushToast(ar ? "تم إنشاء الحساب وتسجيل الدخول." : "Account created & signed in.", "teal");
        } else {
          pushToast(
            ar
              ? "تم إنشاء الحساب — تحقق من بريدك الإلكتروني للتأكيد."
              : "Account created — verify your email to finish sign in.",
            "teal"
          );
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (data.session?.user && data.session.access_token) {
          const loggedIn = {
            id: data.session.user.id,
            email: data.session.user.email || email.trim(),
            accessToken: data.session.access_token,
          };
          setUser(loggedIn);
          await refreshSavedDatasets(loggedIn);
          setModal(null);
          pushToast(ar ? "تم تسجيل الدخول بنجاح." : "Signed in cleanly.", "teal");
        }
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#172554]/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ar ? "تسجيل الدخول" : "Sign in to Tijriva"}
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-sm w-full max-h-[92dvh] overflow-y-auto border border-[#D9DCEB]">
        <div className="sticky top-0 z-10 px-5 py-4 bg-[#172554] text-white flex items-center justify-between">
          <h3 className="font-bold text-sm">
            {ar ? "حساب مساحة العمل الخاصة" : "Private Workspace Account"}
          </h3>
          <button
            type="button"
            onClick={() => setModal(null)}
            aria-label={ar ? "إغلاق" : "Close modal"}
            className="cursor-pointer min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#CAD3EA] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {user ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F6F7FB] border border-[#D9DCEB] p-3.5 text-xs space-y-1">
                <p className="text-slate-500">
                  {ar ? "مسجّل الدخول بـ" : "Signed in as"}
                </p>
                <p className="font-bold text-[#172554] break-all">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  setModal(null);
                  pushToast(ar ? "تم تسجيل الخروج." : "Signed out cleanly.", "teal");
                }}
                className="cursor-pointer w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#172554] hover:bg-[#C2273B] text-white text-xs font-semibold transition-colors"
              >
                {ar ? "تسجيل الخروج" : "Sign out"}
              </button>
            </div>
          ) : (
            <>
              {!configured && (
                <div className="rounded-xl border border-[#F2A93B]/60 bg-[#F2A93B]/10 p-3 text-[11px] text-[#172554] leading-relaxed">
                  {ar
                    ? "إعدادات Supabase في .env.local غير مكتملة. أضف رابط المشروع والمفتاح لتفعيل حفظ البيانات الحقيقي. يظل النموذج التجريبي متاحاً للجميع بدون تسجيل."
                    : "Supabase credentials in .env.local are incomplete. Add your project URL & publishable key to enable saved multi-client accounts. The public Sample Demo remains open without sign-in."}
                </div>
              )}

              <div className="grid grid-cols-2 rounded-xl border border-[#D9DCEB] bg-[#F6F7FB] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("signin");
                    setAuthError("");
                  }}
                  className={`cursor-pointer min-h-[38px] rounded-lg transition-colors ${
                    authTab === "signin"
                      ? "bg-[#172554] text-white"
                      : "text-slate-600"
                  }`}
                >
                  {ar ? "دخول" : "Sign in"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("signup");
                    setAuthError("");
                  }}
                  className={`cursor-pointer min-h-[38px] rounded-lg transition-colors ${
                    authTab === "signup"
                      ? "bg-[#172554] text-white"
                      : "text-slate-600"
                  }`}
                >
                  {ar ? "حساب جديد" : "Create account"}
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#172554]">
                    {ar ? "البريد الإلكتروني" : "Email address"}
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@cafe.sa"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#D9DCEB] bg-white text-[#172554]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[#172554]">
                    {ar ? "كلمة المرور" : "Password"}
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#D9DCEB] bg-white text-[#172554]"
                  />
                </label>

                {authError && (
                  <p className="text-[11px] text-[#C2273B] leading-snug">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer disabled:opacity-50 w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {busy
                      ? ar
                        ? "جارٍ المعالجة..."
                        : "Please wait..."
                      : authTab === "signup"
                        ? ar
                          ? "إنشاء حساب خاص"
                          : "Create private account"
                        : ar
                          ? "تسجيل الدخول"
                          : "Sign in with email"}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function FloatingChrome() {
  const { lang, user, toasts, setModal, setAdvisorDrawerOpen } =
    useTijrivaStore();
  const ar = lang === "ar";
  const canHover = useCanHover();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop((window.scrollY || 0) > 360);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      {/* Toasts (safe-area aware) */}
      <div
        style={{ bottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}
        className="fixed start-4 sm:start-5 z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)] sm:max-w-xs pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-2.5 rounded-xl border border-white/15 text-xs font-semibold text-white flex items-center gap-2 ${
              t.tone === "teal"
                ? "bg-[#0F9D91]"
                : t.tone === "coral"
                  ? "bg-[#E5364B]"
                  : "bg-[#172554]"
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t.text}</span>
          </div>
        ))}
      </div>

      {/* Floating Bottom Controls (shown after scrolling past Hero, >=44px touch targets + safe-area inset) */}
      {showTop && (
        <div
          style={{ bottom: "calc(0.9rem + env(safe-area-inset-bottom, 0px))" }}
          className="fixed end-3.5 sm:end-5 z-40 flex items-center gap-2"
        >
          <a
            href="#top"
            aria-label={ar ? "العودة للأعلى" : "Back to top"}
            className={`cursor-pointer w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/95 backdrop-blur-md border border-[#D9DCEB] text-[#172554] shadow-[0_6px_22px_rgba(11,15,26,0.16)] flex items-center justify-center transition-all duration-200 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] ${
              canHover
                ? "hover:border-[#5B3CC5] hover:text-[#5B3CC5] hover:-translate-y-0.5"
                : ""
            }`}
          >
            <ArrowUp className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() => setAdvisorDrawerOpen(true)}
            aria-label={ar ? "المستشار الذكي" : "Open AI Advisor"}
            className={`cursor-pointer h-11 min-w-[44px] min-h-[44px] px-3.5 rounded-full bg-[#5B3CC5] text-white border border-white/15 shadow-[0_6px_22px_rgba(91,60,197,0.28)] flex items-center justify-center gap-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] focus-visible:ring-offset-2 ${
              canHover ? "hover:bg-[#4c2fb0] hover:-translate-y-0.5" : ""
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">
              {ar ? "المستشار" : "Advisor"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setModal("auth")}
            aria-label={ar ? "الحساب" : "Account"}
            className={`cursor-pointer h-11 min-w-[44px] min-h-[44px] px-3 sm:px-3.5 rounded-full bg-[#172554] text-white border border-white/25 shadow-[0_6px_22px_rgba(11,15,26,0.26)] flex items-center justify-center gap-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] focus-visible:ring-offset-2 ${
              canHover ? "hover:bg-[#1E306B] hover:-translate-y-0.5" : ""
            }`}
          >
            <Lock className="w-3.5 h-3.5 text-[#2AB8AC] shrink-0" />
            <span className="hidden sm:inline">
              {user ? user.email.split("@")[0] : ar ? "دخول" : "Sign in"}
            </span>
          </button>
        </div>
      )}
    </>
  );
}
