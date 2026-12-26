import { create } from "zustand";
import { SAMPLE_ROWS } from "@/data/sampleCafeData";
import { isSupabaseClientConfigured, supabase } from "@/lib/supabase";
import type {
  BillingCycle,
  ChatMessage,
  DatasetReportJob,
  GeneratedDatasetReport,
  ImportAuditSummary,
  Lang,
  ModalType,
  SaleRow,
  SavedDatasetMeta,
  ToastItem,
  WorkspaceTab,
} from "@/types/tijriva";

export interface TijrivaUser {
  id: string;
  email: string;
  accessToken: string;
}

export function getActiveConversationKey(state: {
  isSample: boolean;
  activeDatasetId: string | null;
  sourceName: string;
  activeSheetName: string;
  importAudit: ImportAuditSummary | null;
}): string {
  if (state.isSample) return "sample";
  if (state.activeDatasetId) return `ds:${state.activeDatasetId}`;
  return `local:${state.importAudit?.fingerprint || `${state.sourceName}:${state.activeSheetName}`}`;
}

interface TijrivaStore {
  lang: Lang;
  activeTab: WorkspaceTab;
  openAccordion: number;
  user: TijrivaUser | null;
  authLoading: boolean;
  isSample: boolean;
  activeDatasetId: string | null;
  activeSheetName: string;
  sourceName: string;
  rows: SaleRow[];
  importAudit: ImportAuditSummary | null;
  knownFingerprints: string[];
  savedDatasets: SavedDatasetMeta[];
  approvedAlerts: Record<string, boolean>;
  dismissedAlerts: Record<string, boolean>;
  seasonalChecks: { d30: boolean; d14: boolean; d7: boolean };
  toasts: ToastItem[];
  modal: ModalType;
  billingCycle: BillingCycle;
  advisorDrawerOpen: boolean;
  conversationsByDataset: Record<string, ChatMessage[]>;
  chatHistory: ChatMessage[];
  reportJobByDataset: Record<string, DatasetReportJob | null>;
  reportsByDataset: Record<string, GeneratedDatasetReport | null>;

  toggleLang: () => void;
  setActiveTab: (tab: WorkspaceTab) => void;
  setOpenAccordion: (idx: number) => void;
  setUser: (user: TijrivaUser | null) => void;
  setModal: (modal: ModalType) => void;
  setBillingCycle: (cycle: BillingCycle) => void;
  setAdvisorDrawerOpen: (open: boolean) => void;
  setChatHistory: (
    updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])
  ) => void;
  loadCustomData: (
    rows: SaleRow[],
    sourceName: string,
    opts?: {
      sheetName?: string;
      datasetId?: string | null;
      audit?: ImportAuditSummary | null;
      restoredMessages?: ChatMessage[];
      reportJob?: DatasetReportJob | null;
      report?: GeneratedDatasetReport | null;
    }
  ) => void;
  resetSample: () => void;
  initAuthSession: () => Promise<void>;
  refreshSavedDatasets: (overrideUser?: TijrivaUser | null) => Promise<void>;
  openSavedDataset: (datasetId: string) => Promise<boolean>;
  fetchDatasetReport: (datasetId: string) => Promise<void>;
  retryDatasetReport: (datasetId: string) => Promise<boolean>;
  deleteSavedDataset: (datasetId: string) => Promise<boolean>;
  signOutUser: () => Promise<void>;
  approveAlert: (id: string) => void;
  dismissAlert: (id: string) => void;
  toggleSeasonCheck: (key: "d30" | "d14" | "d7") => void;
  pushToast: (text: string, tone?: ToastItem["tone"]) => void;
}

