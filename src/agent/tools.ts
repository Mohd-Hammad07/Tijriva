import { computeWorkbookInsights } from "./calculations";
import type {
  AgentAnalysisResponse,
  AgentLang,
  NormalizedWorkbookRow,
  SourceCitation,
  WorkbookInsights,
} from "./types";

export interface ReadOnlyToolSpec {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<
      string,
      {
        type: string;
        description: string;
        enum?: string[];
      }
    >;
    required?: string[];
  };
}

export const EXCEL_AGENT_TOOL_SPECS: ReadOnlyToolSpec[] = [
  {
    name: "get_dataset_summary",
    description:
      "Read deterministic totals (total sales, gross profit & gross margin on known-cost rows, net profit ONLY if operating expenses exist, unknown/zero cost counts, top product by revenue, comparable month-over-month change, date range, and years present).",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "filter_by_date_range",
    description:
      "Filter active workbook rows by year, month (1-12 or YYYY-MM), startDate, or endDate and recompute exact sales, gross profit, gross margin, and contributing rows. Detects year ambiguity if a bare month spans multiple years.",
    parameters: {
      type: "object",
      properties: {
        year: {
          type: "string",
          description: "Optional 4-digit year such as '2026'.",
        },
        month: {
          type: "string",
          description: "Optional YYYY-MM (e.g. '2026-08') or numeric month '1'-'12'.",
        },
        startDate: {
          type: "string",
          description: "Optional inclusive start date YYYY-MM-DD.",
        },
        endDate: {
          type: "string",
          description: "Optional inclusive end date YYYY-MM-DD.",
        },
        product: {
          type: "string",
          description: "Optional product name substring filter (case-insensitive).",
        },
      },
    },
  },
  {
    name: "rank_products",
    description:
      "Rank products by revenue, gross_profit, or gross_margin within the full workbook or an optional month/year window, returning exact SAR totals and contributing source row numbers.",
    parameters: {
      type: "object",
      properties: {
        metric: {
          type: "string",
          description: "Ranking measure: revenue, gross_profit, or gross_margin.",
          enum: ["revenue", "gross_profit", "gross_margin"],
        },
        order: {
          type: "string",
          description: "Sort order: desc (highest first) or asc (lowest first).",
          enum: ["desc", "asc"],
        },
        month: {
          type: "string",
          description: "Optional YYYY-MM or month number 1-12 filter.",
        },
        year: {
          type: "string",
          description: "Optional 4-digit year filter when month is numeric.",
        },
        limit: {
          type: "number",
          description: "Maximum items to return (default 8, max 20).",
        },
      },
    },
  },
  {
    name: "compare_periods",
    description:
      "Compare two months or periods (e.g. '2026-07' vs '2026-08') deterministically, reporting sales delta, percentage delta, gross profit delta, comparability status, and top product contributors.",
    parameters: {
      type: "object",
      properties: {
        periodA: {
          type: "string",
          description: "Earlier or baseline month in YYYY-MM format.",
        },
        periodB: {
          type: "string",
          description: "Comparison month in YYYY-MM format.",
        },
      },
      required: ["periodA", "periodB"],
    },
  },
  {
    name: "lookup_source_rows",
    description:
      "Inspect exact source rows from the spreadsheet (returning sourceFile, sheetName, sourceRowNumber, date, product, quantity, revenue, cost, costKnown, opex).",
    parameters: {
      type: "object",
      properties: {
        product: {
          type: "string",
          description: "Optional substring match on product name.",
        },
        month: {
          type: "string",
          description: "Optional YYYY-MM filter.",
        },
        costStatus: {
          type: "string",
          description: "Filter by direct cost state: all, unknown, zero, or known.",
          enum: ["all", "unknown", "zero", "known"],
        },
        limit: {
          type: "number",
          description: "Max rows to return (default 15, max 40).",
        },
      },
    },
  },
  {
    name: "build_chart_data",
    description:
      "Build a verified Recharts chart payload from the active dataset (`monthly_sales_gross_profit`, `product_margins`, `product_revenue_cost`).",
    parameters: {
      type: "object",
      properties: {
        preset: {
          type: "string",
          description: "Chart preset name.",
          enum: ["monthly_sales_gross_profit", "product_margins", "product_revenue_cost"],
        },
      },
      required: ["preset"],
    },
  },
];

