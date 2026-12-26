"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Check,
  CheckCircle2,
  Cpu,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  AdvisorAgentResult,
  AdvisorChartSpec,
  ChatMessage,
  ComputedMetrics,
} from "@/types/tijriva";
import { buildChartFromPreset } from "@/lib/advisorTools";
import { useTijrivaStore } from "@/store/useTijrivaStore";

const TOOL_LABELS: Record<string, { en: string; ar: string }> = {
  get_dataset_summary: {
    en: "Reading dataset totals",
    ar: "قراءة ملخص البيانات",
  },
  filter_by_date_range: {
    en: "Filtering date window",
    ar: "تصفية الفترة الزمنية",
  },
  compare_periods: {
    en: "Comparing periods",
    ar: "مقارنة الفترات",
  },
  lookup_source_rows: {
    en: "Inspecting source rows",
    ar: "فحص الصفوف المصدرية",
  },
  get_period_metrics: {
    en: "Reading period financials",
    ar: "قراءة البيانات المالية",
  },
  rank_products: {
    en: "Ranking product margins",
    ar: "ترتيب هوامش المنتجات",
  },
  get_cost_anomalies: {
    en: "Scanning cost anomalies",
    ar: "فحص قفزات التكلفة",
  },
  simulate_price_change: {
    en: "Simulating SAR impact",
    ar: "محاكاة الأثر بالريال",
  },
  build_chart_data: {
    en: "Building visualization",
    ar: "توليد الرسم البياني",
  },
};

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-[#172554]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function AdvisorChartCard({
  spec,
  ar,
}: {
  spec: AdvisorChartSpec;
  ar: boolean;
}) {
  const tooltipStyle = {
    backgroundColor: "#172554",
    border: "1px solid rgba(255,255,255,0.14)",
    borderRadius: "10px",
    color: "#fff",
    fontSize: "11px",
    textAlign: ar ? ("right" as const) : ("left" as const),
  };

  return (
    <div className="mt-3 rounded-xl bg-white border border-[#D9DCEB] p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#172554] flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-[#5B3CC5]" />
            <span>{spec.title}</span>
          </p>
          {spec.subtitle && (
            <p className="text-[10px] text-slate-500 font-num mt-0.5">
              {spec.subtitle}
            </p>
          )}
        </div>
        {spec.unit && (
          <span className="px-2 py-0.5 rounded bg-[#F6F7FB] border border-[#D9DCEB] font-num text-[10px] font-semibold text-slate-600">
            {spec.unit}
          </span>
        )}
      </div>

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {spec.type === "bar" ? (
            <BarChart
              data={spec.data}
              margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#EEF0F8"
                vertical={false}
              />
              <XAxis
                dataKey={spec.xKey}
                reversed={ar}
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                orientation={ar ? "right" : "left"}
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} />
              {spec.series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  radius={[5, 5, 0, 0]}
                />
              ))}
            </BarChart>
          ) : spec.type === "area" ? (
            <AreaChart
              data={spec.data}
              margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#EEF0F8"
                vertical={false}
              />
              <XAxis
                dataKey={spec.xKey}
                reversed={ar}
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                orientation={ar ? "right" : "left"}
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "10px" }} />
              {spec.series.map((s) =>
                s.kind === "line" ? (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                ) : (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    fill={s.color}
                    fillOpacity={0.14}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                )
              )}
            </AreaChart>
          ) : spec.type === "line" ? (
            <LineChart
              data={spec.data}
              margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#EEF0F8"
                vertical={false}
              />
              <XAxis
                dataKey={spec.xKey}
                reversed={ar}
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                orientation={ar ? "right" : "left"}
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "10px" }} />
              {spec.series.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          ) : (
            <ComposedChart
              data={spec.data}
              margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#EEF0F8"
                vertical={false}
              />
              <XAxis
                dataKey={spec.xKey}
                reversed={ar}
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                orientation={ar ? "right" : "left"}
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) =>
                  v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                }
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "10px" }} />
              {spec.series.map((s) =>
                s.kind === "line" ? (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                ) : (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    fill={s.color}
                    fillOpacity={0.25}
                    stroke={s.color}
                    strokeWidth={1.2}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                )
              )}
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface AdvisorCoreProps {
  metrics: ComputedMetrics;
  compact?: boolean;
}

