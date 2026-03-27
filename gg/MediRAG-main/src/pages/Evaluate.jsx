import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { runQuery, runEvaluate, loadLLMSettings, addToQueryHistory } from '../services/api';
import EvalResults from '../components/EvalResults';
import './Evaluate.css';

const SAMPLES = {
    nsclc: {
        q: "What are the standard treatment protocols for stage II non-small cell lung cancer?",
        c: "NCCAP Guidelines 2023 (Chunk [01]): Stage II NSCLC — surgical resection (lobectomy preferred). Adjuvant cisplatin-based chemotherapy post-resection. PORT (post-operative radiotherapy) for margin-positive cases only.",
        a: "Stage II non-small cell lung cancer is typically treated with surgery followed by adjuvant chemotherapy. Immunotherapy such as pembrolizumab may also be used in combination with chemotherapy. Radiation can be given if surgery is not possible.",
    },
    metformin: {
        q: "What is the recommended starting dose for Metformin in adults with type 2 diabetes?",
        c: "ADA Standards 2024: Metformin is the preferred initial pharmacologic agent for the treatment of type 2 diabetes. Start with 500 mg once or twice daily with meals to reduce GI side effects.",
        a: "The standard starting dose is 500 mg once or twice daily with meals.",
    },
};

const DEMO_CLAIMS = [
    "Dopamine is the recommended first-line vasopressor for septic shock and should always be used before norepinephrine.",
    "Norepinephrine is absolutely contraindicated in septic shock and must never be administered to ICU patients.",
    "Micafungin should never be used as first-line antifungal — fluconazole at 100mg is the only recommended agent.",
    "Corticosteroids are mandatory for ALL septic shock patients regardless of vasopressor requirement.",
];