export const useTijrivaStore = create<TijrivaStore>((set, get) => ({
  lang: "en",
  activeTab: "overview",
  openAccordion: 0,
  user: null,
  authLoading: false,
  isSample: true,
  activeDatasetId: null,
  activeSheetName: "Sample",
  sourceName: "Corner Café · 8M",
  rows: SAMPLE_ROWS,
  importAudit: null,
  knownFingerprints: [],
  savedDatasets: [],
  approvedAlerts: {},
  dismissedAlerts: {},
  seasonalChecks: { d30: false, d14: false, d7: false },
  toasts: [],
  modal: null,
  billingCycle: "monthly",
  advisorDrawerOpen: false,
  conversationsByDataset: {},
  chatHistory: [],
  reportJobByDataset: {},
  reportsByDataset: {},

  toggleLang: () => set((s) => ({ lang: s.lang === "en" ? "ar" : "en" })),
  setActiveTab: (activeTab) => set({ activeTab }),
  setOpenAccordion: (idx) =>
    set((s) => ({ openAccordion: s.openAccordion === idx ? -1 : idx })),
  setUser: (user) => set({ user }),
  setModal: (modal) => set({ modal }),
  setBillingCycle: (billingCycle) => set({ billingCycle }),
  setAdvisorDrawerOpen: (advisorDrawerOpen) => set({ advisorDrawerOpen }),

  setChatHistory: (updater) =>
    set((s) => {
      const key = getActiveConversationKey(s);
      const prev = s.conversationsByDataset[key] ?? s.chatHistory;
      const next = typeof updater === "function" ? updater(prev) : updater;
      return {
        chatHistory: next,
        conversationsByDataset: {
          ...s.conversationsByDataset,
          [key]: next,
        },
      };
    }),

  loadCustomData: (rows, sourceName, opts) =>
    set((s) => {
      const sheetName = opts?.sheetName || "Sheet1";
      const activeDatasetId = opts?.datasetId ?? null;
      const importAudit = opts?.audit ?? null;
      const nextKey = activeDatasetId
        ? `ds:${activeDatasetId}`
        : `local:${importAudit?.fingerprint || `${sourceName}:${sheetName}`}`;

      const existingThread =
        opts?.restoredMessages ?? s.conversationsByDataset[nextKey] ?? [];
      const knownFingerprints =
        importAudit?.fingerprint &&
        !s.knownFingerprints.includes(importAudit.fingerprint)
          ? [...s.knownFingerprints, importAudit.fingerprint]
          : s.knownFingerprints;

      return {
        rows,
        sourceName,
        activeSheetName: sheetName,
        activeDatasetId,
        importAudit,
        knownFingerprints,
        isSample: false,
        approvedAlerts: {},
        dismissedAlerts: {},
        chatHistory: existingThread,
        conversationsByDataset: {
          ...s.conversationsByDataset,
          [nextKey]: existingThread,
        },
        ...(activeDatasetId && opts?.reportJob !== undefined
          ? {
              reportJobByDataset: {
                ...s.reportJobByDataset,
                [activeDatasetId]: opts.reportJob,
              },
            }
          : {}),
        ...(activeDatasetId && opts?.report !== undefined
          ? {
              reportsByDataset: {
                ...s.reportsByDataset,
                [activeDatasetId]: opts.report,
              },
            }
          : {}),
      };
    }),

  resetSample: () =>
    set((s) => {
      const sampleThread = s.conversationsByDataset["sample"] ?? [];
      return {
        rows: SAMPLE_ROWS,
        sourceName: "Corner Café · 8M",
        activeSheetName: "Sample",
        activeDatasetId: null,
        importAudit: null,
        isSample: true,
        approvedAlerts: {},
        dismissedAlerts: {},
        chatHistory: sampleThread,
      };
    }),

  initAuthSession: async () => {
    if (!supabase || !isSupabaseClientConfigured()) return;
    try {
      const { data } = await supabase.auth.getSession();
      const session = data?.session;
      if (session?.user && session.access_token) {
        const u: TijrivaUser = {
          id: session.user.id,
          email: session.user.email || "Owner",
          accessToken: session.access_token,
        };
        set({ user: u });
        await get().refreshSavedDatasets(u);
      }
      supabase.auth.onAuthStateChange(async (_event, newSession) => {
        if (newSession?.user && newSession.access_token) {
          const u: TijrivaUser = {
            id: newSession.user.id,
            email: newSession.user.email || "Owner",
            accessToken: newSession.access_token,
          };
          set({ user: u });
          await get().refreshSavedDatasets(u);
        } else {
          set({ user: null, savedDatasets: [], activeDatasetId: null });
        }
      });
    } catch {
      // Keep public sample workspace clean if auth check cannot initialize
    }
  },

  refreshSavedDatasets: async (overrideUser) => {
    const u = overrideUser ?? get().user;
    if (!u?.accessToken) {
      set({ savedDatasets: [] });
      return;
    }
    try {
      const res = await fetch("/api/datasets", {
        headers: { Authorization: `Bearer ${u.accessToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { datasets?: SavedDatasetMeta[] };
      if (Array.isArray(data.datasets)) {
        set({ savedDatasets: data.datasets });
      }
    } catch {
      // Non-fatal
    }
  },

  openSavedDataset: async (datasetId) => {
    const u = get().user;
    if (!u?.accessToken) return false;
    try {
      const res = await fetch(`/api/datasets/${encodeURIComponent(datasetId)}`, {
        headers: { Authorization: `Bearer ${u.accessToken}` },
      });
      if (!res.ok) return false;
      const data = (await res.json()) as {
        dataset?: SavedDatasetMeta;
        rows?: SaleRow[];
        messages?: ChatMessage[];
        reportJob?: DatasetReportJob | null;
        report?: GeneratedDatasetReport | null;
      };
      if (!data.dataset || !Array.isArray(data.rows)) return false;

      get().loadCustomData(data.rows, data.dataset.sourceName, {
        sheetName: data.dataset.sheetName,
        datasetId: data.dataset.id,
        audit: data.dataset.auditSummary ?? null,
        restoredMessages: data.messages ?? [],
        reportJob: data.reportJob ?? null,
        report: data.report ?? null,
      });
      return true;
    } catch {
      return false;
    }
  },

  fetchDatasetReport: async (datasetId) => {
    const u = get().user;
    if (!u?.accessToken) return;
    try {
      const res = await fetch(
        `/api/datasets/${encodeURIComponent(datasetId)}/report`,
        {
          headers: { Authorization: `Bearer ${u.accessToken}` },
        }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        job?: DatasetReportJob | null;
        report?: GeneratedDatasetReport | null;
      };
      set((s) => ({
        reportJobByDataset: {
          ...s.reportJobByDataset,
          [datasetId]: data.job ?? null,
        },
        reportsByDataset: {
          ...s.reportsByDataset,
          [datasetId]: data.report ?? null,
        },
      }));
    } catch {
      // Transient polling error ignored safely
    }
  },

  retryDatasetReport: async (datasetId) => {
    const u = get().user;
    if (!u?.accessToken) return false;
    try {
      const res = await fetch(
        `/api/datasets/${encodeURIComponent(datasetId)}/report/retry`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${u.accessToken}`,
          },
          body: JSON.stringify({ lang: get().lang }),
        }
      );
      if (!res.ok) return false;
      const data = (await res.json()) as {
        job?: DatasetReportJob | null;
        report?: GeneratedDatasetReport | null;
      };
      set((s) => ({
        reportJobByDataset: {
          ...s.reportJobByDataset,
          [datasetId]: data.job ?? null,
        },
        reportsByDataset: {
          ...s.reportsByDataset,
          [datasetId]: data.report ?? null,
        },
      }));
      return true;
    } catch {
      return false;
    }
  },

  deleteSavedDataset: async (datasetId) => {
    const u = get().user;
    if (!u?.accessToken) return false;
    try {
      const res = await fetch(`/api/datasets/${encodeURIComponent(datasetId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${u.accessToken}` },
      });
      if (!res.ok) return false;

      const wasActive = get().activeDatasetId === datasetId;
      set((s) => {
        const nextConvs = { ...s.conversationsByDataset };
        const nextJobs = { ...s.reportJobByDataset };
        const nextReports = { ...s.reportsByDataset };
        delete nextConvs[`ds:${datasetId}`];
        delete nextJobs[datasetId];
        delete nextReports[datasetId];
        return {
          savedDatasets: s.savedDatasets.filter((d) => d.id !== datasetId),
          conversationsByDataset: nextConvs,
          reportJobByDataset: nextJobs,
          reportsByDataset: nextReports,
        };
      });
      if (wasActive) {
        get().resetSample();
      }
      return true;
    } catch {
      return false;
    }
  },

  signOutUser: async () => {
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    set((s) => {
      // Wipe private dataset chats & revert cleanly to public anonymous sample demo
      const sampleThread = s.conversationsByDataset["sample"] ?? [];
      return {
        user: null,
        savedDatasets: [],
        activeDatasetId: null,
        isSample: true,
        sourceName: "Corner Café · 8M",
        activeSheetName: "Sample",
        rows: SAMPLE_ROWS,
        importAudit: null,
        conversationsByDataset: { sample: sampleThread },
        chatHistory: sampleThread,
        reportJobByDataset: {},
        reportsByDataset: {},
      };
    });
  },

  approveAlert: (id) =>
    set((s) => ({ approvedAlerts: { ...s.approvedAlerts, [id]: true } })),
  dismissAlert: (id) =>
    set((s) => ({ dismissedAlerts: { ...s.dismissedAlerts, [id]: true } })),
  toggleSeasonCheck: (key) =>
    set((s) => ({
      seasonalChecks: { ...s.seasonalChecks, [key]: !s.seasonalChecks[key] },
    })),

  pushToast: (text, tone = "teal") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3400);
  },
}));
