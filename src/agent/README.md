# Tijriva Open-Source Excel Analysis Agent (`src/agent/`)

This directory contains the self-contained, MIT-licensed Excel & CSV parsing, deterministic financial calculation, read-only tool execution, and open-weight LLM orchestration code for Tijriva's sales workbook analysis workflow.

> **License Boundary:** Only the files inside `src/agent/` are licensed under the MIT License (`src/agent/LICENSE`). The Tijriva brand, website layout/UI components, visual assets (`public/`), Supabase database/client data, and server credentials are excluded.

## Architecture Overview

1. **`excelParser.ts`** — Reads `.xlsx` and `.csv` workbooks cleanly without executing VBA/macros, supports multi-sheet selection and row previews, auto-suggests English & Arabic headers, distinguishes unit vs. total cost, preserves blank costs as unknown (`cost: null, costKnown: false`) vs. genuine zero (`0`), neutralizes formula-prefixed text cells (`=`, `+`, `-`, `@`), tracks accepted & skipped rows with original Excel row numbers, and computes deterministic content fingerprints to block accidental repeat uploads while keeping identical legitimate transactions.
2. **`calculations.ts`** — Computes every financial metric in TypeScript code (`totalSales`, top product by revenue, known-cost `grossProfit` & `grossMarginPct`, optional `netProfit` strictly gated on presence of operating expenses, and month-to-month comparison gated on period comparability).
3. **`tools.ts`** — Exposes read-only bounded tools (`get_dataset_summary`, `filter_by_date_range`, `rank_products`, `compare_periods`, `lookup_source_rows`, `simulate_price_change`, `build_chart_data`). Models have zero shell, file-system, or arbitrary SQL/code execution access.
4. **`providers.ts` & `orchestrator.ts` & `reportGenerator.ts`** — Supports Google Gemini (`AI_PROVIDER=gemini`, `GEMINI_MODEL=gemini-3.8-flash` via server-only `GEMINI_API_KEY`) and Ollama-compatible local open-weight models (`OLLAMA_BASE_URL` / `OLLAMA_MODEL`), with structured report numeric claim validation and clean deterministic code-verified fallback for interactive questions without mislabeling fallback responses as Gemini.

## Open-Weight Model Licensing (Separate from Agent Code)

Running local open-weight models via Ollama carries each model's own separate license and terms—do not assume MIT applies to model weights:

- **Qwen 2.5 (`qwen2.5:7b` — Recommended local default for tool calling + Arabic/English):** Licensed by Alibaba under the **Apache License 2.0** (for 7B and most open sizes; verify specific checkpoint card on Ollama/Hugging Face before redistribution).
- **Llama 3.1 (`llama3.1:8b`):** Licensed under the **Llama 3.1 Community License Agreement** (Meta Platforms, Inc.; attribution and commercial thresholds apply).
- **Mistral / Gemma / Phi:** Check each model's respective license (Apache 2.0, Gemma Terms of Use, MIT) on your Ollama library manifest.