export interface ToolExecutionContext {
  rows: NormalizedWorkbookRow[];
  insights: WorkbookInsights;
  fileName: string;
  sheetName: string;
  isSample: boolean;
  lang: AgentLang;
  establishedYear?: string;
}

export interface ExecutedToolPayload {
  output: Record<string, unknown>;
  matchedRows: NormalizedWorkbookRow[];
  chartSpec?: AgentAnalysisResponse["chartSpec"];
}

function resolveMonthFilter(
  rows: NormalizedWorkbookRow[],
  monthInput: string,
  yearInput: string,
  establishedYear?: string
): {
  resolvedMonths: string[];
  needsYearClarification: boolean;
  candidateYears: string[];
  filtered: NormalizedWorkbookRow[];
} {
  const cleanMonth = monthInput.trim();
  const cleanYear = yearInput.trim() || establishedYear || "";

  if (/^\d{4}-\d{2}$/.test(cleanMonth)) {
    const filtered = rows.filter((r) => r.date.startsWith(cleanMonth));
    return {
      resolvedMonths: [cleanMonth],
      needsYearClarification: false,
      candidateYears: [cleanMonth.slice(0, 4)],
      filtered,
    };
  }

  const mmNum = parseInt(cleanMonth, 10);
  if (!Number.isNaN(mmNum) && mmNum >= 1 && mmNum <= 12) {
    const mm = String(mmNum).padStart(2, "0");
    const matchingRows = rows.filter((r) => r.date.slice(5, 7) === mm);
    const yearsForMonth = Array.from(
      new Set(matchingRows.map((r) => r.date.slice(0, 4)))
    ).sort();

    if (cleanYear) {
      const target = `${cleanYear}-${mm}`;
      return {
        resolvedMonths: [target],
        needsYearClarification: false,
        candidateYears: yearsForMonth,
        filtered: rows.filter((r) => r.date.startsWith(target)),
      };
    }

    if (yearsForMonth.length > 1) {
      return {
        resolvedMonths: yearsForMonth.map((y) => `${y}-${mm}`),
        needsYearClarification: true,
        candidateYears: yearsForMonth,
        filtered: matchingRows,
      };
    }

    return {
      resolvedMonths: yearsForMonth.map((y) => `${y}-${mm}`),
      needsYearClarification: false,
      candidateYears: yearsForMonth,
      filtered: matchingRows,
    };
  }

  if (cleanYear && /^\d{4}$/.test(cleanYear)) {
    return {
      resolvedMonths: [],
      needsYearClarification: false,
      candidateYears: [cleanYear],
      filtered: rows.filter((r) => r.date.startsWith(cleanYear)),
    };
  }

  return {
    resolvedMonths: [],
    needsYearClarification: false,
    candidateYears: [],
    filtered: rows,
  };
}

