import { computeWorkbookInsights } from "./calculations";
import {
  getProviderEnvironmentStatus,
  runGeminiAgent,
  runOllamaAgent,
  type PromptConversationHints,
} from "./providers";
import {
  executeReadOnlyTool,
  mergeCitations,
  type ToolExecutionContext,
} from "./tools";
import type {
  AgentAnalysisResponse,
  AgentLang,
  ConversationTurn,
  NormalizedWorkbookRow,
  ProductFinancialSummary,
  WorkbookInsights,
} from "./types";

const MONTH_PATTERNS: { monthNum: string; en: string; ar: string; tokens: string[] }[] = [
  { monthNum: "01", en: "January", ar: "يناير", tokens: ["january", "jan", "يناير"] },
  { monthNum: "02", en: "February", ar: "فبراير", tokens: ["february", "feb", "فبراير"] },
  { monthNum: "03", en: "March", ar: "مارس", tokens: ["march", "mar", "مارس"] },
  { monthNum: "04", en: "April", ar: "أبريل", tokens: ["april", "apr", "أبريل", "ابريل"] },
  { monthNum: "05", en: "May", ar: "مايو", tokens: ["may", "مايو"] },
  { monthNum: "06", en: "June", ar: "يونيو", tokens: ["june", "jun", "يونيو"] },
  { monthNum: "07", en: "July", ar: "يوليو", tokens: ["july", "jul", "يوليو"] },
  { monthNum: "08", en: "August", ar: "أغسطس", tokens: ["august", "aug", "أغسطس", "اغسطس"] },
  { monthNum: "09", en: "September", ar: "سبتمبر", tokens: ["september", "sep", "sept", "سبتمبر"] },
  { monthNum: "10", en: "October", ar: "أكتوبر", tokens: ["october", "oct", "أكتوبر", "اكتوبر"] },
  { monthNum: "11", en: "November", ar: "نوفمبر", tokens: ["november", "nov", "نوفمبر"] },
  { monthNum: "12", en: "December", ar: "ديسمبر", tokens: ["december", "dec", "ديسمبر"] },
];

export function detectQuestionLang(question: string, uiLang: AgentLang): AgentLang {
  const q = question.toLowerCase();
  if (
    q.includes("in arabic") ||
    q.includes("answer in arabic") ||
    q.includes("بالعربي") ||
    q.includes("بالعربية")
  ) {
    return "ar";
  }
  if (
    q.includes("in english") ||
    q.includes("answer in english") ||
    q.includes("بالإنجليزية") ||
    q.includes("بالانجليزي")
  ) {
    return "en";
  }
  if (/[\u0600-\u06FF]/.test(question)) return "ar";
  if (/[A-Za-z]/.test(question)) return "en";
  return uiLang;
}

type MetricFocus = "gross_profit" | "gross_margin" | "revenue" | "net_profit";

function detectMetricFromText(text: string): MetricFocus | null {
  const lq = text.toLowerCase();
  if (lq.includes("net profit") || lq.includes("صافي الربح")) return "net_profit";
  if (
    lq.includes("gross profit") ||
    lq.includes("most profit") ||
    lq.includes("earned the most") ||
    lq.includes("مجمل الربح") ||
    lq.includes("أعلى ربح")
  ) {
    return "gross_profit";
  }
  if (
    lq.includes("margin") ||
    lq.includes("هامش")
  ) {
    return "gross_margin";
  }
  if (
    lq.includes("revenue") ||
    lq.includes("sales") ||
    lq.includes("top product") ||
    lq.includes("best selling") ||
    lq.includes("مبيعات") ||
    lq.includes("إيراد")
  ) {
    return "revenue";
  }
  return null;
}

function findMonthMatch(text: string) {
  const lq = text.toLowerCase();
  for (const m of MONTH_PATTERNS) {
    for (const tok of m.tokens) {
      if (tok.length <= 3 && /^[a-z]+$/.test(tok)) {
        const re = new RegExp(`\\b${tok}\\b`, "i");
        if (re.test(lq)) return m;
      } else if (lq.includes(tok)) {
        return m;
      }
    }
  }
  return null;
}