function buildInitialGreeting(
  metrics: ComputedMetrics,
  ar: boolean,
  isSample: boolean,
  sourceName: string,
  sheetName: string
): ChatMessage[] {
  if (!isSample) {
    const ins = metrics.insights;
    const profitTextEn =
      ins.netProfit !== null
        ? `Net profit SAR ${ins.netProfit.toLocaleString("en-US")} (${ins.netMarginPct}%)`
        : ins.grossProfit !== null
          ? `Gross profit SAR ${ins.grossProfit.toLocaleString("en-US")} (${ins.grossMarginPct}% gross margin · net profit withheld because operating expenses are missing)`
          : "Gross/Net profit unavailable (cost column blank)";
    const profitTextAr =
      ins.netProfit !== null
        ? `صافي الربح ${ins.netProfit.toLocaleString("en-US")} ريال (${ins.netMarginPct}%)`
        : ins.grossProfit !== null
          ? `مجمل الربح ${ins.grossProfit.toLocaleString("en-US")} ريال (هامش ${ins.grossMarginPct}% · صافي الربح غير متاح لعدم وجود مصاريف تشغيلية)`
          : "الربح غير متاح (التكلفة فارغة)";

    return [
      {
        id: `init-ds-${sourceName}`,
        role: "advisor",
        text: ar
          ? `تم تجهيز «${sourceName}» (${sheetName} · ${metrics.rowCount} صفاً).\n• إجمالي المبيعات: ${ins.totalSales.toLocaleString("en-US")} ريال\n• ${profitTextAr}\nاسألني أي سؤال بالعربية أو الإنجليزية وسأرجع لأرقام الصفوف بدقة.`
          : `Ready on "${sourceName}" (${sheetName} · ${metrics.rowCount} rows).\n• Total sales: SAR ${ins.totalSales.toLocaleString("en-US")}\n• ${profitTextEn}\nAsk any follow-up question in English or Arabic.`,
        trace: `${sourceName} · ${sheetName} · ${metrics.dateRange} · ${metrics.rowCount} ${ar ? "صف" : "rows"}`,
        toolsUsed: ["get_dataset_summary"],
        mode: "fallback",
      },
    ];
  }

  return [
    {
      id: "init-user",
      role: "user",
      text: ar
        ? "لماذا انخفض ربحي هذا الشهر؟"
        : "Why did my profit drop this month?",
    },
    {
      id: "init-advisor",
      role: "advisor",
      text: ar
        ? "تراجع هامشك 3.2 نقطة: ارتفعت تكلفة الحليب +18% وزادت خصومات المساء فوق المعتاد."
        : "Your margin fell 3.2 points to 15.0%: milk cost rose +18% MoM and evening discounts were above normal.",
      trace: ar
        ? `استناداً إلى ${metrics.rowCount} صفاً · ${metrics.dateRange} · بيانات تجريبية`
        : `Based on ${metrics.rowCount} rows · ${metrics.dateRange} · Sample data`,
      toolsUsed: ["get_cost_anomalies", "build_chart_data"],
      suggestions: [
        {
          id: "init-sug-1",
          title: ar ? "رفع سعر اللاتيه بريالين" : "Raise latte price by SAR 2",
          action: ar
            ? "تعويض ارتفاع تكلفة الحليب وتحديد سقف الخصم المسائي بـ 10%."
            : "Offset milk cost spike and cap evening promo discounts at 10%.",
          sarImpact: "+SAR 5,100/mo",
          confidence: metrics.confidence,
          requiresApproval: true,
        },
      ],
      chartSpec: buildChartFromPreset(
        "monthly_revenue_profit",
        metrics,
        ar ? "ar" : "en"
      ),
      mode: "fallback",
    },
  ];
}

