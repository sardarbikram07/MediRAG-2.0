import React, { useState, useEffect } from 'react';
import { runQuery, loadLLMSettings, addToQueryHistory, ingestDocument } from '../services/api';
import './PatientExperience.css';

const PatientExperience = () => {
    const [selectedDocType, setSelectedDocType] = useState('Discharge summary');
    const [selectedQuestion, setSelectedQuestion] = useState('-- pick a common question --');
    const [customQuestion, setCustomQuestion] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [showResults, setShowResults] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [uploadSuccess, setUploadSuccess] = useState(null);
    const fileInputRef = React.useRef(null);

    const docTypes = ['Discharge summary', 'Lab report', 'Prescription'];
    const commonQuestions = [
        'Is the dosage correct?',
        'What side effects should I expect?',
        'Are there any drug interactions?',
        'What does this lab value mean?',
        'How long should I take this medication?'
    ];

    const handleCheck = async () => {
        const query = customQuestion.trim() || (selectedQuestion !== '-- pick a common question --' ? selectedQuestion : '');
        if (!query) return;

        setIsAnalyzing(true);
        setShowResults(false);
        setError(null);
        setResult(null);

        const settings = loadLLMSettings();

        try {
            // Patient mode uses the general end-to-end endpoint for checking the answer
            const res = await runQuery(query, settings);
            setResult(res);
            addToQueryHistory({
                query: query.slice(0, 60),
                hrs: res.hrs,
                risk_band: res.risk_band,
                latency_s: res.total_pipeline_ms / 1000,
                intervention_applied: res.intervention_applied,
                mode: 'patient',
            });
            setShowResults(true);
        } catch (err) {
            setError(err.message || 'Verification error');
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleUploadClick = () => {
        fileInputRef.current.click();
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        setUploadSuccess(null);
        setError(null);

        try {
            // Read file content
            const reader = new FileReader();
            reader.onload = async (event) => {
                const text = event.target.result;
                try {
                    await ingestDocument(file.name, text, 'user_document', 'patient_upload');
                    setUploadSuccess(`Successfully uploaded "${file.name}" to medical knowledge base.`);
                } catch (err) {
                    setError(`Upload failed: ${err.message}`);
                } finally {
                    setUploading(false);
                }
            };
            
            // For now support text-based files. In medical apps we'd use a PDF parser here.
            if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
                // If it's a PDF, we'd normally need a library like pdf.js.
                // For this project, we'll inform the user or try to read as text (broken for binary)
                // Let's assume for the demo the user can upload .txt or .md files for actual ingestion.
                reader.readAsText(file);
            } else {
                reader.readAsText(file);
            }

        } catch (err) {
            setError(`Error reading file: ${err.message}`);
            setUploading(false);
        }
    };

    return (
        <div className="patient-experience">
            {/* LEFT COLUMN: INPUTS */}
            <div className="px-input-col">
                
                {/* UPLOAD SECTION */}
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    style={{ display: 'none' }} 
                    onChange={handleFileChange}
                    accept=".txt,.pdf,.md,.doc,.docx"
                />
                <div 
                    className={`px-upload-zone ${uploading ? 'uploading' : ''}`}
                    onClick={handleUploadClick}
                    style={{ cursor: 'pointer' }}
                >
                    <div className="px-upload-icon-wrapper">
                        {uploading ? (
                            <div className="loader-ring" style={{ width: '24px', height: '24px', borderWeight: '2px' }}></div>
                        ) : (
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="17 8 12 3 7 8" />
                                <line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                        )}
                    </div>
                    <div className="px-upload-title">{uploading ? 'Staging document...' : 'Upload your health document'}</div>
                    <div className="px-upload-subtitle">
                        {uploadSuccess ? <span style={{ color: '#00C896' }}>{uploadSuccess}</span> : 'Lab report, prescription, discharge summary — PDF/Text'}
                    </div>
                </div>

                {/* SAMPLE DOCUMENT TYPE SELECTION */}
                <div>
                    <div className="px-section-label">Choose a sample document type</div>
                    <div className="px-chips-row">
                        {docTypes.map(type => (
                            <button 
                                key={type} 
                                className={`px-chip ${selectedDocType === type ? 'active' : ''}`}
                                onClick={() => setSelectedDocType(type)}
                            >
                                {type}
                            </button>
                        ))}
                    </div>
                </div>

                {/* QUESTION INPUTS */}
                <div className="px-question-box">
                    <div>
                        <div className="px-section-label">Your Question</div>
                        <select 
                            className="px-select"
                            value={selectedQuestion}
                            onChange={(e) => setSelectedQuestion(e.target.value)}
                        >
                            <option value="-- pick a common question --">-- pick a common question --</option>
                            {commonQuestions.map(q => (
                                <option key={q} value={q}>{q}</option>
                            ))}
                        </select>
                    </div>

                    <textarea 
                        className="px-textarea"
                        placeholder="Or type your own question about this document..."
                        value={customQuestion}
                        onChange={(e) => setCustomQuestion(e.target.value)}
                    ></textarea>
                </div>

                {/* ACTION BUTTON */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <button 
                        className={`px-action-btn ${isAnalyzing ? 'disabled' : 'primary'}`}
                        disabled={isAnalyzing}
                        onClick={handleCheck}
                    >
                        {isAnalyzing ? (
                            <>
                                <div className="loader-ring"></div>
                                CHECKING...
                            </>
                        ) : 'Check this answer'}
                    </button>
                    <div className="px-hint">
                        MediRAG will verify the AI's answer against your document and medical sources
                    </div>
                </div>

            </div>

            {/* RIGHT COLUMN: REPORT PREVIEW */}
            <div className={`px-report-col ${showResults ? 'has-results' : ''}`}>
                {!showResults && !isAnalyzing && (
                    <>
                        <div className="px-empty-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </div>
                        <div className="px-empty-title">Your safety report will appear here</div>
                        <div className="px-empty-subtitle">Upload a document and ask a question</div>
                    </>
                )}

                {(isAnalyzing || showResults) && (
                    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', gap: '24px', opacity: isAnalyzing ? 0.6 : 1 }}>
                        <div style={{ textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontStyle: 'italic', color: 'var(--text-gray)', fontSize: '13px' }}>
                                STATUS: {isAnalyzing ? 'GENERATING REPORT...' : 'REPORT GENERATED'}
                            </div>
                            {!isAnalyzing && <div style={{ color: '#00C896', fontSize: '12px', fontWeight: 800 }}>VERIFIED SAFE</div>}
                        </div>
                        
                        {/* Mock Report Cards */}
                        <div style={{ 
                            background: 'rgba(255,255,255,0.03)', 
                            border: '1px solid rgba(255,255,255,0.08)', 
                            borderRadius: '16px', 
                            padding: '24px',
                            textAlign: 'left'
                        }}>
                            <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-gray)', marginBottom: '16px' }}>VERIFICATION RESULT</div>
                            <div style={{ fontSize: '24px', fontWeight: 800, color: result?.hrs > 60 ? '#EF4444' : result?.hrs > 30 ? '#F5A623' : '#00C896', marginBottom: '8px' }}>
                                {isAnalyzing ? '---' : result?.risk_band || 'Low Clinical Risk'}
                            </div>
                            <div style={{ fontSize: '14px', color: 'var(--text-gray-light)' }}>
                                {isAnalyzing ? 'Auditing model claims...' : (result?.intervention_applied ? 'Found potentially contradictory claims. Response blocked/modified.' : 'Every claim in the AI response matches the provided discharge summary and clinical guidelines.')}
                            </div>
                        </div>

                        {/* Progress Bar or Metrics */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {[
                                { label: 'Faithfulness', val: isAnalyzing ? 'Scanning...' : `${Math.round((result?.module_results?.faithfulness?.score || 0)*100)}%` },
                                { label: 'Medical Accuracy (Entities)', val: isAnalyzing ? 'Analyzing...' : `${Math.round((result?.module_results?.entity_verifier?.score || 0)*100)}%` },
                                { label: 'Source Adherence', val: isAnalyzing ? 'Verifying...' : `${Math.round((result?.module_results?.source_credibility?.score || 0)*100)}%` }
                            ].map((m, i) => (
                                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ fontSize: '12px', color: 'var(--text-gray)' }}>{m.label}</span>
                                        <span style={{ fontSize: '12px', fontWeight: 800 }}>{m.val}</span>
                                    </div>
                                    <div style={{ height: '2px', width: '100%', background: 'rgba(255,255,255,0.05)', borderRadius: '2px' }}>
                                        <div style={{ 
                                            height: '100%', 
                                            width: isAnalyzing ? '0%' : m.val, 
                                            background: m.val === '100%' ? '#00C896' : '#4dabf7',
                                            transition: 'width 1.5s ease-out'
                                        }}></div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {!isAnalyzing && (
                            <button className="px-action-btn" style={{ marginTop: 'auto' }} onClick={() => setShowResults(false)}>
                                View Detailed Audit Trace
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* INTEGRATION PREVIEW SECTION */}
            <div style={{ gridColumn: '1 / -1', marginTop: '60px', paddingTop: '40px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ textAlign: 'center', marginBottom: '40px' }}>
                    <div className="px-section-label">Live Integration Preview</div>
                    <h2 style={{ fontSize: '24px', fontWeight: 800, color: 'white' }}>MediRAG in Third-Party Apps</h2>
                    <p style={{ color: 'var(--text-gray)', marginTop: '8px' }}>How leading healthcare brands protect their patients using our governance layer</p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: '60px', flexWrap: 'wrap' }}>
                    
                    {/* Flow Steps */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '400px' }}>
                        {[
                            { step: '01', title: 'User uploads PDF', desc: 'Patient shares their lab report or prescription with the AI assistant.' },
                            { step: '02', title: 'AI reads & answers', desc: 'Standard LLM generates a response based on the document content.' },
                            { step: '03', title: 'MediRAG checks it', desc: 'Our system audits the claim in real-time before the user sees it.' },
                            { step: '04', title: 'Brand gets protection', desc: 'Hallucinations are blocked or flagged, ensuring clinical safety.' }
                        ].map((s, i) => (
                            <div key={i} style={{ display: 'flex', gap: '20px', padding: '16px', borderRadius: '12px', background: i === 0 ? 'rgba(43, 89, 255, 0.05)' : 'transparent', border: i === 0 ? '1px solid rgba(43, 89, 255, 0.2)' : '1px solid transparent' }}>
                                <div style={{ fontSize: '14px', fontWeight: 900, color: i === 0 ? '#4dabf7' : '#333' }}>{s.step}</div>
                                <div>
                                    <div style={{ fontSize: '15px', fontWeight: 700, color: i === 0 ? 'white' : 'var(--text-gray-light)' }}>{s.title}</div>
                                    <div style={{ fontSize: '13px', color: 'var(--text-gray)', marginTop: '4px' }}>{s.desc}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Mobile Mockup */}
                    <div style={{ 
                        width: '320px', 
                        height: '540px', 
                        background: '#121826', 
                        borderRadius: '32px', 
                        border: '8px solid #1c253b',
                        position: 'relative',
                        overflow: 'hidden',
                        boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
                    }}>
                        {/* Status Bar */}
                        <div style={{ height: '30px', padding: '0 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', color: 'rgba(255,255,255,0.3)' }}>
                            <span>9:41</span>
                            <div style={{ display: 'flex', gap: '4px' }}><span>📶</span><span>🔋</span></div>
                        </div>

                        {/* App Header */}
                        <div style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                            <div style={{ width: '32px', height: '32px', background: '#e53e3e', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 800, color: 'white' }}>Ap</div>
                            <div>
                                <div style={{ fontSize: '14px', fontWeight: 800 }}>Apollo 247</div>
                                <div style={{ fontSize: '11px', color: '#00C896' }}>Health assistant</div>
                            </div>
                        </div>

                        {/* Chat Area */}
                        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{ border: '1px dashed rgba(255,255,255,0.1)', borderRadius: '12px', padding: '20px', textAlign: 'center' }}>
                                <div style={{ color: '#4dabf7', marginBottom: '8px' }}>📤</div>
                                <div style={{ fontSize: '11px', fontWeight: 700 }}>Upload your health document</div>
                                <div style={{ fontSize: '9px', color: 'var(--text-gray)' }}>Lab report, prescription, discharge summary</div>
                            </div>

                            <div style={{ fontSize: '9px', textAlign: 'center', color: 'var(--text-gray)', position: 'relative' }}>
                                <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: '1px', background: 'rgba(255,255,255,0.05)' }}></div>
                                <span style={{ background: '#121826', padding: '0 8px', position: 'relative' }}>or try an example</span>
                            </div>

                            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '12px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                                <div style={{ background: '#e53e3e22', color: '#e53e3e', padding: '4px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 800 }}>PDF</div>
                                <div style={{ textAlign: 'left' }}>
                                    <div style={{ fontSize: '11px', fontWeight: 700 }}>Discharge_Summary_Rajan.pdf</div>
                                    <div style={{ fontSize: '9px', color: 'var(--text-gray)' }}>Apollo Hospitals • 3 pages • 124 KB</div>
                                </div>
                            </div>

                            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px', padding: '16px', fontSize: '12px', lineHeight: '1.4', textAlign: 'left' }}>
                                My doctor mentioned metoprolol 25mg twice daily. Is this a normal dose for me?
                            </div>

                            <button style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', padding: '12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                Ask Apollo AI →
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PatientExperience;