function extractExplicitYear(text: string): string | undefined {
  const match = text.match(/\b(20\d{2})\b/);
  return match ? match[1] : undefined;
}

function extractExplicitProduct(
  text: string,
  insights: WorkbookInsights
): string | undefined {
  const lq = text.toLowerCase();
  // Do not lock onto a specific item when asking for an overall ranking
  if (
    lq.includes("which product") ||
    lq.includes("top product") ||
    lq.includes("best selling") ||
    lq.includes("most gross profit") ||
    lq.includes("أعلى منتج") ||
    lq.includes("أفضل منتج") ||
    lq.includes("أكثر منتج")
  ) {
    return undefined;
  }

  const sortedProducts = [...insights.products].sort(
    (a, b) => b.product.length - a.product.length
  );
  for (const p of sortedProducts) {
    const candidate = p.product.trim();
    if (candidate.length >= 2 && lq.includes(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return undefined;
}

export function extractConversationContext(
  question: string,
  history: ConversationTurn[],
  insights: WorkbookInsights
): {
  establishedYear?: string;
  activeMetric: MetricFocus;
  activeProduct?: string;
  activeMonth?: (typeof MONTH_PATTERNS)[number];
} {
  let establishedYear = extractExplicitYear(question);
  if (!establishedYear) {
    for (let i = history.length - 1; i >= 0; i--) {
      const y = extractExplicitYear(history[i].text);
      if (y) {
        establishedYear = y;
        break;
      }
    }
  }
  if (!establishedYear && insights.availableYears.length === 1) {
    establishedYear = insights.availableYears[0];
  }

  let activeMetric = detectMetricFromText(question);
  if (!activeMetric) {
    for (let i = history.length - 1; i >= 0; i--) {
      const m = detectMetricFromText(history[i].text);
      if (m) {
        activeMetric = m;
        break;
      }
    }
  }

  let activeProduct = extractExplicitProduct(question, insights);
  if (!activeProduct) {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === "user") {
        const p = extractExplicitProduct(history[i].text, insights);
        if (p) {
          activeProduct = p;
          break;
        }
      }
    }
  }

  let activeMonth = findMonthMatch(question) || undefined;
  if (!activeMonth) {
    for (let i = history.length - 1; i >= 0; i--) {
      const mm = findMonthMatch(history[i].text);
      if (mm) {
        activeMonth = mm;
        break;
      }
    }
  }

  return {
    establishedYear,
    activeMetric: activeMetric || "gross_profit",
    activeProduct,
    activeMonth,
  };
}

function formatSar(val: number): string {
  return `SAR ${val.toLocaleString("en-US")}`;
}

function runToolBackedFallback(
  question: string,
  history: ConversationTurn[],
  answerLang: AgentLang,
  ctx: ToolExecutionContext,
  unavailableReason: string,
  onToolStatus?: (tool: string) => void
): Omit<AgentAnalysisResponse, "providerUnavailableReason"> & {
  providerUnavailableReason: string;
} {
  const ar = answerLang === "ar";
  const lq = question.toLowerCase();
  const { establishedYear, activeMetric, activeProduct } = extractConversationContext(
    question,
    history,
    ctx.insights
  );
  const monthMatch = findMonthMatch(question);

  const toolsUsed: string[] = [];
  const collectedRows: NormalizedWorkbookRow[] = [];
  let chartSpec: AgentAnalysisResponse["chartSpec"] | undefined;
  const suggestions: AgentAnalysisResponse["suggestions"] = [];

  const trackTool = (name: string, args: Record<string, unknown>) => {
    toolsUsed.push(name);
    onToolStatus?.(name);
    const res = executeReadOnlyTool(name, args, ctx);
    collectedRows.push(...res.matchedRows);
    if (res.chartSpec) chartSpec = res.chartSpec;
    return res;
  };

  let answer = "";

  const asksWhySalesFell =
    lq.includes("why did sales fall") ||
    lq.includes("why did revenue drop") ||
    lq.includes("why did profit drop") ||
    lq.includes("لماذا انخفضت المبيعات") ||
    lq.includes("لماذا تراجعت المبيعات") ||
    lq.includes("سبب انخفاض");

  const asksNetProfit =
    lq.includes("net profit") || lq.includes("صافي الربح");

  const asksSourceRows =
    lq.includes("blank cost") ||
    lq.includes("unknown cost") ||
    lq.includes("zero cost") ||
    lq.includes("source row") ||
    lq.includes("cost missing") ||
    lq.includes("تكلفة صفر") ||
    lq.includes("بدون تكلفة") ||
    lq.includes("صفوف");

  const isFollowUpShort =
    lq.includes("what about") ||
    lq.includes("how about") ||
    lq.includes("وماذا عن") ||
    lq.includes("ماذا عن");

  // 1. Honest handling when Net Profit is asked without Operating Expenses
  if (asksNetProfit && ctx.insights.netProfit === null) {
    trackTool("get_dataset_summary", {});
    const gp = ctx.insights.grossProfit;
    const gm = ctx.insights.grossMarginPct;
    answer = ar
      ? `لا يمكن حساب صافي الربح لملف «${ctx.fileName}» (${ctx.sheetName}) لأن الورقة لا تحتوي على عمود للمصاريف التشغيلية (مثل الإيجار والرواتب والخدمات).\n\nما يمكن حسابه بدقة من ${ctx.insights.rowCount} صفاً (${ctx.insights.dateRange}):\n• إجمالي المبيعات: ${ctx.insights.totalSales.toLocaleString("en-US")} ريال\n• مجمل الربح (على الصفوف ذات التكلفة المعروفة): ${gp !== null ? `${gp.toLocaleString("en-US")} ريال (${gm}%)` : "غير متاح لعدم وجود تكلفة مباشرة"}`
      : `Net profit cannot be calculated for "${ctx.fileName}" (${ctx.sheetName}) because the workbook does not include operating expenses (such as payroll, rent, or utilities).\n\nWhat the ${ctx.insights.rowCount} rows (${ctx.insights.dateRange}) do support:\n• Total sales: ${formatSar(ctx.insights.totalSales)}\n• Gross profit (sales minus direct costs on known-cost rows): ${gp !== null ? `${formatSar(gp)} (${gm}%)` : "unavailable (direct cost missing)"}`;

    return {
      answer,
      lang: answerLang,
      provider: "fallback",
      providerUnavailableReason: unavailableReason,
      toolsUsed: Array.from(new Set(toolsUsed)),
      citation: mergeCitations(ctx.fileName, ctx.sheetName, ctx.insights, collectedRows),
      chartSpec,
      suggestions,
    };
  }

  // 2. Source-row inspection (blank costs / genuine zero costs)
  if (asksSourceRows) {
    const costStatus =
      lq.includes("zero") || lq.includes("صفر")
        ? "zero"
        : lq.includes("blank") || lq.includes("unknown") || lq.includes("missing") || lq.includes("بدون")
          ? "unknown"
          : "all";
    const lookupRes = trackTool("lookup_source_rows", { costStatus, limit: 20 });
    const rowsList = (lookupRes.output.rows as Array<Record<string, unknown>>) || [];
    const rowNums = rowsList.map((r) => `row ${r.rowNumber}`).join(", ");
    answer = ar
      ? `تم فحص ${rowsList.length} صفاً مطابقاً في «${ctx.fileName}» (${ctx.sheetName}): ${rowsList.map((r) => `الصف ${r.rowNumber} (${r.product} · ${Number(r.salesSAR).toLocaleString("en-US")} ريال)`).join("، ") || "لا توجد صفوف مطابقة"}.`
      : `Inspected ${rowsList.length} matching source rows in "${ctx.fileName}" (${ctx.sheetName}): ${rowNums || "no matching rows found"}. Open the source-rows panel below to inspect every cell.`;

    return {
      answer,
      lang: answerLang,
      provider: "fallback",
      providerUnavailableReason: unavailableReason,
      toolsUsed: Array.from(new Set(toolsUsed)),
      citation: mergeCitations(ctx.fileName, ctx.sheetName, ctx.insights, collectedRows),
      chartSpec,
      suggestions,
    };
  }

  // 3. Causal question: separate measurable drivers vs unestablished external factors
  if (asksWhySalesFell) {
    trackTool("get_dataset_summary", {});
    const months = ctx.insights.months;
    if (months.length >= 2) {
      let dropPrev = months[months.length - 2];
      let dropCurr = months[months.length - 1];
      let worstDrop = Infinity;
      for (let i = 1; i < months.length; i++) {
        const d = months[i].revenue - months[i - 1].revenue;
        if (d < worstDrop) {
          worstDrop = d;
          dropPrev = months[i - 1];
          dropCurr = months[i];
        }
      }
      const cmp = trackTool("compare_periods", {
        periodA: dropPrev.month,
        periodB: dropCurr.month,
      });
      const contributors =
        (cmp.output.topProductContributors as Array<{
          product: string;
          deltaSAR: number;
          periodASalesSAR: number;
          periodBSalesSAR: number;
        }>) || [];
      const declining = contributors.filter((c) => c.deltaSAR < 0).slice(0, 3);
      const salesDeltaSar = Number(cmp.output.salesDeltaSAR ?? 0);

      if (ar) {
        const driversTxt = declining.length
          ? declining
              .map(
                (c) =>
                  `«${c.product}» (${c.deltaSAR.toLocaleString("en-US")} ريال، من ${c.periodASalesSAR.toLocaleString("en-US")} إلى ${c.periodBSalesSAR.toLocaleString("en-US")} ريال)`
              )
              .join("، ")
          : "لم تنخفض منتجات بعينها بل تراجعت المبيعات إجمالاً";
        answer = `ما يثبته ملف «${ctx.fileName}» (${ctx.sheetName}):\n• انخفضت المبيعات بين ${dropPrev.month} و${dropCurr.month} بمقدار ${Math.abs(salesDeltaSar).toLocaleString("en-US")} ريال.\n• المساهمون القابلون للقياس: ${driversTxt}.\n\nعوامل لا يستطيع ملف المبيعات إثباتها وحده:\n• حركة العملاء، الطقس، تغيير ساعات العمل، حملات المنافسين، أو نفاد المخزون (تتطلب سجلات تشغيل/تسويق إضافية).`;
      } else {
        const driversTxt = declining.length
          ? declining
              .map(
                (c) =>
                  `"${c.product}" (${c.deltaSAR < 0 ? "-" : "+"}SAR ${Math.abs(c.deltaSAR).toLocaleString("en-US")}, from ${formatSar(c.periodASalesSAR)} to ${formatSar(c.periodBSalesSAR)})`
              )
              .join("; ")
          : "no individual declining products matched";
        answer = `What "${ctx.fileName}" (${ctx.sheetName}) measurably shows between ${dropPrev.month} and ${dropCurr.month}:\n• Measurable change: sales shifted by ${salesDeltaSar < 0 ? "-" : "+"}SAR ${Math.abs(salesDeltaSar).toLocaleString("en-US")} (${cmp.output.salesDeltaPct ?? 0}%).\n• Largest product contributors recorded in rows: ${driversTxt}.\n\nCauses the workbook alone cannot establish:\n• Walk-in foot traffic, weather, staffing shifts, unlogged promo campaigns, or competitor discounts are not recorded in this sales sheet.`;
      }
    } else {
      answer = ar
        ? `لا يحتوي الملف إلا على شهر واحد (${months[0]?.month ?? "—"})، لذا لا يمكن تحديد سبب هبوط شهري.`
        : `This workbook only contains one month (${months[0]?.month ?? "—"}), so month-over-month sales changes cannot be measured yet.`;
    }

    trackTool("build_chart_data", { preset: "monthly_sales_gross_profit" });
    return {
      answer,
      lang: answerLang,
      provider: "fallback",
      providerUnavailableReason: unavailableReason,
      toolsUsed: Array.from(new Set(toolsUsed)),
      citation: mergeCitations(ctx.fileName, ctx.sheetName, ctx.insights, collectedRows),
      chartSpec,
      suggestions,
    };
  }

  // 4. Month-specific queries (including multi-turn Arabic/English follow-ups like "وماذا عن يوليو؟")
  if (monthMatch) {
    const isRankingQuestion =
      lq.includes("which product") ||
      lq.includes("top product") ||
      lq.includes("best selling") ||
      lq.includes("أعلى منتج") ||
      lq.includes("أفضل منتج") ||
      lq.includes("أكثر منتج");

    const filterRes = trackTool("filter_by_date_range", {
      month: monthMatch.monthNum,
      ...(establishedYear ? { year: establishedYear } : {}),
      ...(!isRankingQuestion && activeProduct ? { product: activeProduct } : {}),
    });

    const needsYear = Boolean(filterRes.output.needsYearClarification);
    const candidateYears = (filterRes.output.candidateYears as string[]) || [];

    if (needsYear && candidateYears.length > 1) {
      answer = ar
        ? `يظهر شهر ${monthMatch.ar} في عدة سنوات داخل الملف (${candidateYears.join("، ")}). أي سنة تقصد للمتابعة؟`
        : `${monthMatch.en} appears in multiple years in "${ctx.fileName}" (${candidateYears.join(", ")}). Which year would you like me to analyze?`;

      return {
        answer,
        lang: answerLang,
        provider: "fallback",
        providerUnavailableReason: unavailableReason,
        toolsUsed: Array.from(new Set(toolsUsed)),
        citation: mergeCitations(ctx.fileName, ctx.sheetName, ctx.insights, collectedRows),
        chartSpec,
        suggestions,
      };
    }

    const rankMetric =
      activeMetric === "gross_margin"
        ? "gross_margin"
        : activeMetric === "revenue"
          ? "revenue"
          : "gross_profit";

    if (!isRankingQuestion && activeProduct) {
      const contributing = Number(filterRes.output.rowCount ?? 0);
      const salesSar = Number(filterRes.output.totalSalesSAR ?? 0);
      const gpSar =
        filterRes.output.grossProfitSAR !== null && filterRes.output.grossProfitSAR !== undefined
          ? Number(filterRes.output.grossProfitSAR)
          : null;
      const gmPct =
        filterRes.output.grossMarginPct !== null && filterRes.output.grossMarginPct !== undefined
          ? Number(filterRes.output.grossMarginPct)
          : null;
      const pEn =
        establishedYear && candidateYears.includes(establishedYear)
          ? `${monthMatch.en} ${establishedYear}`
          : candidateYears[0]
            ? `${monthMatch.en} ${candidateYears[0]}`
            : monthMatch.en;
      const pAr =
        establishedYear && candidateYears.includes(establishedYear)
          ? `${monthMatch.ar} ${establishedYear}`
          : candidateYears[0]
            ? `${monthMatch.ar} ${candidateYears[0]}`
            : monthMatch.ar;

      answer = ar
        ? contributing === 0
          ? `لا توجد صفوف مسجلة للصنف «${activeProduct}» في ${pAr} داخل «${ctx.fileName}» (${ctx.sheetName}).`
          : `نتائج «${activeProduct}» في ${pAr} من «${ctx.fileName}» (${ctx.sheetName} · ${contributing} صفاً):\n• المبيعات: ${salesSar.toLocaleString("en-US")} ريال\n• مجمل الربح: ${gpSar !== null ? `${gpSar.toLocaleString("en-US")} ريال (${gmPct}%)` : "التكلفة غير متوفرة"}`
        : contributing === 0
          ? `No rows found for "${activeProduct}" in ${pEn} inside "${ctx.fileName}" (${ctx.sheetName}).`
          : `Performance of "${activeProduct}" in ${pEn} from "${ctx.fileName}" (${ctx.sheetName} · ${contributing} rows):\n• Sales: ${formatSar(salesSar)}\n• Gross profit: ${gpSar !== null ? `${formatSar(gpSar)} (${gmPct}%)` : "direct cost unknown"}`;

      return {
        answer,
        lang: answerLang,
        provider: "fallback",
        providerUnavailableReason: unavailableReason,
        toolsUsed: Array.from(new Set(toolsUsed)),
        citation: mergeCitations(ctx.fileName, ctx.sheetName, ctx.insights, collectedRows),
        chartSpec,
        suggestions,
      };
    }

    const rankRes = trackTool("rank_products", {
      metric: rankMetric,
      order: "desc",
      month: monthMatch.monthNum,
      ...(establishedYear ? { year: establishedYear } : {}),
      limit: 5,
    });

    const ranked = (rankRes.output.rankedProducts as ProductFinancialSummary[]) || [];
    const top = ranked[0];
    const contributing = Number(rankRes.output.contributingRows ?? 0);
    const periodLabel =
      establishedYear && candidateYears.includes(establishedYear)
        ? `${monthMatch.en} ${establishedYear}`
        : candidateYears[0]
          ? `${monthMatch.en} ${candidateYears[0]}`
          : monthMatch.en;
    const periodLabelAr =
      establishedYear && candidateYears.includes(establishedYear)
        ? `${monthMatch.ar} ${establishedYear}`
        : candidateYears[0]
          ? `${monthMatch.ar} ${candidateYears[0]}`
          : monthMatch.ar;

    if (!top) {
      answer = ar
        ? `لا توجد صفوف صالحة لشهر ${periodLabelAr} في «${ctx.fileName}» (${ctx.sheetName}) تدعم مقياس ${rankMetric === "revenue" ? "المبيعات" : "مجمل الربح"}.`
        : `No rows with matching data were found for ${periodLabel} in "${ctx.fileName}" (${ctx.sheetName}).`;
    } else if (rankMetric === "gross_profit") {
      const topGp = top.grossProfitOnKnownCost ?? 0;
      const topGm = top.grossMarginPctOnKnownCost ?? 0;
      answer = ar
        ? `${isFollowUpShort ? `بالمقارنة لنفس المقياس (مجمل الربح) في ${periodLabelAr}: ` : `في ${periodLabelAr}، `}أعلى منتج من حيث مجمل الربح هو «${top.product}» بمجمل ربح ${topGp.toLocaleString("en-US")} ريال (هامش ${topGm}% من مبيعات ${top.knownCostRevenue.toLocaleString("en-US")} ريال ذات التكلفة المعروفة).\nإجمالي مبيعات ${periodLabelAr}: ${Number(filterRes.output.totalSalesSAR ?? 0).toLocaleString("en-US")} ريال عبر ${contributing} صفاً في الورقة «${ctx.sheetName}».`
        : `${isFollowUpShort ? `Using the same gross profit measure for ${periodLabel}: ` : `In ${periodLabel}, `}the top product by gross profit is "${top.product}" with ${formatSar(topGp)} gross profit (${topGm}% gross margin on ${formatSar(top.knownCostRevenue)} known-cost sales). Total ${periodLabel} sales were ${formatSar(Number(filterRes.output.totalSalesSAR ?? 0))} across ${contributing} rows in sheet "${ctx.sheetName}".`;
    } else if (rankMetric === "gross_margin") {
      const topGm = top.grossMarginPctOnKnownCost ?? 0;
      answer = ar
        ? `في ${periodLabelAr}، أعلى هامش مجمل ربح كان لصنف «${top.product}» بنسبة ${topGm}% (مجمل ربح ${(top.grossProfitOnKnownCost ?? 0).toLocaleString("en-US")} ريال) عبر ${contributing} صفاً.`
        : `In ${periodLabel}, "${top.product}" led gross margin at ${topGm}% (${formatSar(top.grossProfitOnKnownCost ?? 0)} gross profit) across ${contributing} rows.`;
    } else {
      answer = ar
        ? `في ${periodLabelAr}، أعلى منتج مبيعاً هو «${top.product}» بإجمالي ${top.revenue.toLocaleString("en-US")} ريال عبر ${contributing} صفاً.`
        : `In ${periodLabel}, "${top.product}" led revenue with ${formatSar(top.revenue)} across ${contributing} rows.`;
    }

    return {
      answer,
      lang: answerLang,
      provider: "fallback",
      providerUnavailableReason: unavailableReason,
      toolsUsed: Array.from(new Set(toolsUsed)),
      citation: mergeCitations(ctx.fileName, ctx.sheetName, ctx.insights, collectedRows),
      chartSpec,
      suggestions,
    };
  }

  // 5. General ranking or summary question
  if (
    lq.includes("product") ||
    lq.includes("margin") ||
    lq.includes("top") ||
    lq.includes("highest") ||
    lq.includes("lowest") ||
    lq.includes("منتج") ||
    lq.includes("هامش") ||
    lq.includes("أعلى") ||
    lq.includes("أدنى")
  ) {
    const metric =
      activeMetric === "gross_margin" || lq.includes("margin") || lq.includes("هامش")
        ? "gross_margin"
        : activeMetric === "gross_profit"
          ? "gross_profit"
          : "revenue";
    const order = lq.includes("lowest") || lq.includes("أدنى") || lq.includes("أقل") ? "asc" : "desc";
    const rankRes = trackTool("rank_products", { metric, order, limit: 6 });
    trackTool("build_chart_data", { preset: "product_margins" });
    const list = (rankRes.output.rankedProducts as ProductFinancialSummary[]) || [];
    const lead = list[0];

    if (lead) {
      answer = ar
        ? `من «${ctx.fileName}» (${ctx.sheetName} · ${ctx.insights.rowCount} صفاً): يتصدر صنف «${lead.product}» بمبيعات ${lead.revenue.toLocaleString("en-US")} ريال${lead.grossProfitOnKnownCost !== null ? ` ومجمل ربح ${lead.grossProfitOnKnownCost.toLocaleString("en-US")} ريال (هامش ${lead.grossMarginPctOnKnownCost}%)` : ""}.`
        : `From "${ctx.fileName}" (${ctx.sheetName} · ${ctx.insights.rowCount} rows): "${lead.product}" leads with ${formatSar(lead.revenue)} sales${lead.grossProfitOnKnownCost !== null ? ` and ${formatSar(lead.grossProfitOnKnownCost)} gross profit (${lead.grossMarginPctOnKnownCost}% gross margin)` : ""}.`;
    }
  }

  if (!answer) {
    trackTool("get_dataset_summary", {});
    trackTool("build_chart_data", { preset: "monthly_sales_gross_profit" });
    const ins = ctx.insights;
    if (ar) {
      const profitLine =
        ins.netProfit !== null
          ? `صافي الربح: ${ins.netProfit.toLocaleString("en-US")} ريال (${ins.netMarginPct}%)`
          : ins.grossProfit !== null
            ? `مجمل الربح: ${ins.grossProfit.toLocaleString("en-US")} ريال (${ins.grossMarginPct}%) — ${ins.netProfitUnavailableReason_ar}`
            : ins.missingDataNotes_ar[0] || "بيانات التكلفة غير متوفرة";
      answer = `ملخص «${ctx.fileName}» (ورقة ${ctx.sheetName} · ${ins.rowCount} صفاً · ${ins.dateRange}):\n• إجمالي المبيعات: ${ins.totalSales.toLocaleString("en-US")} ريال\n• ${profitLine}\n• أعلى منتج مبيعاً: ${ins.topProductByRevenue ? `${ins.topProductByRevenue.product} (${ins.topProductByRevenue.revenue.toLocaleString("en-US")} ريال)` : "—"}`;
    } else {
      const profitLine =
        ins.netProfit !== null
          ? `Net profit: ${formatSar(ins.netProfit)} (${ins.netMarginPct}%)`
          : ins.grossProfit !== null
            ? `Gross profit: ${formatSar(ins.grossProfit)} (${ins.grossMarginPct}%) — Net profit withheld (no operating expenses column)`
            : ins.missingDataNotes_en[0] || "Direct cost unavailable";
      answer = `Summary for "${ctx.fileName}" (sheet ${ctx.sheetName} · ${ins.rowCount} rows · ${ins.dateRange}):\n• Total sales: ${formatSar(ins.totalSales)}\n• ${profitLine}\n• Top product by revenue: ${ins.topProductByRevenue ? `${ins.topProductByRevenue.product} (${formatSar(ins.topProductByRevenue.revenue)})` : "—"}`;
    }
  }

  return {
    answer,
    lang: answerLang,
    provider: "fallback",
    providerUnavailableReason: unavailableReason,
    toolsUsed: Array.from(new Set(toolsUsed)),
    citation: mergeCitations(ctx.fileName, ctx.sheetName, ctx.insights, collectedRows),
    chartSpec,
    suggestions,
  };
}

/**
 * Unified open-source Excel analysis agent entry point.
 * Calls Ollama (if configured & reachable), optional Gemini, or clean deterministic tool fallback.
 */
export async function analyzeWorkbookQuestion(params: {
  question: string;
  history: ConversationTurn[];
  uiLang: AgentLang;
  fileName: string;
  sheetName: string;
  rows: NormalizedWorkbookRow[];
  isSample?: boolean;
  savedReportSummary?: string;
  onToolStatus?: (tool: string) => void;
}): Promise<AgentAnalysisResponse> {
  const {
    question,
    history,
    uiLang,
    fileName,
    sheetName,
    rows,
    isSample = false,
    savedReportSummary,
    onToolStatus,
  } = params;

  const answerLang = detectQuestionLang(question, uiLang);
  const insights = computeWorkbookInsights(rows, {
    sourceName: fileName,
    sheetName,
    isSample,
  });
  const { establishedYear, activeMetric, activeProduct, activeMonth } =
    extractConversationContext(question, history, insights);

  const hints: PromptConversationHints = {
    savedReportSummary,
    activeProduct,
    activeMetric,
    activeMonthLabel: activeMonth
      ? `${activeMonth.en}${establishedYear ? ` ${establishedYear}` : ""}`
      : undefined,
  };

  const ctx: ToolExecutionContext = {
    rows,
    insights,
    fileName,
    sheetName,
    isSample,
    lang: answerLang,
    establishedYear,
  };

  const env = getProviderEnvironmentStatus();
  const unavailableReasons: string[] = [];

  if (env.preferredProvider === "ollama" || env.preferredProvider === "auto") {
    const res = await runOllamaAgent(
      question,
      history,
      answerLang,
      ctx,
      env,
      onToolStatus,
      hints
    );
    if (res.ok && res.answer) {
      return {
        answer: res.answer,
        lang: answerLang,
        provider: "ollama",
        modelName: res.modelName,
        toolsUsed: res.toolsUsed,
        citation: mergeCitations(fileName, sheetName, insights, res.matchedRows),
        chartSpec: res.chartSpec,
        suggestions: [],
      };
    }
    if (res.unavailableReason) unavailableReasons.push(res.unavailableReason);
  }

  if (
    env.preferredProvider === "gemini" ||
    (env.preferredProvider === "auto" && env.geminiConfigured)
  ) {
    const res = await runGeminiAgent(
      question,
      history,
      answerLang,
      ctx,
      env,
      onToolStatus,
      hints
    );
    if (res.ok && res.answer) {
      return {
        answer: res.answer,
        lang: answerLang,
        provider: "gemini",
        modelName: res.modelName,
        toolsUsed: res.toolsUsed,
        citation: mergeCitations(fileName, sheetName, insights, res.matchedRows),
        chartSpec: res.chartSpec,
        suggestions: [],
      };
    }
    if (res.unavailableReason) unavailableReasons.push(res.unavailableReason);
  }

  const reasonText =
    unavailableReasons.join(" | ") ||
    (env.preferredProvider === "gemini"
      ? answerLang === "ar"
        ? `نموذج Gemini (${env.geminiModel}) غير متاح حالياً؛ تعمل الحسابات الموثّقة وفحص الصفوف دون تغيير النموذج.`
        : `Configured Gemini model (${env.geminiModel}) is currently unavailable; deterministic code-verified answers and source-row checks remain active.`
      : answerLang === "ar"
        ? "النموذج اللغوي (Ollama / Gemini) غير متصل؛ التلخيص الحر معطّل مؤقتاً بينما تعمل جميع الحسابات وفحص الصفوف بدقة."
        : "No live LLM provider connected (Ollama / Gemini); free-form narrative synthesis is unavailable while deterministic calculations & row lookups remain active.");

  return runToolBackedFallback(
    question,
    history,
    answerLang,
    ctx,
    reasonText,
    onToolStatus
  );
}
