import React, { useState, useEffect, useRef } from 'react';
import { runQuery, loadLLMSettings } from '../services/api';
import './MediChat.css';

const MediChat = () => {
    const [messages, setMessages] = useState([
        { 
            id: 1, 
            role: 'assistant', 
            text: "Hello! I am MediChat, your clinical RAG assistant. Ask me any medical question, and I'll provide a verified answer with a trust score.",
            score: 100,
            risk_band: 'TRUSTED'
        }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isLoading]);

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;

        const userMessage = {
            id: Date.now(),
            role: 'user',
            text: input.trim()
        };

        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        const settings = loadLLMSettings();

        try {
            const res = await runQuery(userMessage.text, settings);
            
            // Trust score is inverted HRS (100 - HRS)
            const trustScore = 100 - res.hrs;

            const assistantMessage = {
                id: Date.now() + 1,
                role: 'assistant',
                text: res.generated_answer,
                score: trustScore,
                risk_band: res.risk_band,
                intervention: res.intervention_applied
            };

            setMessages(prev => [...prev, assistantMessage]);
        } catch (err) {
            const errorMessage = {
                id: Date.now() + 1,
                role: 'assistant',
                text: `Error: ${err.message || 'Failed to connect to backend.'}`,
                score: 0,
                risk_band: 'ERROR'
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    const getScoreClass = (score) => {
        if (score >= 80) return 'score-high';
        if (score >= 50) return 'score-med';
        return 'score-low';
    };

    return (
        <div className="medichat-container">
            <div className="medichat-header">
                <div>
                    <h2 className="medichat-title">MediChat</h2>
                    <span className="medichat-subtitle">Verified Medical RAG Assistant</span>
                </div>
                <div className="res-mode-pill">AI Trainer Mode</div>
            </div>

            <div className="medichat-messages">
                {messages.map((msg) => (
                    <div key={msg.id} className={`message-row ${msg.role}`}>
                        <div className="message-bubble">
                            {msg.role === 'assistant' && msg.score !== undefined && (
                                <div className={`message-score-pill ${getScoreClass(msg.score)}`}>
                                    <span>🛡️ {msg.score}% Verified</span>
                                    <span>•</span>
                                    <span>{msg.risk_band}</span>
                                    {msg.intervention && <span>• ⚡ Patched</span>}
                                </div>
                            )}
                            <div className="message-content">{msg.text}</div>
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="message-row assistant">
                        <div className="message-bubble">
                            <div className="typing-indicator">
                                <div className="typing-dot" />
                                <div className="typing-dot" />
                                <div className="typing-dot" />
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            <div className="medichat-input-area">
                <textarea
                    className="medichat-textarea"
                    placeholder="Ask a medical question..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSend();
                        }
                    }}
                />
                <button 
                    className="medichat-send-btn" 
                    onClick={handleSend}
                    disabled={isLoading || !input.trim()}
                >
                    {isLoading ? '...' : 'SEND'}
                </button>
            </div>
        </div>
    );
};

export default MediChat;
