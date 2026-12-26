import { computeWorkbookInsights } from "@/agent/calculations";
import type { NormalizedWorkbookRow } from "@/agent/types";
import type {
  ComputedMetrics,
  MonthMetric,
  ProductMetric,
  SaleRow,
  SentinelAlert,
} from "@/types/tijriva";

export function toNormalizedRows(
  rows: SaleRow[],
  sourceName: string,
  sheetName = "Sheet1"
): NormalizedWorkbookRow[] {
  return rows.map((r, idx) => {
    const costKnown =
      r.costKnown !== undefined
        ? Boolean(r.costKnown) && r.cost !== null && Number.isFinite(r.cost)
        : r.cost !== null && r.cost !== undefined && Number.isFinite(r.cost);
    return {
      date: r.date,
      product: r.product || "Item",
      category: r.category || "General",
      quantity: Number(r.quantity) || 1,
      revenue: Number(r.revenue) || 0,
      cost: costKnown ? Number(r.cost) : null,
      costKnown,
      opex:
        r.opex !== null && r.opex !== undefined && Number.isFinite(r.opex)
          ? Number(r.opex)
          : null,
      sourceFile: r.sourceFile || sourceName,
      sheetName: r.sheetName || sheetName,
      sourceRowNumber: r.sourceRowNumber ?? idx + 2,
    };
  });
}

/**
 * Deterministic financial computation engine shared across UI cards, charts, and AI agent.
 */
