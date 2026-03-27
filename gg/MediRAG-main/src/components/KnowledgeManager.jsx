import React, { useState, useRef } from 'react';
import { ingestDocument } from '../services/api';
import './KnowledgeManager.css';

const KnowledgeManager = () => {
    const [docTitle, setDocTitle] = useState('');
    const [pubType, setPubType] = useState('clinical_guideline');
    const [file, setFile] = useState(null);
    const [status, setStatus] = useState(null); // null | { type:'success'|'error', msg }
    const [loading, setLoading] = useState(false);
    const fileRef = useRef();

    const handleFile = (e) => {
        const f = e.target.files?.[0] || null;
        setFile(f);
        setStatus(null);
        if (f && !docTitle) setDocTitle(f.name.replace(/\.(pdf|txt)$/i, ''));
    };

    const handleDrop = (e) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f) {
            setFile(f);
            if (!docTitle) setDocTitle(f.name.replace(/\.(pdf|txt)$/i, ''));
        }
    };

    const handleIngest = async () => {
        if (!file) return setStatus({ type: 'error', msg: 'Please select a file first.' });
        if (!docTitle.trim()) return setStatus({ type: 'error', msg: 'Please provide a document name.' });

        setLoading(true);
        setStatus(null);
        try {
            let text = '';
            // Try reading file as plain text (works for .txt; PDFs will decode partially)
            text = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result || '');
                reader.onerror = reject;
                reader.readAsText(file, 'utf-8');
            });

            if (!text || text.trim().length < 20) {
                throw new Error('Could not extract readable text from this file. If it is a scanned PDF, please copy-paste the text into a .txt file and upload that instead.');
            }

            const result = await ingestDocument(docTitle.trim(), text, pubType, file.name);
            setStatus({
                type: 'success',
                msg: `✓ Injected ${result.chunks_added} vectors for "${result.title}" into the knowledge base.`,
            });
            setFile(null);
            setDocTitle('');
            if (fileRef.current) fileRef.current.value = '';
        } catch (err) {
            setStatus({ type: 'error', msg: err.message || 'Ingestion failed.' });
        } finally {
            setLoading(false);
        }
    };

    const PUB_TYPES = [
        { value: 'clinical_guideline', label: 'Clinical Guideline' },
        { value: 'rct', label: 'RCT Paper' },
        { value: 'systematic_review', label: 'Systematic Review' },
        { value: 'case_report', label: 'Case Report' },
        { value: 'other', label: 'Other' },
    ];

    return (
        <div className="km-container">
            <div className="km-header">
                <div className="km-eyebrow">Knowledge Manager</div>
                <h2 className="km-title">Inject Clinical Documents</h2>
                <p className="km-sub">
                    Upload clinical guidelines, RCTs, or any medical document (.txt or .pdf) into the live 
                    FAISS vector index. The AI will immediately begin grounding answers using this knowledge.
                </p>
            </div>

            <div className="km-form-grid">
                {/* Upload Zone */}
                <div
                    className={`km-drop-zone ${file ? 'has-file' : ''}`}
                    onClick={() => fileRef.current?.click()}
                    onDrop={handleDrop}
                    onDragOver={(e) => e.preventDefault()}
                >
                    <input
                        ref={fileRef}
                        type="file"
                        accept=".pdf,.txt"
                        onChange={handleFile}
                        style={{ display: 'none' }}
                    />
                    {file ? (
                        <div className="km-file-info">
                            <div className="km-file-icon">
                                {file.name.endsWith('.pdf') ? '📄' : '📝'}
                            </div>
                            <div className="km-file-name">{file.name}</div>
                            <div className="km-file-size">
                                {(file.size / 1024).toFixed(1)} KB
                            </div>
                            <button
                                className="km-file-remove"
                                onClick={(e) => { e.stopPropagation(); setFile(null); setStatus(null); if (fileRef.current) fileRef.current.value = ''; }}
                            >Remove</button>
                        </div>
                    ) : (
                        <div className="km-drop-prompt">
                            <div className="km-drop-icon">
                                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                    <polyline points="17 8 12 3 7 8"/>
                                    <line x1="12" y1="3" x2="12" y2="15"/>
                                </svg>
                            </div>
                            <div className="km-drop-title">Drop file or click to browse</div>
                            <div className="km-drop-sub">PDF or TXT — max 10 MB</div>
                        </div>
                    )}
                </div>

                {/* Fields */}
                <div className="km-fields">
                    <div className="km-field">
                        <label className="km-label">DOCUMENT NAME</label>
                        <input
                            type="text"
                            className="km-input"
                            placeholder="e.g. 2026 ICU Sepsis Guidelines"
                            value={docTitle}
                            onChange={(e) => setDocTitle(e.target.value)}
                        />
                    </div>

                    <div className="km-field">
                        <label className="km-label">PUBLICATION TYPE</label>
                        <select className="km-input km-select" value={pubType} onChange={(e) => setPubType(e.target.value)}>
                            {PUB_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>{t.label}</option>
                            ))}
                        </select>
                    </div>

                    <button
                        className={`km-inject-btn ${loading ? 'loading' : ''}`}
                        onClick={handleIngest}
                        disabled={loading || !file}
                    >
                        {loading ? (
                            <><span className="km-spinner" />Vectorizing &amp; Injecting...</>
                        ) : (
                            <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12l7 7 7-7"/></svg>Inject into Knowledge Base</>
                        )}
                    </button>

                    {status && (
                        <div className={`km-status ${status.type}`}>
                            {status.msg}
                        </div>
                    )}
                </div>
            </div>

            {/* Info Cards */}
            <div className="km-info-row">
                {[
                    { icon: '⚡', title: 'Real-time Injection', desc: 'Documents are chunked, embedded via BioBERT, and added to the live FAISS index instantly.' },
                    { icon: '🔒', title: 'Thread-Safe Writes', desc: 'Atomic disk writes prevent index corruption during concurrent ingestion.' },
                    { icon: '📊', title: 'Immediate Grounding', desc: 'The next /query call will retrieve and use chunks from your new document.' },
                ].map((card, i) => (
                    <div key={i} className="km-info-card">
                        <div className="km-info-icon">{card.icon}</div>
                        <div className="km-info-title">{card.title}</div>
                        <div className="km-info-desc">{card.desc}</div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default KnowledgeManager;