export function buildAgentChartSpec(
  preset: "monthly_sales_gross_profit" | "product_margins" | "product_revenue_cost",
  insights: WorkbookInsights,
  lang: AgentLang
): AgentAnalysisResponse["chartSpec"] {
  const ar = lang === "ar";

  if (preset === "product_margins") {
    const items = insights.products
      .filter((p) => p.grossMarginPctOnKnownCost !== null)
      .sort(
        (a, b) =>
          (b.grossMarginPctOnKnownCost ?? 0) - (a.grossMarginPctOnKnownCost ?? 0)
      );
    return {
      type: "bar",
      title: ar ? "هامش مجمل الربح حسب المنتج (%)" : "Gross Margin by Product (%)",
      subtitle: `${insights.sourceName} · ${insights.sheetName}`,
      xKey: "product",
      unit: "%",
      series: [
        {
          key: "margin",
          label: ar ? "الهامش %" : "Gross margin %",
          color: "#0F9D91",
          kind: "bar",
        },
      ],
      data: items.map((p) => ({
        product: p.product,
        margin: p.grossMarginPctOnKnownCost ?? 0,
        grossProfit: p.grossProfitOnKnownCost ?? 0,
      })),
    };
  }

  if (preset === "product_revenue_cost") {
    const items = [...insights.products].sort((a, b) => b.revenue - a.revenue);
    return {
      type: "composed",
      title: ar
        ? "المبيعات مقابل التكلفة المباشرة ومجمل الربح (ريال)"
        : "Sales vs. Direct Cost & Gross Profit (SAR)",
      subtitle: `${insights.sourceName} · ${insights.sheetName}`,
      xKey: "product",
      unit: "SAR",
      series: [
        {
          key: "revenue",
          label: ar ? "المبيعات" : "Sales",
          color: "#5B3CC5",
          kind: "bar",
        },
        {
          key: "cost",
          label: ar ? "التكلفة المباشرة" : "Direct cost",
          color: "#E5364B",
          kind: "bar",
        },
        {
          key: "grossProfit",
          label: ar ? "مجمل الربح" : "Gross profit",
          color: "#0F9D91",
          kind: "line",
        },
      ],
      data: items.map((p) => ({
        product: p.product,
        revenue: p.revenue,
        cost: p.knownCostTotal,
        grossProfit: p.grossProfitOnKnownCost ?? 0,
      })),
    };
  }

  const showNetLine = insights.netProfit !== null;
  return {
    type: "composed",
    title: showNetLine
      ? ar
        ? "المبيعات الشهرية مقابل صافي الربح (ريال)"
        : "Monthly Sales vs. Net Profit (SAR)"
      : ar
        ? "المبيعات الشهرية مقابل مجمل الربح (ريال)"
        : "Monthly Sales vs. Gross Profit (SAR)",
    subtitle: `${insights.dateRange} · ${insights.rowCount} ${ar ? "صف" : "rows"}`,
    xKey: "month",
    unit: "SAR",
    series: [
      {
        key: "revenue",
        label: ar ? "المبيعات" : "Sales",
        color: "#5B3CC5",
        kind: "bar",
      },
      {
        key: showNetLine ? "netProfit" : "grossProfit",
        label: showNetLine
          ? ar
            ? "صافي الربح"
            : "Net profit"
          : ar
            ? "مجمل الربح"
            : "Gross profit",
        color: "#0F9D91",
        kind: "line",
      },
    ],
    data: insights.months.map((m) => ({
      month: ar ? m.label_ar : m.label_en,
      revenue: m.revenue,
      grossProfit: m.grossProfitOnKnownCost ?? 0,
      netProfit: m.netProfit ?? 0,
    })),
  };
}

/**
 * Execute one bounded read-only tool cleanly against verified workspace rows.
 */
