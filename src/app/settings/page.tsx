'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Settings, Save, RefreshCcw, Monitor, Shield, Info, ChevronRight, FileCode, Package, Code, Sparkles, Loader2, History, Plus, Trash2, X, Check } from 'lucide-react';
import Link from 'next/link';

interface Skill {
    name: string;
    version: string;
    description: string;
    content: string;
    isSuperClaude: boolean;
    dependencies: string[];
}

interface SystemInfo {
    cwd: string;
    platform: string;
    nodeVersion: string;
}

export default function SettingsPage() {
    const [sysInfo, setSysInfo] = useState<SystemInfo>({ cwd: '', platform: '', nodeVersion: '' });
    const [skills, setSkills] = useState<Skill[]>([]);
    const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Editing State
    const [isEditing, setIsEditing] = useState(false);
    const [editedContent, setEditedContent] = useState('');
    const [saving, setSaving] = useState(false);

    // Creation State
    const [isCreating, setIsCreating] = useState(false);
    const [newSkillName, setNewSkillName] = useState('');

    // AI Analysis states
    const [analyses, setAnalyses] = useState<Record<string, string>>({});
    const [analyzing, setAnalyzing] = useState(false);
    const [checkingCache, setCheckingCache] = useState(false);

    // Auto-polling state
    const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true);
    const REFRESH_INTERVAL = 10000; // 10 seconds

    useEffect(() => {
        fetchData();
    }, []);

    // Proactive Cache Check when skill is selected
    useEffect(() => {
        if (selectedSkill && !isEditing) {
            checkAnalysisCache(selectedSkill);
        }
    }, [selectedSkill, isEditing]);

    // Auto-polling effect
    useEffect(() => {
        if (!autoRefreshEnabled || isEditing || isCreating) return;

        const intervalId = setInterval(() => {
            fetchSkillsOnly();
        }, REFRESH_INTERVAL);

        return () => clearInterval(intervalId);
    }, [autoRefreshEnabled, isEditing, isCreating]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [infoRes, skillsRes] = await Promise.all([
                fetch('/api/system/info'),
                fetch('/api/skills')
            ]);

            if (!infoRes.ok || !skillsRes.ok) throw new Error('데이터를 불러오는 데 실패했습니다.');

            const infoData = await infoRes.json();
            const skillsData = await skillsRes.json();

            setSysInfo(infoData);
            setSkills(skillsData);

            // Re-select or select first
            if (skillsData.length > 0) {
                if (selectedSkill) {
                    const stillExists = skillsData.find((s: Skill) => s.name === selectedSkill.name);
                    if (stillExists) setSelectedSkill(stillExists);
                    else setSelectedSkill(skillsData[0]);
                } else {
                    setSelectedSkill(skillsData[0]);
                }
            }
            setError(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.');
        } finally {
            setLoading(false);
        }
    };

    const fetchSkillsOnly = async () => {
        try {
            const res = await fetch('/api/skills');
            if (res.ok) {
                const data = await res.json();
                setSkills(data);

                // Keep selected skill in sync if its content changed via polling
                if (selectedSkill) {
                    const matched = data.find((s: Skill) => s.name === selectedSkill.name);
                    if (matched && matched.content !== selectedSkill.content) {
                        setSelectedSkill(matched);
                    } else if (!matched && data.length > 0) {
                        setSelectedSkill(data[0]);
                    }
                }
            }
        } catch (err) {
            console.error('Polling failed:', err);
        }
    };

    const checkAnalysisCache = async (skill: Skill) => {
        setCheckingCache(true);
        try {
            const res = await fetch('/api/skills/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ skillName: skill.name, content: skill.content, checkOnly: true })
            });

            if (res.ok) {
                const data = await res.json();
                if (data.cached) {
                    setAnalyses(prev => ({ ...prev, [skill.name]: data.summary }));
                } else if (!data.cached) {
                    setAnalyses(prev => {
                        const next = { ...prev };
                        delete next[skill.name];
                        return next;
                    });
                }
            }
        } catch (err) {
            console.error('Cache check failed:', err);
        } finally {
            setCheckingCache(false);
        }
    };

    const handleEditStart = () => {
        if (selectedSkill) {
            setEditedContent(selectedSkill.content);
            setIsEditing(true);
        }
    };

    const handleSave = async () => {
        if (!selectedSkill) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/skills/${selectedSkill.name}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content: editedContent })
            });
            if (!res.ok) throw new Error('저장에 실패했습니다.');

            setIsEditing(false);
            await fetchSkillsOnly();
        } catch (err) {
            alert(err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (e: React.MouseEvent, skillName: string) => {
        e.stopPropagation();
        if (!window.confirm(`"${skillName}" 스킬을 삭제하시겠습니까?`)) return;

        try {
            const res = await fetch(`/api/skills/${skillName}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('삭제에 실패했습니다.');
            await fetchSkillsOnly();
        } catch (err) {
            alert(err instanceof Error ? err.message : '삭제 중 오류가 발생했습니다.');
        }
    };

    const handleCreate = async () => {
        if (!newSkillName.trim()) return;
        setSaving(true);
        try {
            const res = await fetch('/api/skills', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newSkillName.trim(),
                    content: `# Skill: ${newSkillName.trim()}\nDescription: New skill created via UI\n\n- Add instructions here.`
                })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || '생성에 실패했습니다.');
            }

            setNewSkillName('');
            setIsCreating(false);
            await fetchSkillsOnly();
        } catch (err) {
            alert(err instanceof Error ? err.message : '생성 중 오류가 발생했습니다.');
        } finally {
            setSaving(false);
        }
    };

    const handleAnalyzeSkill = async (skill: Skill) => {
        if (analyzing) return;
        setAnalyzing(true);
        try {
            const res = await fetch('/api/skills/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ skillName: skill.name, content: skill.content, checkOnly: false })
            });
            if (!res.ok) throw new Error('AI 분석 실패');
            const data = await res.json();
            setAnalyses(prev => ({ ...prev, [skill.name]: data.summary }));
        } catch (err) {
            alert('AI 분석 중 오류가 발생했습니다.');
        } finally {
            setAnalyzing(false);
        }
    };

    return (
        <div className="settings-page animate-fade-in">
            <header className="page-header">
                <div className="title-area">
                    <h1>Settings</h1>
                    <ul className="breadcrumb">
                        <li><Link href="/">Dashboard</Link></li>
                        <li className="active">Settings</li>
                    </ul>
                </div>
            </header>

            {error && (
                <div className="error-banner" role="alert">
                    <Info size={18} />
                    <span>{error}</span>
                </div>
            )}

            <div className="settings-layout">
                <div className="settings-main">
                    <section className="settings-section">
                        <div className="section-header">
                            <Monitor size={20} />
                            <h2>시스템 구성</h2>
                        </div>
                        <div className="field-group">
                            <label>에이전트 엔진</label>
                            <div className="engine-status-badge">
                                <Shield size={14} className="success-icon" />
                                <span>Claude CLI (Claude Code) v2.0.67</span>
                            </div>
                            <p className="field-hint">시스템이 터미널의 실시간 Claude 환경과 연동되어 작동 중입니다.</p>
                        </div>
                        <div className="field-group">
                            <label htmlFor="workspace-path">워크스페이스 경로</label>
                            <div className="read-only-input">
                                <input
                                    id="workspace-path"
                                    type="text"
                                    value={sysInfo.cwd || '로딩 중...'}
                                    readOnly
                                />
                            </div>
                        </div>
                    </section>

                    <section className="settings-section">
                        <div className="section-header">
                            <Package size={20} />
                            <h2>스킬 익스플로러 (Skill Explorer)</h2>
                            <div className="header-controls">
                                <button className={`polling-indicator ${autoRefreshEnabled ? 'active' : ''}`} onClick={() => setAutoRefreshEnabled(!autoRefreshEnabled)} title="자동 동기화 토글">
                                    <RefreshCcw size={12} className={autoRefreshEnabled && !loading ? 'spinning' : ''} />
                                    <span>Sync {autoRefreshEnabled ? 'ON' : 'OFF'}</span>
                                </button>
                                <button className="icon-btn-text" onClick={fetchData} title="강제 새로고침">
                                    <RefreshCcw size={14} />
                                </button>
                            </div>
                        </div>

                        <div className="skill-explorer">
                            <div className="skill-sidebar">
                                <div className="sidebar-header">
                                    <button className="primary-action-btn sm" onClick={() => setIsCreating(true)}>
                                        <Plus size={14} /> 새 스킬추가
                                    </button>
                                </div>
                                <div className="skill-list">
                                    {isCreating && (
                                        <div className="skill-item-creating">
                                            <input
                                                autoFocus
                                                placeholder="파일명(확장자 제외)"
                                                value={newSkillName}
                                                onChange={(e) => setNewSkillName(e.target.value)}
                                                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                                            />
                                            <div className="item-actions">
                                                <button onClick={handleCreate} disabled={saving}><Check size={14} /></button>
                                                <button onClick={() => { setIsCreating(false); setNewSkillName(''); }}><X size={14} /></button>
                                            </div>
                                        </div>
                                    )}
                                    {skills.map(skill => (
                                        <div
                                            key={skill.name}
                                            className={`skill-item ${selectedSkill?.name === skill.name ? 'active' : ''}`}
                                            onClick={() => { setSelectedSkill(skill); setIsEditing(false); }}
                                        >
                                            <div className="skill-item-info">
                                                <span className="skill-name">{skill.name}</span>
                                                <span className="skill-version">v{skill.version}</span>
                                            </div>
                                            <div className="skill-item-tools">
                                                <button className="delete-btn" onClick={(e) => handleDelete(e, skill.name)}>
                                                    <Trash2 size={12} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    {skills.length === 0 && !loading && !isCreating && <p className="empty-msg">로드된 스킬이 없습니다.</p>}
                                </div>
                            </div>

                            <div className="skill-detail">
                                {selectedSkill ? (
                                    <div className="skill-content">
                                        <div className="content-header">
                                            <div className="header-top">
                                                <div className="badge-row">
                                                    {selectedSkill.isSuperClaude && <span className="super-badge">SuperClaude</span>}
                                                    <span className="version-tag">Version {selectedSkill.version}</span>
                                                </div>
                                                <div className="action-row">
                                                    {!isEditing ? (
                                                        <button className="secondary-btn sm" onClick={handleEditStart}>
                                                            <Code size={14} /> 편집하기
                                                        </button>
                                                    ) : (
                                                        <div className="action-group">
                                                            <button className="ghost-btn sm" onClick={() => setIsEditing(false)}>취소</button>
                                                            <button className="primary-action-btn sm" onClick={handleSave} disabled={saving}>
                                                                {saving ? <Loader2 size={14} className="spinning" /> : <Save size={14} />} 저장하기
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <h3>{selectedSkill.name}</h3>
                                            <p className="desc">{selectedSkill.description}</p>
                                        </div>

                                        <div className="content-body">
                                            {/* AI Analysis Section - Hidden while editing to focus */}
                                            {!isEditing && (
                                                <div className="ai-analysis-container">
                                                    <div className="section-label">
                                                        <Sparkles size={14} className="sparkle-icon" />
                                                        <span>AI 스킬 한글 요약</span>
                                                        {analyses[selectedSkill.name] && (
                                                            <span className="cache-indicator">
                                                                <History size={10} /> 지침 요약됨
                                                            </span>
                                                        )}
                                                        {!analyses[selectedSkill.name] && !analyzing && !checkingCache && (
                                                            <button className="analyze-action-btn" onClick={() => handleAnalyzeSkill(selectedSkill)}>분석 시작</button>
                                                        )}
                                                    </div>

                                                    {analyzing ? (
                                                        <div className="analysis-loading">
                                                            <Loader2 size={24} className="spinning" />
                                                            <p>분석 중...</p>
                                                        </div>
                                                    ) : checkingCache ? (
                                                        <div className="analysis-loading small">
                                                            <Loader2 size={14} className="spinning" />
                                                        </div>
                                                    ) : analyses[selectedSkill.name] ? (
                                                        <div className="analysis-result animate-slide-down">
                                                            <div className="result-text">
                                                                {analyses[selectedSkill.name].split('\n').map((line, i) => (
                                                                    <p key={i}>{line}</p>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="analysis-placeholder">
                                                            <p>아직 분석되지 않은 스킬입니다. AI 요약을 시작해 보세요.</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            <div className="editor-section">
                                                <div className="section-label">
                                                    <Code size={14} />
                                                    <span>Markdown Content {isEditing ? '(Editing Mode)' : ''}</span>
                                                </div>
                                                {isEditing ? (
                                                    <div className="editor-container">
                                                        <textarea
                                                            value={editedContent}
                                                            onChange={(e) => setEditedContent(e.target.value)}
                                                            placeholder="스킬 지침을 입력하세요..."
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="code-viewer">
                                                        <pre><code>{selectedSkill.content}</code></pre>
                                                    </div>
                                                )}
                                            </div>

                                            {selectedSkill.dependencies.length > 0 && !isEditing && (
                                                <div className="dependencies-section">
                                                    <div className="section-label">의존성</div>
                                                    <div className="dep-tags">
                                                        {selectedSkill.dependencies.map(dep => (
                                                            <span key={dep} className="dep-tag">{dep}</span>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="no-selection">
                                        <FileCode size={48} />
                                        <p>스킬을 선택하거나 새로 만드세요.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>
                </div>

                <aside className="settings-sidebar-outer">
                    <div className="info-card">
                        <h3>시스템 정보</h3>
                        <div className="info-list">
                            <div className="info-item">
                                <span className="label">OS Platform</span>
                                <span className="value">{sysInfo.platform || '...'}</span>
                            </div>
                            <div className="info-item">
                                <span className="label">Node.js Version</span>
                                <span className="value">{sysInfo.nodeVersion || '...'}</span>
                            </div>
                        </div>
                    </div>
                </aside>
            </div>

            <style jsx>{`
                .settings-page { max-width: 1200px; margin: 0 auto; }
                
                .page-header { 
                    padding: 20px 0 30px; 
                    margin-bottom: 24px;
                    border-bottom: 1px solid var(--border-color);
                }
                .title-area h1 { font-size: 32px; font-weight: 700; margin-bottom: 12px; }
                .breadcrumb { list-style: none; display: flex; gap: 8px; font-size: 13px; color: var(--text-secondary); }
                .breadcrumb li a { color: inherit; text-decoration: none; }
                .breadcrumb li:not(:last-child)::after { content: '/'; margin-left: 8px; }
                .breadcrumb li.active { color: var(--accent-color); font-weight: 500; }

                .settings-layout { display: grid; grid-template-columns: 1fr 280px; gap: 40px; }

                .settings-section { 
                    background: white; border: 1px solid var(--border-color); border-radius: 4px;
                    padding: 32px; margin-bottom: 24px;
                }
                
                .section-header { display: flex; align-items: center; gap: 12px; margin-bottom: 32px; }
                .section-header h2 { font-size: 18px; font-weight: 600; color: var(--text-primary); flex: 1; }
                .header-controls { display: flex; gap: 12px; align-items: center; }

                .polling-indicator { 
                    display: flex; align-items: center; gap: 6px; background: #ebecf0; 
                    border: none; padding: 4px 10px; border-radius: 12px; font-size: 10px; 
                    font-weight: 700; cursor: pointer; color: #42526e; transition: all 0.2s;
                }
                .polling-indicator.active { background: #e3fcef; color: #006644; }

                .field-group { margin-bottom: 20px; }
                .field-group label { display: block; font-size: 13px; font-weight: 600; color: #6b778c; margin-bottom: 8px; }
                
                .engine-status-badge { 
                    display: inline-flex; align-items: center; gap: 8px; background: #f4f5f7;
                    padding: 6px 12px; border-radius: 4px; font-size: 13px; font-weight: 600;
                }
                .success-icon { color: #36b37e; }

                .read-only-input input {
                    width: 100%; background: #fafbfc; border: 1px solid var(--border-color);
                    border-radius: 4px; padding: 10px 14px; font-size: 13px; color: var(--text-secondary);
                    font-family: monospace;
                }

                /* Skill Explorer IDE-style */
                .skill-explorer { 
                    display: grid; grid-template-columns: 260px 1fr; border: 1px solid var(--border-color); 
                    border-radius: 4px; min-height: 500px; height: 75vh; overflow: hidden;
                    background: white;
                }
                
                .skill-sidebar { border-right: 1px solid var(--border-color); display: flex; flex-direction: column; background: #fdfdfe; }
                .sidebar-header { padding: 12px; border-bottom: 1px solid var(--border-color); }
                
                .skill-list { overflow-y: auto; flex: 1; }
                .skill-item { 
                    padding: 12px 16px; border-bottom: 1px solid rgba(9, 30, 66, 0.05); cursor: pointer;
                    display: flex; justify-content: space-between; align-items: center; transition: all 0.15s;
                    position: relative;
                }
                .skill-item:hover { background: #f4f5f7; }
                .skill-item.active { background: #ebf5ff; border-left: 4px solid var(--accent-color); }
                
                .skill-item-info { display: flex; flex-direction: column; gap: 2px; }
                .skill-name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 160px;}
                .skill-version { font-size: 10px; opacity: 0.6; }
                
                .skill-item-tools { opacity: 0; transition: opacity 0.2s; }
                .skill-item:hover .skill-item-tools { opacity: 1; }
                .delete-btn { background: none; border: none; color: #ff5630; cursor: pointer; padding: 4px; border-radius: 4px; }
                .delete-btn:hover { background: #ffebe6; }

                .skill-item-creating { padding: 12px; display: flex; flex-direction: column; gap: 8px; background: #fffcf0; }
                .skill-item-creating input { width: 100%; padding: 4px 8px; font-size: 12px; border: 1px solid #ffab00; border-radius: 3px; }
                .item-actions { display: flex; gap: 8px; justify-content: flex-end; }
                .item-actions button { background: white; border: 1px solid #dfe1e6; padding: 2px 8px; border-radius: 3px; cursor: pointer; }

                .skill-detail { background: white; overflow-y: auto; padding: 32px; }
                .header-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
                .content-header h3 { font-size: 22px; font-weight: 700; margin-bottom: 12px; color: var(--text-primary); }
                .super-badge { background: #eae6ff; color: #403294; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 3px; text-transform: uppercase; }
                .version-tag { color: var(--text-secondary); font-size: 11px; }

                .ai-analysis-container { 
                    background: #fdf2ff; border: 1px solid #f0e6ff; border-radius: 6px; padding: 16px; 
                    margin-bottom: 24px;
                }
                .sparkle-icon { color: #6e5dc6; }
                .analyze-action-btn { 
                    margin-left: auto; background: #6e5dc6; color: white; border: none; 
                    padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 600; cursor: pointer;
                }
                .analysis-loading { padding: 12px 0; text-align: center; color: #6e5dc6; }
                .analysis-loading p { font-size: 12px; margin-top: 8px; }
                .analysis-result { font-size: 14px; line-height: 1.6; color: #172b4d; }
                
                .editor-container textarea {
                    width: 100%; min-height: 400px; padding: 20px; border: 1px solid var(--accent-color);
                    border-radius: 4px; font-family: 'SFMono-Regular', Consolas, monospace; font-size: 13px;
                    line-height: 1.6; outline: none; box-shadow: 0 0 0 2px rgba(0, 82, 204, 0.1);
                }
                
                .code-viewer { background: #f4f5f7; border-radius: 4px; padding: 20px; max-height: 500px; overflow-y: auto; }
                .code-viewer pre { margin: 0; font-size: 12px; line-height: 1.6; white-space: pre-wrap; }

                .section-label { display: flex; align-items: center; gap: 8px; font-size: 11px; font-weight: 700; color: #6b778c; text-transform: uppercase; margin-bottom: 12px; }

                .primary-action-btn.sm { padding: 6px 14px; font-size: 13px; border-radius: 4px; display: inline-flex; align-items: center; gap: 8px; background: var(--accent-color); color: white; border: none; cursor: pointer; font-weight: 600; }
                .secondary-btn.sm { padding: 5px 12px; font-size: 13px; border-radius: 4px; display: inline-flex; align-items: center; gap: 8px; background: #f4f5f7; border: 1px solid #dfe1e6; cursor: pointer; font-weight: 600; }
                .ghost-btn.sm { background: none; border: none; font-size: 13px; padding: 5px 12px; cursor: pointer; color: #42526e; }

                .settings-sidebar-outer .info-card { background: #f4f5f7; padding: 20px; border-radius: 4px; }
                .info-card h3 { font-size: 12px; color: #6b778c; margin-bottom: 16px; }
                .info-item { margin-bottom: 12px; }
                .info-item .label { font-size: 11px; color: #6b778c; }
                .info-item .value { font-size: 13px; font-weight: 600; }

                .spinning { animation: spin 2s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
                .animate-fade-in { animation: fadeIn 0.4s ease-out; }
                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
            `}</style>
        </div>
    );
}