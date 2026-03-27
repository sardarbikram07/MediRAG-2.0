/**
 * MediRAG API Service
 * All requests route through the Vite proxy: /api → http://localhost:8000
 */

const BASE = '/api';

// ─── Query History (persisted in localStorage for Dashboard) ─────────────────
const HISTORY_KEY = 'medirag_query_history';
const MAX_HISTORY = 50;

export const addToQueryHistory = (entry) => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const history = raw ? JSON.parse(raw) : [];
    history.unshift({
      id: `E-${Date.now()}`,
      ts: new Date().toISOString(),
      ...entry,
    });
    // keep last MAX_HISTORY entries
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
  } catch {
    // storage might be full / unavailable — fail silently
  }
};

export const getQueryHistory = () => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const clearQueryHistory = () => {
  try { localStorage.removeItem(HISTORY_KEY); } catch {}
};

// ─── LLM Settings (global, persisted in sessionStorage) ────────────────────
const LLM_KEY = 'medirag_llm_settings';

export const getDefaultLLMSettings = () => ({
  provider: 'gemini',
  api_key: '',
  llm_model: 'gemini-2.5-flash-lite',
  ollama_url: 'http://localhost:11434',
  ollama_model: 'mistral',
  claude_key: '',
  claude_model: 'claude-3-5-sonnet-20240620',
  gpt_key: '',
  gpt_model: 'gpt-4o',
  custom_url: '',
  custom_key: '',
  custom_model: '',
  top_k: 5,
  run_ragas: false,
});

export const loadLLMSettings = () => {
  try {
    const raw = sessionStorage.getItem(LLM_KEY);
    return raw ? { ...getDefaultLLMSettings(), ...JSON.parse(raw) } : getDefaultLLMSettings();
  } catch {
    return getDefaultLLMSettings();
  }
};

export const saveLLMSettings = (settings) => {
  sessionStorage.setItem(LLM_KEY, JSON.stringify(settings));
};

// ─── Health Check ───────────────────────────────────────────────────────────
export const checkHealth = async () => {
  const res = await fetch(`${BASE}/health`);
  if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
  return res.json(); // { status, ollama_available }
};

// ─── POST /query (end-to-end: question → retrieve → generate → evaluate) ───
export const runQuery = async (question, llmSettings, extraOpts = {}) => {
  const s = llmSettings;
  const payload = {
    question,
    top_k: s.top_k ?? 5,
    run_ragas: s.run_ragas ?? false,
    llm_provider: s.provider,
    ...(s.provider === 'gemini' && s.api_key ? { llm_api_key: s.api_key } : {}),
    ...(s.provider === 'gemini' && s.llm_model ? { llm_model: s.llm_model } : {}),
    ...(s.provider === 'ollama' && s.ollama_model ? { llm_model: s.ollama_model } : {}),
    ...(s.provider === 'ollama' && s.ollama_url ? { ollama_url: s.ollama_url } : {}),
    ...(s.provider === 'claude' && s.claude_key ? { llm_api_key: s.claude_key } : {}),
    ...(s.provider === 'claude' && s.claude_model ? { llm_model: s.claude_model } : {}),
    ...(s.provider === 'chatgpt' && s.gpt_key ? { llm_api_key: s.gpt_key } : {}),
    ...(s.provider === 'chatgpt' && s.gpt_model ? { llm_model: s.gpt_model } : {}),
    ...(s.provider === 'custom' && s.custom_key ? { llm_api_key: s.custom_key } : {}),
    ...(s.provider === 'custom' && s.custom_model ? { llm_model: s.custom_model } : {}),
    ...(s.provider === 'custom' && s.custom_url ? { custom_url: s.custom_url } : {}),
    ...extraOpts,
  };

  const res = await fetch(`${BASE}/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(130_000),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(errData.detail || `API error ${res.status}`);
  }
  return res.json();
};

// ─── POST /evaluate (manual: question + context + answer) ───────────────────
export const runEvaluate = async (question, answer, contextText, llmSettings) => {
  // Split context by blank lines into chunks
  const chunks = contextText
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((text, i) => ({ text, chunk_id: `chunk-${i + 1}`, source: 'manual', pub_type: 'user_supplied' }));

  const payload = {
    question,
    answer,
    context_chunks: chunks,
    run_ragas: llmSettings?.run_ragas ?? false,
  };

  const res = await fetch(`${BASE}/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60_000),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(errData.detail || `API error ${res.status}`);
  }
  return res.json();
};

// ─── POST /ingest (dynamic document ingestion into FAISS) ───────────────────
export const ingestDocument = async (title, text, pubType = 'clinical_guideline', source = '') => {
  const res = await fetch(`${BASE}/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, text, pub_type: pubType, source }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(errData.detail || `API error ${res.status}`);
  }
  return res.json(); // { status, chunks_added, title }
};
