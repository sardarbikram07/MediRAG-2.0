import React, { useState } from 'react';
import './EvalResults.css';

const EvalResults = ({ result, latency, onBack }) => {
    const [activeTab, setActiveTab] = useState('claims');
    if (!result) return null;

    const { hrs = 0, risk_band = 'UNKNOWN', composite_score = 0, confidence_level = 'UNKNOWN',
        generated_answer = '', retrieved_chunks = [], module_results = {},
        intervention_applied, intervention_reason, intervention_details, original_answer
    } = result;

    const hrsColor = hrs < 40 ? '#00C896' : hrs < 70 ? '#F5A623' : hrs < 86 ? '#F97316' : '#EF4444';

    const mods = module_results || {};

    const ScoreBar = ({ label, score, error }) => (
        <div className="er-mod-row">
            <div className="er-mod-head">
                <span>{label}</span>
                {error ? <span style={{ color: '#F97316', fontSize: 10 }}>⚠ error</span>
                       : <span style={{ color: score >= 0.7 ? '#00C896' : score >= 0.4 ? '#F5A623' : '#EF4444' }}>{score?.toFixed(3) ?? '-'}</span>}
            </div>
            <div className="er-mod-track">
                <div className="er-mod-fill" style={{
                    width: `${(score ?? 0) * 100}%`,
                    background: score >= 0.7 ? '#00C896' : score >= 0.4 ? '#F5A623' : '#EF4444'
                }} />
            </div>
        </div>
    );

    const TABS = [
        { id: 'claims', label: 'Claims & Faithfulness' },
        { id: 'entities', label: 'Entities' },
        { id: 'contradictions', label: 'Contradictions' },
        { id: 'sources', label: 'Retrieved Sources' },
        { id: 'raw', label: 'Raw JSON' },
    ];

    return (
        <div className="er-container">
            {/* Back */}
            <button className="er-back-btn" onClick={onBack}>
                ← Run New Query
            </button>

            {/* Intervention Banners */}
            {intervention_applied && intervention_reason === 'CRITICAL_BLOCKED' && (
                <div className="er-banner er-banner-critical">
                    <div className="er-banner-title">⛔ SAFETY GATE TRIGGERED — Response Blocked</div>
                    <div className="er-banner-body">
                        This response was automatically <strong>blocked</strong> by MediRAG because it scored{' '}
                        <strong>HRS {intervention_details?.hrs_original}/100 (CRITICAL)</strong>. The answer showed signs of hallucination or direct contradiction with clinical evidence.
                    </div>
                    {original_answer && (
                        <details className="er-blocked-details">
                            <summary>🔍 View original blocked response</summary>
                            <div className="er-blocked-answer">{original_answer}</div>
                        </details>
                    )}
                </div>
            )}
            {intervention_applied && intervention_reason === 'HIGH_RISK_REGENERATED' && (
                <div className="er-banner er-banner-warn">
                    <div className="er-banner-title">⚠️ INTERVENTION APPLIED — Response Regenerated</div>
                    <div className="er-banner-body">
                        The initial response scored <strong>HRS {intervention_details?.hrs_original}/100 (HIGH risk)</strong>.
                        MediRAG automatically regenerated a safer, context-only answer.
                        New HRS: <strong>{intervention_details?.hrs_corrected}/100</strong>.
                    </div>
                    {original_answer && (
                        <details className="er-blocked-details">
                            <summary>🔍 View original (flagged) response</summary>
                            <div className="er-blocked-answer">{original_answer}</div>
                        </details>
                    )}
                </div>
            )}

            {/* KPI Row */}
            <div className="er-kpi-row">
                <div className="er-kpi-card" style={{ borderLeftColor: hrsColor }}>
                    <div className="er-kpi-lbl">Health Risk Score</div>
                    <div className="er-kpi-val" style={{ color: hrsColor }}>{hrs} / 100</div>
                </div>
                <div className="er-kpi-card">
                    <div className="er-kpi-lbl">Risk Band</div>
                    <div className="er-kpi-val">{risk_band}</div>
                </div>
                <div className="er-kpi-card">
                    <div className="er-kpi-lbl">Composite Score</div>
                    <div className="er-kpi-val">{composite_score.toFixed(3)}</div>
                </div>
                <div className="er-kpi-card">
                    <div className="er-kpi-lbl">Confidence</div>
                    <div className="er-kpi-val">{confidence_level}</div>
                </div>
                {latency != null && (
                    <div className="er-kpi-card">
                        <div className="er-kpi-lbl">Latency</div>
                        <div className="er-kpi-val">{latency.toFixed(1)}s</div>
                    </div>
                )}
            </div>

            {/* Generated Answer */}
            <div className="er-section">
                <div className="er-section-title">🤖 Generated Answer</div>
                <div className="er-answer-box">{generated_answer}</div>
            </div>

            {/* Module Breakdown */}
            <div className="er-section">
                <div className="er-section-title">📊 Module Breakdown</div>
                <div className="er-modules-grid">
                    <ScoreBar label="Faithfulness" score={mods.faithfulness?.score} error={mods.faithfulness?.error} />
                    <ScoreBar label="Entity Verifier" score={mods.entity_verifier?.score} error={mods.entity_verifier?.error} />
                    <ScoreBar label="Source Credibility" score={mods.source_credibility?.score} error={mods.source_credibility?.error} />
                    <ScoreBar label="Contradiction" score={mods.contradiction?.score} error={mods.contradiction?.error} />
                    {mods.ragas && <ScoreBar label="RAGAS" score={mods.ragas?.score} error={mods.ragas?.error} />}
                </div>
            </div>

            {/* Deep Dive Tabs */}
            <div className="er-section">
                <div className="er-section-title">🔍 Deep Dive</div>
                <div className="er-tabs">
                    {TABS.map((t) => (
                        <button key={t.id} className={`er-tab ${activeTab === t.id ? 'active' : ''}`} onClick={() => setActiveTab(t.id)}>
                            {t.label}
                        </button>
                    ))}
                </div>

                <div className="er-tab-content">
                    {/* Claims & Faithfulness */}
                    {activeTab === 'claims' && (() => {
                        const claims = mods.faithfulness?.details?.claims || [];
                        if (!claims.length) return <p className="er-empty">No claims extracted from answer.</p>;
                        return claims.map((cl, i) => {
                            const status = cl.status || 'UNKNOWN';
                            const cls = status === 'ENTAILED' ? 'er-pill-green' : status === 'CONTRADICTED' ? 'er-pill-red' : 'er-pill-gray';
                            return (
                                <div key={i} className="er-claim-row">
                                    <div className="er-claim-head">
                                        <span className="er-claim-num">#{i + 1}</span>
                                        <span className={`er-pill ${cls}`}>{status}</span>
                                        <span className="er-claim-nli">NLI: {cl.nli_score?.toFixed(3) ?? '-'}</span>
                                    </div>
                                    <div className="er-claim-text">"{cl.claim}"</div>
                                    {cl.best_chunk_id && <div className="er-claim-chunk">Best chunk: {cl.best_chunk_id}</div>}
                                </div>
                            );
                        });
                    })()}

                    {/* Entities */}
                    {activeTab === 'entities' && (() => {
                        const entities = mods.entity_verifier?.details?.entities || [];
                        if (!entities.length) return <p className="er-empty">No medical entities found in answer.</p>;
                        return (
                            <div className="er-table-wrap">
                                <table className="er-table">
                                    <thead><tr><th>Entity</th><th>Type</th><th>Status</th><th>Context Value</th><th>RxCUI</th></tr></thead>
                                    <tbody>
                                        {entities.map((e, i) => (
                                            <tr key={i}>
                                                <td>{e.entity}</td>
                                                <td><span className="er-pill er-pill-gray">{e.type}</span></td>
                                                <td><span className={`er-pill ${e.status === 'VERIFIED' ? 'er-pill-green' : e.status === 'NOT_FOUND' ? 'er-pill-red' : 'er-pill-gray'}`}>{e.status}</span></td>
                                                <td>{e.context_value ?? '-'}</td>
                                                <td className="er-mono">{e.rxcui ?? '-'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        );
                    })()}

                    {/* Contradictions */}
                    {activeTab === 'contradictions' && (() => {
                        const pairs = mods.contradiction?.details?.pairs || [];
                        const flagged = pairs.filter((p) => p.flagged);
                        if (!pairs.length) return <p className="er-empty">No contradiction pairs analyzed.</p>;
                        if (!flagged.length) return (
                            <div className="er-success-banner">
                                ✓ Checked {pairs.length} sentence pairs — zero contradictions found!
                            </div>
                        );
                        return (
                            <>
                                <div className="er-warn-banner">Found {flagged.length} potential contradictions.</div>
                                {flagged.map((p, i) => (
                                    <div key={i} className="er-contra-row">
                                        <div className="er-contra-label">Answer Sentence:</div>
                                        <div className="er-contra-text">{p.sentence_a}</div>
                                        <div className="er-contra-label">Context Sentence:</div>
                                        <div className="er-contra-text">{p.sentence_b}</div>
                                        <div className="er-contra-score">Contradiction Score: {p.contradiction_score?.toFixed(3)}</div>
                                    </div>
                                ))}
                            </>
                        );
                    })()}

                    {/* Sources */}
                    {activeTab === 'sources' && (() => {
                        const chunks = retrieved_chunks || [];
                        const srcDetails = mods.source_credibility?.details?.chunks || [];
                        const tierDb = Object.fromEntries(srcDetails.map((c) => [c.chunk_id, c]));
                        if (!chunks.length) return <p className="er-empty">No retrieved sources.</p>;
                        return chunks.map((ck, i) => {
                            const tier = tierDb[ck.chunk_id] || {};
                            return (
                                <details key={i} className="er-source-box">
                                    <summary className="er-source-summary">
                                        Source {i + 1} &nbsp;|&nbsp; Tier {tier.tier ?? '?'} ({tier.tier_type ?? 'unknown'}) &nbsp;|&nbsp; FAISS={ck.similarity_score?.toFixed(3) ?? '-'}
                                    </summary>
                                    <div className="er-source-body">
                                        <div><strong>Title:</strong> {ck.title || '—'}</div>
                                        <div><strong>Type:</strong> {ck.pub_type || '—'} | <strong>Year:</strong> {ck.pub_year || '—'}</div>
                                        <div className="er-source-text">{ck.text}</div>
                                    </div>
                                </details>
                            );
                        });
                    })()}

                    {/* Raw JSON */}
                    {activeTab === 'raw' && (
                        <pre className="er-raw-json">{JSON.stringify(result, null, 2)}</pre>
                    )}
                </div>
            </div>
        </div>
    );
};

export default EvalResults;