export function computeMetrics(
  rows: SaleRow[],
  isSample: boolean,
  sourceName: string,
  sheetName = "Sheet1"
): ComputedMetrics {
  const normalized = toNormalizedRows(rows, sourceName, sheetName);
  const insights = computeWorkbookInsights(normalized, {
    sourceName,
    sheetName,
    isSample,
  });

  if (!rows || rows.length === 0) {
    return {
      totalRevenue: 0,
      grossProfit: null,
      grossMarginPct: null,
      hasOperatingExpenses: false,
      netProfit: null,
      marginPct: null,
      breakEvenMonthly: 0,
      months: [],
      products: [],
      alerts: [],
      confidence: "Low",
      dateRange: "—",
      rowCount: 0,
      insights,
    };
  }

  const months: MonthMetric[] = insights.months.map((m) => ({
    month: m.month,
    label_en: m.label_en,
    label_ar: m.label_ar,
    revenue: Math.round(m.revenue),
    cost: Math.round(m.knownCostTotal),
    grossProfit:
      m.grossProfitOnKnownCost !== null ? Math.round(m.grossProfitOnKnownCost) : null,
    netProfit:
      m.netProfit !== null
        ? Math.round(m.netProfit)
        : m.grossProfitOnKnownCost !== null
          ? Math.round(m.grossProfitOnKnownCost)
          : 0,
    unknownCostRows: m.unknownCostRows,
  }));

  const products: ProductMetric[] = insights.products.map((p) => ({
    product: p.product,
    category: p.category,
    quantity: Math.round(p.quantity),
    revenue: Math.round(p.revenue),
    cost: Math.round(p.knownCostTotal),
    profit: Math.round(p.grossProfitOnKnownCost ?? 0),
    margin: p.grossMarginPctOnKnownCost ?? 0,
    costKnownAll: p.unknownCostRows === 0,
    unknownCostRows: p.unknownCostRows,
    zeroCostRows: p.zeroCostRows,
    sourceRowNumbers: p.sourceRowNumbers,
  }));

  const breakEvenMonthly = isSample
    ? 38400
    : insights.hasOperatingExpenses && insights.totalOpex !== null
      ? Math.round(
          (insights.totalKnownDirectCost + insights.totalOpex) /
            Math.max(insights.months.length, 1)
        )
      : Math.round(
          insights.totalKnownDirectCost / Math.max(insights.months.length, 1)
        );

  const alerts: SentinelAlert[] = [];
  if (isSample) {
    alerts.push(
      {
        id: "sample-milk",
        severity: "high",
        isSample: true,
        title_en: "Milk cost +18% MoM",
        title_ar: "ارتفاع تكلفة الحليب 18% شهرياً",
        impact_en: "Margin -3.2 pts (~SAR 5,100/mo)",
        impact_ar: "تراجع الهامش 3.2 نقطة (~5,100 ريال/شهر)",
        action_en: "Raise latte SAR 2 or review dairy supplier.",
        action_ar: "ارفع اللاتيه ريالين أو راجع مورد الألبان.",
        source: "Corner Café · Aug vs Jul",
      },
      {
        id: "sample-disc",
        severity: "medium",
        isSample: true,
        title_en: "Evening discounts above norm",
        title_ar: "خصومات المساء فوق المعتاد",
        impact_en: "Compresses peak-hour margin",
        impact_ar: "تقلص صافي الربح في ساعات الذروة",
        action_en: "Cap evening promos at 10%.",
        action_ar: "حدد سقف الخصم المسائي بـ 10%.",
        source: "Corner Café · Evening POS",
      },
      {
        id: "sample-cake",
        severity: "medium",
        isSample: true,
        title_en: "Honey cake margin at 9%",
        title_ar: "هامش كيكة العسل 9% فقط",
        impact_en: "Lowest-margin menu item",
        impact_ar: "أقل صنف ربحية في القائمة",
        action_en: "Bundle with Iced Latte (38%).",
        action_ar: "قدّمه ضمن باقة مع آيس لاتيه (38%).",
        source: "Corner Café · Products",
      }
    );
  } else {
    for (let i = 1; i < insights.months.length; i++) {
      const prev = insights.months[i - 1];
      const curr = insights.months[i];
      if (prev.knownCostTotal > 0) {
        const jump =
          ((curr.knownCostTotal - prev.knownCostTotal) / prev.knownCostTotal) * 100;
        if (jump > 15) {
          const delta = Math.round(
            curr.knownCostTotal - prev.knownCostTotal
          ).toLocaleString("en-US");
          alerts.push({
            id: `spike-${curr.month}`,
            severity: "high",
            isSample: false,
            title_en: `Direct cost +${jump.toFixed(1)}% in ${curr.month}`,
            title_ar: `قفزة التكلفة المباشرة +${jump.toFixed(1)}% في ${curr.month}`,
            impact_en: `+SAR ${delta} vs ${prev.month}`,
            impact_ar: `+${delta} ريال مقارنة بـ ${prev.month}`,
            action_en: "Audit supplier invoices and portion waste.",
            action_ar: "راجع فواتير الموردين وهدر التحضير.",
            source: `${sourceName} · ${sheetName}`,
          });
        }
      }
    }

    if (insights.unknownCostRows > 0) {
      alerts.push({
        id: "unknown-cost-note",
        severity: "medium",
        isSample: false,
        title_en: `${insights.unknownCostRows} row(s) have blank direct cost`,
        title_ar: `${insights.unknownCostRows} صفاً بدون تكلفة مباشرة`,
        impact_en: "Excluded from gross profit so unknown costs never look like 100% margin.",
        impact_ar: "استُبعدت من مجمل الربح حتى لا تبدو المبيعات بلا تكلفة كربح كامل.",
        action_en: "Fill unit or total cost for those rows and re-import.",
        action_ar: "أضف التكلفة لتلك الصفوف وأعد التحميل.",
        source: `${sourceName} · ${sheetName}`,
      });
    }

    products
      .filter((p) => p.costKnownAll !== false && p.margin < 15)
      .sort((a, b) => a.margin - b.margin)
      .forEach((p) => {
        alerts.push({
          id: `thin-${p.product}`,
          severity: p.margin < 5 ? "high" : "medium",
          isSample: false,
          title_en: `${p.product} gross margin is ${p.margin}%`,
          title_ar: `مجمل هامش ${p.product} منخفض (${p.margin}%)`,
          impact_en: `SAR ${p.profit.toLocaleString("en-US")} gross profit`,
          impact_ar: `مجمل ربح ${p.profit.toLocaleString("en-US")} ريال`,
          action_en: `Review pricing or recipe cost for ${p.product}.`,
          action_ar: `راجع تسعير أو تكلفة مكونات ${p.product}.`,
          source: `${sourceName} · ${sheetName}`,
        });
      });

    if (alerts.length === 0) {
      alerts.push({
        id: "ok",
        severity: "low",
        isSample: false,
        title_en: "No cost spikes (>15%) detected",
        title_ar: "لا توجد قفزات تكلفة (>15%)",
        impact_en:
          insights.grossMarginPct !== null
            ? `Gross margin holding at ${insights.grossMarginPct.toFixed(1)}%`
            : "Sales totals verified cleanly",
        impact_ar:
          insights.grossMarginPct !== null
            ? `الهامش الإجمالي مستقر عند ${insights.grossMarginPct.toFixed(1)}%`
            : "تم التحقق من المبيعات بنجاح",
        action_en: "Continue uploading weekly POS exports.",
        action_ar: "واصل رفع تقارير نقاط البيع أسبوعياً.",
        source: `${sourceName} · ${sheetName}`,
      });
    }
  }

  return {
    totalRevenue: Math.round(insights.totalSales),
    grossProfit:
      insights.grossProfit !== null ? Math.round(insights.grossProfit) : null,
    grossMarginPct: insights.grossMarginPct,
    hasOperatingExpenses: insights.hasOperatingExpenses,
    netProfit:
      insights.netProfit !== null ? Math.round(insights.netProfit) : null,
    marginPct: isSample
      ? 15.0
      : insights.netMarginPct !== null
        ? insights.netMarginPct
        : insights.grossMarginPct,
    breakEvenMonthly,
    months,
    products,
    alerts,
    confidence: insights.confidence,
    dateRange: insights.dateRange,
    rowCount: insights.rowCount,
    insights,
  };
}