export function executeReadOnlyTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): ExecutedToolPayload {
  const { rows, insights, fileName, sheetName, isSample, lang, establishedYear } = ctx;

  if (toolName === "get_dataset_summary") {
    return {
      matchedRows: rows.slice(0, 12),
      output: {
        fileName,
        sheetName,
        isSample,
        dateRange: insights.dateRange,
        availableYears: insights.availableYears,
        rowCount: insights.rowCount,
        totalSalesSAR: insights.totalSales,
        knownCostRevenueSAR: insights.knownCostRevenue,
        totalKnownDirectCostSAR: insights.totalKnownDirectCost,
        grossProfitSAR: insights.grossProfit,
        grossMarginPct: insights.grossMarginPct,
        unknownCostRows: insights.unknownCostRows,
        zeroCostRows: insights.zeroCostRows,
        hasOperatingExpenses: insights.hasOperatingExpenses,
        netProfitSAR: insights.netProfit,
        netMarginPct: insights.netMarginPct,
        netProfitUnavailableReason:
          insights.netProfit === null ? insights.netProfitUnavailableReason_en : null,
        topProductByRevenue: insights.topProductByRevenue,
        topProductByGrossProfit: insights.topProductByGrossProfit,
        largestMomChange: insights.largestMomChange,
        missingDataNotes: insights.missingDataNotes_en,
        months: insights.months,
      },
    };
  }

  if (toolName === "filter_by_date_range") {
    const yearArg = typeof args.year === "string" ? args.year : "";
    const monthArg = typeof args.month === "string" ? args.month : "";
    const startDate = typeof args.startDate === "string" ? args.startDate.slice(0, 10) : "";
    const endDate = typeof args.endDate === "string" ? args.endDate.slice(0, 10) : "";
    const productArg =
      typeof args.product === "string" ? args.product.trim().toLowerCase() : "";

    let filtered = rows;
    let needsYearClarification = false;
    let candidateYears: string[] = [];

    if (monthArg || yearArg) {
      const res = resolveMonthFilter(rows, monthArg, yearArg, establishedYear);
      filtered = res.filtered;
      needsYearClarification = res.needsYearClarification;
      candidateYears = res.candidateYears;
    }
    if (startDate) {
      filtered = filtered.filter((r) => r.date >= startDate);
    }
    if (endDate) {
      filtered = filtered.filter((r) => r.date <= endDate);
    }
    if (productArg) {
      filtered = filtered.filter((r) =>
        r.product.toLowerCase().includes(productArg)
      );
    }

    const subInsights = computeWorkbookInsights(filtered, {
      sourceName: fileName,
      sheetName,
      isSample: false,
    });

    return {
      matchedRows: filtered.slice(0, 20),
      output: {
        fileName,
        sheetName,
        needsYearClarification,
        candidateYears,
        dateRange: subInsights.dateRange,
        contributingRows: filtered.length,
        sourceRowNumbers: filtered.map((r) => r.sourceRowNumber).slice(0, 25),
        totalSalesSAR: subInsights.totalSales,
        grossProfitSAR: subInsights.grossProfit,
        grossMarginPct: subInsights.grossMarginPct,
        unknownCostRows: subInsights.unknownCostRows,
        netProfitSAR: subInsights.netProfit,
        netProfitUnavailableReason:
          subInsights.netProfit === null ? subInsights.netProfitUnavailableReason_en : null,
        topProductByRevenue: subInsights.topProductByRevenue,
        topProductByGrossProfit: subInsights.topProductByGrossProfit,
        products: subInsights.products,
      },
    };
  }

  if (toolName === "rank_products") {
    const metricRaw = String(args.metric || "revenue");
    const metric =
      metricRaw === "gross_profit" || metricRaw === "gross_margin"
        ? metricRaw
        : "revenue";
    const order = args.order === "asc" ? "asc" : "desc";
    const limit =
      typeof args.limit === "number" && args.limit > 0
        ? Math.min(20, Math.round(args.limit))
        : 8;
    const monthArg = typeof args.month === "string" ? args.month : "";
    const yearArg = typeof args.year === "string" ? args.year : "";

    let scopeRows = rows;
    let needsYearClarification = false;
    let candidateYears: string[] = [];

    if (monthArg || yearArg) {
      const res = resolveMonthFilter(rows, monthArg, yearArg, establishedYear);
      scopeRows = res.filtered;
      needsYearClarification = res.needsYearClarification;
      candidateYears = res.candidateYears;
    }

    const subInsights =
      scopeRows.length === rows.length
        ? insights
        : computeWorkbookInsights(scopeRows, {
            sourceName: fileName,
            sheetName,
            isSample: false,
          });

    const eligible =
      metric === "revenue"
        ? [...subInsights.products]
        : subInsights.products.filter((p) => p.grossProfitOnKnownCost !== null);

    eligible.sort((a, b) => {
      const va =
        metric === "revenue"
          ? a.revenue
          : metric === "gross_profit"
            ? a.grossProfitOnKnownCost ?? 0
            : a.grossMarginPctOnKnownCost ?? 0;
      const vb =
        metric === "revenue"
          ? b.revenue
          : metric === "gross_profit"
            ? b.grossProfitOnKnownCost ?? 0
            : b.grossMarginPctOnKnownCost ?? 0;
      return order === "asc" ? va - vb : vb - va;
    });

    const ranked = eligible.slice(0, limit);
    const rankedNames = new Set(ranked.map((r) => r.product));
    const matchedRows = scopeRows.filter((r) => rankedNames.has(r.product)).slice(0, 25);

    return {
      matchedRows,
      output: {
        fileName,
        sheetName,
        dateRange: subInsights.dateRange,
        contributingRows: scopeRows.length,
        needsYearClarification,
        candidateYears,
        metric,
        order,
        excludedUnknownCostProducts: subInsights.products
          .filter((p) => p.grossProfitOnKnownCost === null)
          .map((p) => p.product),
        rankedProducts: ranked,
      },
    };
  }

  if (toolName === "compare_periods") {
    const periodA = String(args.periodA || "").slice(0, 7);
    const periodB = String(args.periodB || "").slice(0, 7);

    const rowsA = rows.filter((r) => r.date.startsWith(periodA));
    const rowsB = rows.filter((r) => r.date.startsWith(periodB));
    const insA = computeWorkbookInsights(rowsA, {
      sourceName: fileName,
      sheetName,
      isSample: false,
    });
    const insB = computeWorkbookInsights(rowsB, {
      sourceName: fileName,
      sheetName,
      isSample: false,
    });

    const salesDeltaSar = Math.round((insB.totalSales - insA.totalSales) * 100) / 100;
    const salesDeltaPct =
      insA.totalSales > 0
        ? Math.round(((insB.totalSales - insA.totalSales) / insA.totalSales) * 1000) / 10
        : null;

    const gpDeltaSar =
      insA.grossProfit !== null && insB.grossProfit !== null
        ? Math.round((insB.grossProfit - insA.grossProfit) * 100) / 100
        : null;

    // Product contributors to revenue shift between periodA & periodB
    const prodNames = new Set([
      ...insA.products.map((p) => p.product),
      ...insB.products.map((p) => p.product),
    ]);
    const contributors = Array.from(prodNames)
      .map((product) => {
        const revA = insA.products.find((p) => p.product === product)?.revenue ?? 0;
        const revB = insB.products.find((p) => p.product === product)?.revenue ?? 0;
        return {
          product,
          periodASalesSAR: revA,
          periodBSalesSAR: revB,
          deltaSAR: Math.round((revB - revA) * 100) / 100,
        };
      })
      .sort((a, b) => Math.abs(b.deltaSAR) - Math.abs(a.deltaSAR));

    const maxDistinct = Math.max(
      insA.months[0]?.distinctDates ?? 0,
      insB.months[0]?.distinctDates ?? 0
    );
    const minDistinct = Math.min(
      insA.months[0]?.distinctDates ?? 0,
      insB.months[0]?.distinctDates ?? 0
    );
    const partialSkew = maxDistinct >= 8 && minDistinct <= 2;

    return {
      matchedRows: [...rowsA, ...rowsB].slice(0, 25),
      output: {
        fileName,
        sheetName,
        periodA,
        periodB,
        contributingRows: rowsA.length + rowsB.length,
        comparable: rowsA.length > 0 && rowsB.length > 0 && !partialSkew,
        comparabilityNote: partialSkew
          ? `One period has ${minDistinct} active days vs ${maxDistinct} days in the other, so direct comparison may reflect partial data.`
          : null,
        periodASalesSAR: insA.totalSales,
        periodBSalesSAR: insB.totalSales,
        salesDeltaSAR: salesDeltaSar,
        salesDeltaPct,
        periodAGrossProfitSAR: insA.grossProfit,
        periodBGrossProfitSAR: insB.grossProfit,
        grossProfitDeltaSAR: gpDeltaSar,
        topProductContributors: contributors.slice(0, 6),
      },
    };
  }

  if (toolName === "lookup_source_rows") {
    const prodFilter = String(args.product || "").trim().toLowerCase();
    const monthFilter = String(args.month || "").trim();
    const costStatus = String(args.costStatus || "all");
    const limit =
      typeof args.limit === "number" && args.limit > 0
        ? Math.min(40, Math.round(args.limit))
        : 15;

    let filtered = rows;
    if (prodFilter) {
      filtered = filtered.filter((r) => r.product.toLowerCase().includes(prodFilter));
    }
    if (monthFilter) {
      filtered = filtered.filter((r) => r.date.startsWith(monthFilter));
    }
    if (costStatus === "unknown") {
      filtered = filtered.filter((r) => !r.costKnown);
    } else if (costStatus === "zero") {
      filtered = filtered.filter((r) => r.costKnown && r.cost === 0);
    } else if (costStatus === "known") {
      filtered = filtered.filter((r) => r.costKnown);
    }

    const slice = filtered.slice(0, limit);
    return {
      matchedRows: slice,
      output: {
        fileName,
        sheetName,
        totalMatchingRows: filtered.length,
        rows: slice.map((r) => ({
          rowNumber: r.sourceRowNumber,
          sheetName: r.sheetName,
          date: r.date,
          product: r.product,
          quantity: r.quantity,
          salesSAR: r.revenue,
          directCostSAR: r.costKnown ? r.cost : null,
          costStatus: !r.costKnown ? "unknown (blank)" : r.cost === 0 ? "zero (0)" : "known",
        })),
      },
    };
  }

  if (toolName === "build_chart_data") {
    const pRaw = String(args.preset || "monthly_sales_gross_profit");
    const preset =
      pRaw === "product_margins" || pRaw === "product_revenue_cost"
        ? pRaw
        : "monthly_sales_gross_profit";
    const chartSpec = buildAgentChartSpec(preset, insights, lang);
    return {
      matchedRows: [],
      chartSpec,
      output: {
        built: true,
        preset,
        title: chartSpec?.title,
        points: chartSpec?.data.length ?? 0,
      },
    };
  }

  return {
    matchedRows: [],
    output: { error: `Unknown read-only tool: ${toolName}` },
  };
}