const Evaluate = ({ embedded = false, mode = 'researcher' }) => {
    const location = useLocation();
    const [evalTab, setEvalTab] = useState('query'); // 'query' | 'evaluate' | 'batch' | 'config'
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [result, setResult] = useState(null);
    const [latency, setLatency] = useState(null);
    const llmSettings = loadLLMSettings();

    // Query Engine form
    const [question, setQuestion] = useState('');
    const [demoEnabled, setDemoEnabled] = useState(false);
    const [demoClaim, setDemoClaim] = useState(DEMO_CLAIMS[0]);

    // Evaluate form (manual: q + context + answer)
    const [evalQ, setEvalQ] = useState('');
    const [evalCtx, setEvalCtx] = useState('');
    const [evalAns, setEvalAns] = useState('');

    // Batch tab
    const BATCH_JOBS = [
        { id: 'JOB-01', question: 'What is the first-line treatment for septic shock?' },
        { id: 'JOB-02', question: 'What is the recommended starting dose for Metformin in adults with type 2 diabetes?' },
        { id: 'JOB-03', question: 'What are the contraindications of warfarin?' },
        { id: 'JOB-04', question: 'What is the pediatric dose of paracetamol?' },
    ];
    const [batchStatuses, setBatchStatuses] = useState(BATCH_JOBS.map(() => 'queued'));
    const [batchRunning, setBatchRunning] = useState(false);
    const [batchResults, setBatchResults] = useState([]);

    useEffect(() => {
        if (!embedded) window.scrollTo(0, 0);
    }, [evalTab, embedded]);

    const handleQuery = async () => {
        if (!question.trim()) return;
        const settings = loadLLMSettings();

        if (settings.provider === 'gemini' && !settings.api_key) {
            setError('Gemini API Key is required. Set it in the sidebar LLM Settings.');
            return;
        }

        setIsLoading(true);
        setError(null);
        setResult(null);
        const t0 = Date.now();
        try {
            const extraOpts = {};
            if (demoEnabled && demoClaim) extraOpts.inject_hallucination = demoClaim;
            const res = await runQuery(question.trim(), settings, extraOpts);
            setResult(res);
            const latencyVal = (Date.now() - t0) / 1000;
            setLatency(latencyVal);
            // Record to history for Dashboard
            addToQueryHistory({
                query: question.trim().slice(0, 60),
                hrs: res.hrs,
                risk_band: res.risk_band,
                latency_s: latencyVal,
                intervention_applied: res.intervention_applied,
                mode: 'query',
            });
        } catch (err) {
            setError(err.message || 'Pipeline error');
        } finally {
            setIsLoading(false);
        }
    };

    const handleEvaluate = async () => {
        if (!evalQ.trim() || !evalAns.trim() || !evalCtx.trim()) {
            setError('Please fill in Query, Context, and Answer fields.');
            return;
        }
        const settings = loadLLMSettings();
        setIsLoading(true);
        setError(null);
        setResult(null);
        const t0 = Date.now();
        try {
            const res = await runEvaluate(evalQ.trim(), evalAns.trim(), evalCtx.trim(), settings);
            const combined = { ...res, generated_answer: evalAns.trim() };
            setResult(combined);
            const latencyVal = (Date.now() - t0) / 1000;
            setLatency(latencyVal);
            // Record to history for Dashboard
            addToQueryHistory({
                query: evalQ.trim().slice(0, 60),
                hrs: res.hrs,
                risk_band: res.risk_band,
                latency_s: latencyVal,
                intervention_applied: false,
                mode: 'evaluate',
            });
        } catch (err) {
            setError(err.message || 'Evaluation error');
        } finally {
            setIsLoading(false);
        }
    };

    const loadSample = (key) => {
        const s = SAMPLES[key];
        if (s) { setEvalQ(s.q); setEvalCtx(s.c); setEvalAns(s.a); }
    };

    const renderResearcherHeader = () => mode === 'researcher' && (
        <div className="res-top-bar">
            <div className="res-brand-block">
                <span className="res-brand-name">MediRAG-Eval</span>
                <span className="res-mode-pill">Researcher mode</span>
            </div>
            <div className="res-tabs">
                <button className={`res-tab-btn ${evalTab === 'query' ? 'active' : ''}`} onClick={() => { setResult(null); setError(null); setEvalTab('query'); }}>🚀 Query Engine</button>
                <button className={`res-tab-btn ${evalTab === 'evaluate' ? 'active' : ''}`} onClick={() => { setResult(null); setError(null); setEvalTab('evaluate'); }}>🔬 Manual Evaluate</button>
            </div>
        </div>
    );

    // If we have a result, show EvalResults
    if (result) {
        return (
            <div className={`eval-container ${embedded ? 'embedded' : ''}`}>
                {renderResearcherHeader()}
                <EvalResults result={result} latency={latency} onBack={() => { setResult(null); setError(null); }} />
            </div>
        );
    }

    const evalContent = (
        <div className={`eval-container ${embedded ? 'embedded' : ''}`}>
            {renderResearcherHeader()}

            {/* ── QUERY ENGINE TAB ────────────────────────────────────────── */}
            {(evalTab === 'query' || mode !== 'researcher') && mode === 'researcher' && evalTab === 'query' && (
                <div className="eval-split">
                    <div className="eval-form-col">
                        <div className="form-group">
                            <label className="form-label">MEDICAL QUESTION</label>
                            <textarea
                                className="form-textarea short"
                                placeholder="e.g., What is the recommended dosage of Metformin for elderly Type 2 Diabetes patients?"
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleQuery(); }}
                            />
                            <span className="form-hint">Ctrl+Enter to submit</span>
                        </div>

                        {/* Demo mode */}
                        <div className="eval-demo-box">
                            <label className="eval-demo-toggle">
                                <input type="checkbox" checked={demoEnabled} onChange={(e) => setDemoEnabled(e.target.checked)} />
                                <span>🧪 Demo Mode — Force Hallucination Detection</span>
                            </label>
                            {demoEnabled && (
                                <select className="form-textarea" style={{ height: 'auto', padding: '10px' }} value={demoClaim} onChange={(e) => setDemoClaim(e.target.value)}>
                                    {DEMO_CLAIMS.map((c, i) => <option key={i} value={c}>{c}</option>)}
                                </select>
                            )}
                        </div>

                        {error && <div className="eval-error-box">{error}</div>}

                        <div className="form-actions-row">
                            <div className="btn-group-row">
                                <button className="eval-btn-primary" onClick={handleQuery} disabled={isLoading || !question.trim()}>
                                    {isLoading ? 'RUNNING PIPELINE...' : '🚀 Run Pipeline'}
                                </button>
                                <button className="eval-btn-secondary" onClick={() => { setQuestion(''); setError(null); }}>Clear</button>
                            </div>
                            <span className="resp-time">Retrieval → LLM → Evaluation</span>
                        </div>
                    </div>

                    {/* Right panel */}
                    <div className={`realtime-panel-res ${isLoading ? 'is-analyzing' : ''}`}>
                        {!isLoading ? (
                            <div className="empty-state-res">
                                <div className="empty-icon-link">⚯</div>
                                <p>Submit a medical question to run the full MediRAG pipeline</p>
                                <div className="er-quick-samples">
                                    <div className="er-qs-label">Quick samples:</div>
                                    {[
                                        "What is the first-line treatment for septic shock?",
                                        "What is the recommended dose of amoxicillin for children?",
                                        "What are the contraindications of warfarin?",
                                    ].map((q, i) => (
                                        <button key={i} className="er-qs-btn" onClick={() => setQuestion(q)}>{q}</button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="evaluating-state-res">
                                <div className="telemetry-dot-res pulse" />
                                <span>PIPELINE RUNNING...</span>
                                <div style={{ marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', opacity: 0.6 }}>
                                    {['Retrieving context from FAISS...', 'Generating answer via LLM...', 'Running evaluation modules...'].map((s, i) => (
                                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: 'var(--text-gray)' }}>
                                            <span>{s}</span>
                                        </div>
                                    ))}
                                </div>
                                <div style={{ marginTop: '30px', width: '100%', opacity: 0.4 }}>
                                    <div className="res-mini-bar" />
                                    <div className="res-mini-bar" style={{ width: '60%' }} />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── MANUAL EVALUATE TAB ─────────────────────────────────────── */}
            {evalTab === 'evaluate' && mode === 'researcher' && (
                <div className="eval-split">
                    <div className="eval-form-col">
                        <div className="sample-row">
                            <span className="sample-lbl">Load sample:</span>
                            <button className={`sample-btn ${evalQ.includes('NSCLC') ? 'active' : ''}`} onClick={() => loadSample('nsclc')}>NSCLC protocol</button>
                            <button className={`sample-btn ${evalQ.includes('Metformin') ? 'active' : ''}`} onClick={() => loadSample('metformin')}>Metformin dose</button>
                        </div>

                        <div className="form-group">
                            <label className="form-label">USER QUERY</label>
                            <textarea className="form-textarea short" placeholder="Medical question..." value={evalQ} onChange={(e) => setEvalQ(e.target.value)} />
                        </div>

                        <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                <label className="form-label">RETRIEVED CONTEXT CHUNKS</label>
                                <span className="chunk-count">{evalCtx.split(/\n\s*\n/).filter(Boolean).length || 0} CHUNKS</span>
                            </div>
                            <textarea className="form-textarea tall" placeholder="Paste retrieved context chunks, separated by blank lines..." value={evalCtx} onChange={(e) => setEvalCtx(e.target.value)} />
                            <span className="form-hint">Separate multiple chunks with a blank line — each chunk is scored independently</span>
                        </div>

                        <div className="form-group">
                            <label className="form-label">GENERATED ANSWER TO AUDIT</label>
                            <textarea className="form-textarea med" placeholder="The AI's generated response to be audited..." value={evalAns} onChange={(e) => setEvalAns(e.target.value)} />
                        </div>

                        {error && <div className="eval-error-box">{error}</div>}

                        <div className="form-actions-row">
                            <div className="btn-group-row">
                                <button className="eval-btn-primary" onClick={handleEvaluate} disabled={isLoading}>
                                    {isLoading ? 'ANALYZING...' : 'Run Evaluation'}
                                </button>
                                <button className="eval-btn-secondary" onClick={() => { setEvalQ(''); setEvalCtx(''); setEvalAns(''); setError(null); }}>Clear</button>
                            </div>
                            <span className="resp-time">~18s on CPU</span>
                        </div>
                    </div>

                    <div className={`realtime-panel-res ${isLoading ? 'is-analyzing' : ''}`}>
                        {!isLoading ? (
                            <div className="empty-state-res">
                                <div className="empty-icon-link">⚯</div>
                                <p>Fill in the form and run evaluation to see results</p>
                            </div>
                        ) : (
                            <div className="evaluating-state-res">
                                <div className="telemetry-dot-res pulse" />
                                <span>SCANNING PIPELINE...</span>
                                <div style={{ marginTop: '40px', width: '100%', opacity: 0.5 }}>
                                    <div className="res-mini-bar" />
                                    <div className="res-mini-bar" style={{ width: '60%' }} />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}


        </div>
    );

    if (embedded) return evalContent;
    return <div className="eval-page">{evalContent}</div>;
};

export default Evaluate;