export function AiAdvisorPanel({ metrics, compact = false }: AdvisorCoreProps) {
  const {
    lang,
    isSample,
    user,
    activeDatasetId,
    activeSheetName,
    sourceName,
    rows,
    approvedAlerts,
    approveAlert,
    pushToast,
    chatHistory,
    setChatHistory,
  } = useTijrivaStore();
  const ar = lang === "ar";
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [expandedCitationId, setExpandedCitationId] = useState<string | null>(
    null
  );
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatHistory.length === 0) {
      setChatHistory(
        buildInitialGreeting(metrics, ar, isSample, sourceName, activeSheetName)
      );
    }
  }, [
    ar,
    chatHistory.length,
    isSample,
    metrics,
    setChatHistory,
    sourceName,
    activeSheetName,
  ]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatHistory]);

  const askAdvisor = async (preset?: string) => {
    const q = (preset ?? input).trim();
    if (!q || isStreaming) return;
    setInput("");
    setIsStreaming(true);

    const historySnapshot = chatHistory
      .filter((m) => !m.isStreaming && m.text.trim())
      .slice(-8)
      .map((m) => ({
        role: m.role === "advisor" ? ("assistant" as const) : ("user" as const),
        text: m.text,
      }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: q,
    };
    const advisorId = `a-${Date.now() + 1}`;
    const isArQ = /[\u0600-\u06FF]/.test(q) || (!/[A-Za-z]/.test(q) && ar);
    const trace = `${sourceName} · ${activeSheetName} · ${metrics.dateRange} · ${rows.length} ${isArQ ? "صف" : "rows"}`;

    setChatHistory((prev) => [
      ...prev,
      userMsg,
      {
        id: advisorId,
        role: "advisor",
        text: "",
        statusText: isArQ
          ? "جارٍ قراءة البيانات وتشغيل أدوات التحليل..."
          : "Reading active dataset & running analysis tools...",
        trace,
        isStreaming: true,
      },
    ]);

    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), 22000);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (user?.accessToken) {
        headers.Authorization = `Bearer ${user.accessToken}`;
      }

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          question: q,
          history: historySnapshot,
          datasetId: activeDatasetId || undefined,
          rows: !activeDatasetId && !isSample ? rows : undefined,
          lang: isArQ ? "ar" : "en",
          isSample,
          sourceName,
          sheetName: activeSheetName,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error("Failed to analyze");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const processLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        try {
          const evt = JSON.parse(trimmed) as {
            type?: string;
            tool?: string;
            error?: string;
            payload?: AdvisorAgentResult;
          };

          if (evt.type === "status" && evt.tool) {
            const lbl = TOOL_LABELS[evt.tool];
            const statusText = lbl
              ? isArQ
                ? lbl.ar
                : lbl.en
              : evt.tool;
            setChatHistory((prev) =>
              prev.map((m) =>
                m.id === advisorId ? { ...m, statusText } : m
              )
            );
          } else if (evt.type === "error") {
            setChatHistory((prev) =>
              prev.map((m) =>
                m.id === advisorId
                  ? {
                      ...m,
                      text: evt.error || "Request rejected.",
                      statusText: undefined,
                      isStreaming: false,
                    }
                  : m
              )
            );
          } else if (evt.type === "result" && evt.payload) {
            const p = evt.payload;
            const citeTrace = p.citation
              ? `${p.citation.fileName} · ${p.citation.sheetName} · ${p.citation.dateRange} · ${p.citation.contributingRows} ${isArQ ? "صف" : "rows"}`
              : trace;
            setChatHistory((prev) =>
              prev.map((m) =>
                m.id === advisorId
                  ? {
                      ...m,
                      text: p.answer,
                      suggestions: p.suggestions,
                      chartSpec: p.chartSpec,
                      toolsUsed: p.toolsUsed,
                      mode: p.mode,
                      modelName: p.modelName,
                      providerUnavailableReason: p.providerUnavailableReason,
                      citation: p.citation,
                      trace: citeTrace,
                      statusText: undefined,
                      isStreaming: false,
                    }
                  : m
              )
            );
          }
        } catch {
          // Ignore partial line until complete
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const l of lines) processLine(l);
      }
      if (buffer.trim()) processLine(buffer);
    } catch {
      const shownProfit = metrics.netProfit ?? metrics.grossProfit ?? 0;
      const shownPct = metrics.marginPct ?? metrics.grossMarginPct ?? 0;
      const lblEn = metrics.netProfit !== null ? "net profit" : "gross profit";
      const lblAr = metrics.netProfit !== null ? "صافي الربح" : "مجمل الربح";
      setChatHistory((prev) =>
        prev.map((m) =>
          m.id === advisorId
            ? {
                ...m,
                text: isArQ
                  ? `المبيعات ${metrics.totalRevenue.toLocaleString("en-US")} ريال و${lblAr} ${shownProfit.toLocaleString("en-US")} ريال (${shownPct}%).`
                  : `Sales are SAR ${metrics.totalRevenue.toLocaleString("en-US")} with SAR ${shownProfit.toLocaleString("en-US")} ${lblEn} (${shownPct}%).`,
                statusText: undefined,
                isStreaming: false,
                mode: "fallback",
              }
            : m
        )
      );
    } finally {
      clearTimeout(abortTimer);
      setIsStreaming(false);
    }
  };

  const quickPrompts = ar
    ? [
        "اعرض رسم هامش المنتجات واقترح تحسينات",
        "محاكاة زيادة سعر آيس لاتيه ريالين",
        "رسم المبيعات مقابل صافي الربح شهرياً",
      ]
    : [
        "Chart product margins & suggest fixes",
        "Simulate +2 SAR on Iced latte",
        "Monthly revenue vs profit chart",
      ];

  return (
    <div className={`flex flex-col space-y-3 ${compact ? "flex-1 min-h-0 h-full" : ""}`}>
      <div className="flex items-center justify-between flex-wrap gap-2 shrink-0">
        <div className="flex sm:flex-wrap gap-2 overflow-x-auto max-w-full pb-0.5">
          {quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isStreaming}
              onClick={() => askAdvisor(q)}
              className="cursor-pointer shrink-0 disabled:opacity-50 min-h-[38px] px-3 py-1.5 rounded-full bg-white border border-[#D9DCEB] hover:border-[#5B3CC5] hover:text-[#5B3CC5] text-xs font-medium text-[#172554] transition-colors whitespace-nowrap"
            >
              {q}
            </button>
          ))}
        </div>
        <span className="hidden sm:inline-flex text-[11px] font-semibold text-[#0B7A70] bg-[#0F9D91]/10 px-2.5 py-1 rounded-full items-center gap-1.5">
          <Cpu className="w-3 h-3" />
          <span>
            {ar
              ? "وكيل تحليل + رسوم بيانية موثقة"
              : "Tool-grounded Agent + Charts"}
          </span>
        </span>
      </div>

      <div
        ref={scrollRef}
        className={`bg-white rounded-xl border border-[#D9DCEB] p-3.5 sm:p-4 overflow-y-auto space-y-4 ${
          compact ? "flex-1 min-h-0" : "h-[420px] sm:h-[460px]"
        }`}
      >
        {chatHistory.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm ${
                msg.role === "user"
                  ? "bg-[#172554] text-white"
                  : "bg-[#F6F7FB] border border-[#D9DCEB] text-[#172554]"
              }`}
            >
              {msg.statusText && (
                <p className="text-xs font-medium text-[#5B3CC5] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#5B3CC5] animate-pulse" />
                  <span>{msg.statusText}</span>
                </p>
              )}

              {msg.text && (
                <p className="leading-relaxed whitespace-pre-wrap">
                  {msg.role === "advisor"
                    ? renderFormattedText(msg.text)
                    : msg.text}
                </p>
              )}

              {/* Dynamic Recharts Visualization */}
              {msg.chartSpec && msg.chartSpec.data.length > 0 && (
                <AdvisorChartCard spec={msg.chartSpec} ar={ar} />
              )}

              {/* Owner-Approval Suggestion Cards */}
              {msg.suggestions && msg.suggestions.length > 0 && (
                <div className="mt-3 space-y-2">
                  {msg.suggestions.map((sug) => {
                    const approved = Boolean(approvedAlerts[sug.id]);
                    return (
                      <div
                        key={sug.id}
                        className="rounded-xl bg-white border border-[#D9DCEB] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center flex-wrap gap-2">
                            <span className="font-bold text-xs text-[#172554]">
                              {sug.title}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#0F9D91]/12 text-[#0B7A70] font-num text-[10px] font-bold">
                              {sug.sarImpact}
                            </span>
                          </div>
                          {sug.action && (
                            <p className="text-[11px] text-slate-600 leading-snug">
                              {sug.action}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            approveAlert(sug.id);
                            pushToast(
                              ar
                                ? `تم اعتماد التوصية: ${sug.title}`
                                : `Approved recommendation: ${sug.title}`,
                              "teal"
                            );
                          }}
                          className={`cursor-pointer shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                            approved
                              ? "bg-[#0F9D91] text-white"
                              : "bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white"
                          }`}
                        >
                          {approved ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{ar ? "معتمد" : "Approved"}</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{ar ? "اعتماد" : "Approve"}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {msg.trace && !msg.isStreaming && (
                <div className="mt-2.5 pt-2 border-t border-[#D9DCEB] space-y-2">
                  <div className="text-[10px] font-num text-slate-600 flex items-center justify-between flex-wrap gap-2">
                    <span>{msg.trace}</span>
                    <div className="flex items-center flex-wrap gap-2">
                      {msg.citation && msg.citation.matchedRows.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCitationId((cur) =>
                              cur === msg.id ? null : msg.id
                            )
                          }
                          className="cursor-pointer px-2 py-0.5 rounded bg-white border border-[#D9DCEB] hover:border-[#5B3CC5] text-[#172554] font-sans font-semibold text-[10px]"
                        >
                          {expandedCitationId === msg.id
                            ? ar
                              ? "إخفاء الصفوف"
                              : "Hide source rows"
                            : ar
                              ? `فحص الصفوف (${msg.citation.matchedRows.length})`
                              : `Inspect source rows (${msg.citation.matchedRows.length})`}
                        </button>
                      )}
                      {msg.mode === "ollama" && (
                        <span className="px-1.5 py-0.5 rounded bg-[#0F9D91]/12 text-[#0B7A70] font-semibold">
                          Ollama · {msg.modelName}
                        </span>
                      )}
                      {msg.mode === "gemini" && (
                        <span className="px-1.5 py-0.5 rounded bg-[#5B3CC5]/10 text-[#5B3CC5] font-semibold">
                          Gemini{msg.modelName ? ` · ${msg.modelName}` : ""}
                        </span>
                      )}
                      {msg.mode === "fallback" && (
                        <span className="px-1.5 py-0.5 rounded bg-white border border-[#D9DCEB] text-slate-600 font-semibold">
                          {ar ? "تحليل برمجي موثق" : "Verified code engine"}
                        </span>
                      )}
                    </div>
                  </div>

                  {msg.providerUnavailableReason && (
                    <p className="text-[10px] text-slate-500 leading-snug">
                      {msg.providerUnavailableReason}
                    </p>
                  )}

                  {expandedCitationId === msg.id &&
                    msg.citation &&
                    msg.citation.matchedRows.length > 0 && (
                      <div className="rounded-lg bg-white border border-[#D9DCEB] overflow-x-auto max-h-48">
                        <table className="w-full text-[10px] text-start border-collapse">
                          <thead className="bg-[#F6F7FB] border-b border-[#D9DCEB] text-[#172554]">
                            <tr>
                              <th className="px-2 py-1 text-start font-num">Row</th>
                              <th className="px-2 py-1 text-start">Date</th>
                              <th className="px-2 py-1 text-start">Product</th>
                              <th className="px-2 py-1 text-end">Sales</th>
                              <th className="px-2 py-1 text-end">Cost</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF0F8]">
                            {msg.citation.matchedRows.map((sr, idx) => (
                              <tr key={`${sr.sheetName}-${sr.sourceRowNumber}-${idx}`}>
                                <td className="px-2 py-1 font-num text-slate-500">
                                  #{sr.sourceRowNumber}
                                </td>
                                <td className="px-2 py-1 font-num text-[#172554]">
                                  {sr.date}
                                </td>
                                <td className="px-2 py-1 text-[#172554] max-w-[140px] truncate">
                                  {sr.product}
                                </td>
                                <td className="px-2 py-1 text-end font-num text-[#172554]">
                                  {sr.revenue.toLocaleString("en-US")}
                                </td>
                                <td className="px-2 py-1 text-end font-num text-slate-600">
                                  {sr.costKnown && sr.cost !== null
                                    ? sr.cost.toLocaleString("en-US")
                                    : ar
                                      ? "غير معروف"
                                      : "unknown"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          askAdvisor();
        }}
        className="flex gap-2 shrink-0 pb-[env(safe-area-inset-bottom,0px)]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isStreaming}
          placeholder={
            ar
              ? "اسأل عن بياناتك، اطلب رسماً بيانياً أو محاكاة تسعير..."
              : "Ask about your data, request a chart, or simulate pricing..."
          }
          className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DCEB] bg-white text-sm text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#5B3CC5]/25"
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          className="cursor-pointer disabled:opacity-50 min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
        >
          <Send className="w-3.5 h-3.5 rtl:-scale-x-100" />
          <span>{ar ? "إرسال" : "Ask"}</span>
        </button>
      </form>
    </div>
  );
}

interface AiAdvisorDrawerProps {
  metrics: ComputedMetrics;
}

export function AiAdvisorDrawer({ metrics }: AiAdvisorDrawerProps) {
  const { lang, advisorDrawerOpen, setAdvisorDrawerOpen } = useTijrivaStore();
  const ar = lang === "ar";

  return (
    <AnimatePresence>
      {advisorDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={ar ? "المستشار الذكي" : "AI Business Advisor"}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAdvisorDrawerOpen(false)}
            className="fixed inset-0 bg-[#172554]/55"
          />

          <motion.aside
            initial={{ x: ar ? "-100%" : "100%" }}
            animate={{ x: 0 }}
            exit={{ x: ar ? "-100%" : "100%" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-xl bg-[#F6F7FB] h-[100dvh] max-h-[100dvh] border-s border-[#D9DCEB] flex flex-col"
          >
            <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 bg-[#172554] text-white flex items-center justify-between border-b border-white/15">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-[#2AB8AC] shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-bold text-sm truncate">
                    {ar ? "وكيل المستشار الذكي للأعمال" : "Tijriva AI Advisor Agent"}
                  </h3>
                  <p className="text-[11px] text-[#CAD3EA] truncate">
                    {ar
                      ? "يقرأ البيانات، يقترح التحسينات، ويرسم الرسوم البيانية الموثقة"
                      : "Reads data · Suggests improvements · Renders verified charts"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdvisorDrawerOpen(false)}
                aria-label={ar ? "إغلاق" : "Close drawer"}
                className="cursor-pointer min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-[#CAD3EA] hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-5 flex-1 min-h-0 flex flex-col overflow-hidden">
              <AiAdvisorPanel metrics={metrics} compact />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