export function mergeCitations(
  fileName: string,
  sheetName: string,
  insights: WorkbookInsights,
  collectedRows: NormalizedWorkbookRow[]
): SourceCitation {
  const uniqueMap = new Map<string, NormalizedWorkbookRow>();
  for (const r of collectedRows) {
    const key = `${r.sheetName}:${r.sourceRowNumber}:${r.date}:${r.product}:${r.revenue}`;
    if (!uniqueMap.has(key)) uniqueMap.set(key, r);
  }
  const uniqueRows = Array.from(uniqueMap.values()).sort(
    (a, b) => a.sourceRowNumber - b.sourceRowNumber
  );

  const contributing = uniqueRows.length > 0 ? uniqueRows.length : insights.rowCount;
  const dates = uniqueRows.map((r) => r.date).sort();
  const dateRange =
    dates.length > 1
      ? `${dates[0].slice(0, 7)} → ${dates[dates.length - 1].slice(0, 7)}`
      : dates[0]
        ? dates[0].slice(0, 7)
        : insights.dateRange;

  return {
    fileName,
    sheetName,
    dateRange,
    contributingRows: contributing,
    rowNumbersSample: uniqueRows.slice(0, 12).map((r) => r.sourceRowNumber),
    matchedRows: uniqueRows.slice(0, 30),
  };
}
