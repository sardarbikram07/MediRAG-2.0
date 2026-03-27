import React, { useState, useEffect } from 'react';
import { loadLLMSettings, saveLLMSettings, checkHealth } from '../services/api';
import './LLMSettings.css';

const LLMSettings = ({ onChange }) => {
    const [settings, setSettings] = useState(loadLLMSettings());
    const [healthStatus, setHealthStatus] = useState(null); // null | { status, ollama_available }
    const [checking, setChecking] = useState(false);

    useEffect(() => {
        saveLLMSettings(settings);
        onChange?.(settings);
    }, [settings]);

    const update = (key, value) => {
        setSettings((prev) => ({ ...prev, [key]: value }));
    };

    const pingHealth = async () => {
        setChecking(true);
        try {
            const h = await checkHealth();
            setHealthStatus(h);
        } catch {
            setHealthStatus({ status: 'error', ollama_available: false });
        } finally {
            setChecking(false);
        }
    };

    return (
        <div className="llm-settings">
            <div className="llm-settings-title">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M16.24 7.76a6 6 0 0 1 0 8.49M4.93 4.93a10 10 0 0 0 0 14.14M7.76 7.76a6 6 0 0 0 0 8.49"/></svg>
                LLM Settings
            </div>

            {/* Provider */}
            <div className="llm-field">
                <label className="llm-label">PROVIDER</label>
                <select 
                    className="llm-select" 
                    value={settings.provider} 
                    onChange={(e) => update('provider', e.target.value)}
                >
                    <option value="gemini">✦ Gemini (Google)</option>
                    <option value="claude">🛡️ Claude (Anthropic)</option>
                    <option value="chatgpt">🤖 ChatGPT (OpenAI)</option>
                    <option value="ollama">⚙ Ollama (Local)</option>
                    <option value="custom">🌐 Custom (Universal API)</option>
                </select>
            </div>

            {settings.provider === 'gemini' && (
                <>
                    <div className="llm-field">
                        <label className="llm-label">GEMINI API KEY</label>
                        <input
                            type="password"
                            className="llm-input"
                            placeholder="AIzaSy..."
                            value={settings.api_key}
                            onChange={(e) => update('api_key', e.target.value)}
                        />
                    </div>
                    <div className="llm-field">
                        <label className="llm-label">MODEL</label>
                        <select className="llm-select" value={settings.llm_model} onChange={(e) => update('llm_model', e.target.value)}>
                            <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
                            <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                            <option value="gemini-1.5-flash">gemini-1.5-flash</option>
                            <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                        </select>
                    </div>
                </>
            )}

            {settings.provider === 'claude' && (
                <>
                    <div className="llm-field">
                        <label className="llm-label">ANTHROPIC API KEY</label>
                        <input
                            type="password"
                            className="llm-input"
                            placeholder="sk-ant-..."
                            value={settings.claude_key}
                            onChange={(e) => update('claude_key', e.target.value)}
                        />
                    </div>
                    <div className="llm-field">
                        <label className="llm-label">MODEL</label>
                        <input
                            type="text"
                            className="llm-input"
                            value={settings.claude_model}
                            onChange={(e) => update('claude_model', e.target.value)}
                        />
                    </div>
                </>
            )}

            {settings.provider === 'chatgpt' && (
                <>
                    <div className="llm-field">
                        <label className="llm-label">OPENAI API KEY</label>
                        <input
                            type="password"
                            className="llm-input"
                            placeholder="sk-..."
                            value={settings.gpt_key}
                            onChange={(e) => update('gpt_key', e.target.value)}
                        />
                    </div>
                    <div className="llm-field">
                        <label className="llm-label">MODEL</label>
                        <input
                            type="text"
                            className="llm-input"
                            value={settings.gpt_model}
                            onChange={(e) => update('gpt_model', e.target.value)}
                        />
                    </div>
                </>
            )}

            {settings.provider === 'custom' && (
                <>
                    <div className="llm-field">
                        <label className="llm-label">CUSTOM API URL</label>
                        <input
                            type="text"
                            className="llm-input"
                            placeholder="https://your-api.com/v1"
                            value={settings.custom_url}
                            onChange={(e) => update('custom_url', e.target.value)}
                        />
                    </div>
                    <div className="llm-field">
                        <label className="llm-label">API KEY</label>
                        <input
                            type="password"
                            className="llm-input"
                            placeholder="API-Key"
                            value={settings.custom_key}
                            onChange={(e) => update('custom_key', e.target.value)}
                        />
                    </div>
                    <div className="llm-field">
                        <label className="llm-label">MODEL NAME</label>
                        <input
                            type="text"
                            className="llm-input"
                            placeholder="custom-model-id"
                            value={settings.custom_model}
                            onChange={(e) => update('custom_model', e.target.value)}
                        />
                    </div>
                </>
            )}

            {settings.provider === 'ollama' && (
                <>
                    <div className="llm-field">
                        <label className="llm-label">OLLAMA BASE URL</label>
                        <input
                            type="text"
                            className="llm-input"
                            placeholder="http://localhost:11434"
                            value={settings.ollama_url}
                            onChange={(e) => update('ollama_url', e.target.value)}
                        />
                    </div>
                    <div className="llm-field">
                        <label className="llm-label">MODEL</label>
                        <input
                            type="text"
                            className="llm-input"
                            placeholder="mistral"
                            value={settings.ollama_model}
                            onChange={(e) => update('ollama_model', e.target.value)}
                        />
                    </div>
                </>
            )}

            <div className="llm-divider" />

            {/* Retrieval */}
            <div className="llm-settings-title" style={{ marginBottom: '12px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                Retrieval
            </div>

            <div className="llm-field">
                <label className="llm-label">TOP-K CHUNKS: {settings.top_k}</label>
                <input
                    type="range" min="1" max="10" step="1"
                    className="llm-range"
                    value={settings.top_k}
                    onChange={(e) => update('top_k', Number(e.target.value))}
                />
            </div>

            <div className="llm-field">
                <label className="llm-toggle-row">
                    <input
                        type="checkbox"
                        checked={settings.run_ragas}
                        onChange={(e) => update('run_ragas', e.target.checked)}
                    />
                    <span>Run RAGAS (slower)</span>
                </label>
            </div>

            <div className="llm-divider" />

            {/* Health */}
            <button className="llm-health-btn" onClick={pingHealth} disabled={checking}>
                {checking ? '…' : '🩺'} {checking ? 'Checking...' : 'Check Backend Health'}
            </button>

            {healthStatus && (
                <div className={`llm-health-badge ${healthStatus.status === 'ok' ? 'ok' : 'err'}`}>
                    {healthStatus.status === 'ok' ? '✓ Backend online' : '✗ Backend offline'}
                    {healthStatus.status === 'ok' && (
                        <span style={{ opacity: 0.6, marginLeft: 6 }}>
                            Ollama: {healthStatus.ollama_available ? 'ready' : 'unavailable'}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
};

export default LLMSettings;
