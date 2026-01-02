'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Plus, Play, CheckCircle2, AlertCircle, Loader2, Trash2, RefreshCcw, FileText, Send, Check, Monitor, Layout, Search, ExternalLink, Pause, MessageSquare, Info } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';
import { useProject } from '@/app/context/ProjectContext';
import { KanbanHeader } from './components/KanbanHeader';
import { TaskDetailModal } from './components/TaskDetailModal';
import { BottomTerminal } from './components/BottomTerminal';

interface Task {
    id: string;
    title: string;
    description: string;
    status: 'todo' | 'planning' | 'waiting_for_approval' | 'in-progress' | 'testing' | 'implementing_fix' | 'done' | 'failed' | 'paused';
    plan?: string;
    questions?: string[];
    userFeedback?: string;
    workingDir?: string;
}

export default function KanbanPage() {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const { currentProjectId, projects, loading: projectsLoading, deleteProject, setCurrentProjectId, refreshProjects } = useProject();
    const [useCLI, setUseCLI] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
    const [isRefineModalOpen, setIsRefineModalOpen] = useState(false);

    // Create/Import Modal State
    const [newTitle, setNewTitle] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [importPath, setImportPath] = useState('');

    // Plan/Refine Modal State
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [userFeedback, setUserFeedback] = useState('');

    const [error, setError] = useState<string | null>(null);

    // Active task for bottom terminal (running/in-progress tasks)
    const activeTask = useMemo(() => {
        return tasks.find(t => ['in-progress', 'implementing_fix', 'planning'].includes(t.status));
    }, [tasks]);

    const tasksRef = useRef<Task[]>(tasks);
    const loadingRef = useRef<boolean>(loading);

    // Sync refs with state
    useEffect(() => {
        tasksRef.current = tasks;
        loadingRef.current = loading;
    }, [tasks, loading]);

    useEffect(() => {
        if (!currentProjectId) return;

        // Initialize tasks on mount or project change
        fetchTasks();

        let timerId: NodeJS.Timeout;

        const poll = async () => {
            // Check active tasks using ref to avoid re-triggering this effect
            const hasActiveTask = tasksRef.current.some(t =>
                ['planning', 'in-progress', 'implementing_fix'].includes(t.status)
            );

            if (hasActiveTask || loadingRef.current) {
                await fetchTasks();
            }

            timerId = setTimeout(poll, 3000);
        };

        timerId = setTimeout(poll, 3000);

        return () => clearTimeout(timerId);
    }, [currentProjectId]); // ONLY depend on currentProjectId

    const fetchTasks = async () => {
        try {
            const params = new URLSearchParams({ projectId: currentProjectId });
            const res = await fetch(`/api/tasks?${params.toString()}`);
            if (!res.ok) throw new Error('Failed to fetch tasks');
            const data = await res.json();
            setTasks(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load tasks');
        } finally {
            setLoading(false);
        }
    };

    const filteredTasks = useMemo(() => {
        if (!searchTerm.trim()) return tasks;
        const lowTerm = searchTerm.toLowerCase();
        return tasks.filter(t =>
            t.title.toLowerCase().includes(lowTerm) ||
            t.description.toLowerCase().includes(lowTerm)
        );
    }, [tasks, searchTerm]);

    const renderColumn = (statusKey: string, label: string, icon: React.ReactNode) => {
        const columnTasks = filteredTasks.filter(t => {
            if (statusKey === 'todo') return t.status === 'todo' || t.status === 'planning';
            if (statusKey === 'review_needed') return t.status === 'waiting_for_approval';
            if (statusKey === 'in-progress') return t.status === 'in-progress' || t.status === 'implementing_fix' || t.status === 'paused';
            if (statusKey === 'testing') return t.status === 'testing';
            if (statusKey === 'done') return t.status === 'done';
            return false;
        });

        return (
            <div className="kanban-column">
                <div className="column-header">
                    <span className="column-icon">{icon}</span>
                    <h3>{label}</h3>
                    <span className="count">{columnTasks.length}</span>
                </div>
                <div className={`task-list ${columnTasks.length > 0 ? 'has-tasks' : 'empty'}`}>
                    {columnTasks.map(task => (
                        <div
                            key={task.id}
                            className={`task-card ${task.workingDir && !task.workingDir.replace(/\\/g, '/').includes('/tasks/') ? 'external' : ''}`}
                            onClick={() => setSelectedTask(task)}
                            style={{ cursor: 'pointer' }}
                        >
                            <div className="task-header">
                                <div className="title-wrapper">
                                    <h4>{task.title}</h4>
                                    {task.workingDir && !task.workingDir.replace(/\\/g, '/').includes('/tasks/') && (
                                        <div className="external-badge">
                                            <ExternalLink size={10} />
                                            <span>외부 프로젝트</span>
                                        </div>
                                    )}
                                </div>
                                <button
                                    className="delete-item-btn"
                                    onClick={(e) => { e.stopPropagation(); deleteTask(task.id); }}
                                    title="작업 삭제"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                            <p className="task-desc">{task.description}</p>

                            {(task.status === 'planning' || task.status === 'implementing_fix') && (
                                <div className="status-badge planning">
                                    <Loader2 className="spinning" size={14} />
                                    <span>{task.status === 'planning' ? '기획 중...' : '수정 중...'}</span>
                                </div>
                            )}

                            <div className="task-actions">
                                {task.status === 'todo' && (
                                    <button className="primary-action-btn" onClick={(e) => { e.stopPropagation(); startPlanning(task.id); }}>
                                        <Play size={14} /> 기획 시작
                                    </button>
                                )}
                                {task.status === 'waiting_for_approval' && (
                                    <button className="review-action-btn" onClick={(e) => { e.stopPropagation(); openPlanReview(task); }}>
                                        <FileText size={14} /> 승인 대기
                                    </button>
                                )}
                                {task.status === 'testing' && (
                                    <div className="action-group">
                                        <button className="outline-action-btn" onClick={(e) => { e.stopPropagation(); openRefineModal(task); }}>
                                            <RefreshCcw size={14} /> 수정 요청
                                        </button>
                                        <button className="success-action-btn" onClick={(e) => { e.stopPropagation(); finishTask(task.id); }}>
                                            <Check size={14} /> 완성 완료
                                        </button>
                                    </div>
                                )}
                                {task.status === 'in-progress' && (
                                    <div className="status-badge progress">
                                        <Loader2 className="spinning" size={14} /> 구현 작업 중...
                                    </div>
                                )}
                                {task.status === 'paused' && (
                                    <div className="action-group">
                                        <div className="status-badge paused">
                                            <Pause size={14} /> 일시정지됨
                                        </div>
                                        <button className="primary-action-btn" onClick={(e) => { e.stopPropagation(); handleResume(task.id); }}>
                                            <Play size={14} /> 재개
                                        </button>
                                    </div>
                                )}
                                {task.status === 'failed' && <span className="error-badge">작업 실패</span>}
                                {task.status === 'done' && (
                                    <div className="done-state">
                                        <CheckCircle2 size={16} className="done-icon" />
                                        <button className="ghost-action-btn" onClick={(e) => { e.stopPropagation(); handleReopen(task.id); }}>
                                            <RefreshCcw size={12} /> 다시 열기
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    const handleReopen = async (id: string) => {
        if (!window.confirm('이 작업을 다시 열어 수정을 요청하시겠습니까?')) return;
        try {
            const res = await fetch(`/api/tasks/${id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'testing', projectId: currentProjectId })
            });
            if (!res.ok) throw new Error('Failed to reopen task');
            await fetchTasks();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to reopen task');
        }
    };

    const handleResume = async (id: string) => {
        try {
            const res = await fetch(`/api/tasks/${id}/resume`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ projectId: currentProjectId })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to resume task');
            }
            await fetchTasks();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to resume task');
        }
    };

    const handleImport = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!importPath.trim() || !newTitle.trim()) {
            setError('프로젝트 이름과 폴더 경로는 필수입니다.');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            // 1. Create the project first
            const projectRes = await fetch('/api/projects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newTitle.trim(),
                    description: `Imported from ${importPath.trim()}`
                })
            });

            if (!projectRes.ok) {
                const data = await projectRes.json();
                throw new Error(data.error || 'Failed to create project');
            }

            const newProject = await projectRes.json();
            const newProjectId = newProject.id;

            // 2. Import the path as an initial analysis task in the NEW project
            const importRes = await fetch('/api/tasks/import', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    externalPath: importPath.trim(),
                    projectId: newProjectId,
                    title: '초기 프로젝트 분석'
                })
            });

            if (!importRes.ok) {
                const data = await importRes.json();
                throw new Error(data.error || 'Failed to import project content');
            }

            // 3. Switch to the new project and refresh
            await refreshProjects();
            setCurrentProjectId(newProjectId);

            setIsImportModalOpen(false);
            setImportPath('');
            setNewTitle('');

            console.log(`[Import] Project "${newTitle}" created and switched to ${newProjectId}`);
        } catch (err) {
            console.error('[Import] Error:', err);
            setError(err instanceof Error ? err.message : 'Failed to import project');
        } finally {
            setLoading(false);
        }
    };

    const startPlanning = async (id: string) => {
        try {
            setTasks(prev => prev.map(t => t.id === id ? { ...t, status: 'planning' } : t));
            console.log('[Kanban] Requesting plan for:', id);
            // Try with trailing slash to avoid potential redirections/404s
            const res = await fetch('/api/workflow/execute/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ taskId: id, projectId: currentProjectId, useCLI, action: 'plan' }),
                cache: 'no-store'
            });

            if (!res.ok) {
                const errorText = await res.text();
                console.error('[Kanban] Plan request failed:', res.status, errorText);
                throw new Error(`Planning failed: ${res.status} ${errorText}`);
            }
        } catch (err) {
            console.error('[Kanban] Error:', err);
            setError(err instanceof Error ? err.message : 'Failed to start planning');
            await fetchTasks();
        }
    };

    const openPlanReview = (task: Task) => {
        setSelectedTask(task);
        setUserFeedback('');
        setIsPlanModalOpen(true);
    };

    const openRefineModal = (task: Task) => {
        setSelectedTask(task);
        setUserFeedback('');
        setIsRefineModalOpen(true);
    };

    const approveAndImplement = async () => {
        if (!selectedTask) return;
        try {
            const taskId = selectedTask.id;
            setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'in-progress' } : t));
            setIsPlanModalOpen(false);
            setSelectedTask(null);
            const res = await fetch('/api/workflow/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    taskId,
                    projectId: currentProjectId,
                    useCLI,
                    action: 'implement',
                    feedback: userFeedback
                })
            });
            if (!res.ok) throw new Error('Implementation failed');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to start implementation');
            await fetchTasks();
        }
    };

    const submitRefinement = async () => {
        if (!selectedTask || !userFeedback.trim()) return;
        try {
            const taskId = selectedTask.id;
            setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'planning', userFeedback: userFeedback } : t));
            setIsRefineModalOpen(false);
            setSelectedTask(null);

            const res = await fetch('/api/workflow/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    taskId,
                    projectId: currentProjectId,
                    useCLI,
                    action: 'refine',
                    feedback: userFeedback
                })
            });
            if (!res.ok) throw new Error('Refinement failed');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to submit refinement');
            await fetchTasks();
        }
    };

    const finishTask = async (id: string) => {
        if (!window.confirm('작업이 완벽히 끝났습니까? 완료함으로 이동합니다.')) return;
        try {
            const res = await fetch(`/api/tasks/${id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'done', projectId: currentProjectId })
            });
            if (!res.ok) throw new Error('Failed to finish task');
            await fetchTasks();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to finish task');
        }
    };

    const addTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle.trim() || !newDesc.trim()) return;
        try {
            const res = await fetch('/api/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: newTitle.trim(),
                    description: newDesc.trim(),
                    projectId: currentProjectId
                })
            });
            if (!res.ok) throw new Error('Failed to create task');
            const newTask = await res.json();
            setTasks(prev => [...prev, newTask]);
            setIsCreateModalOpen(false);
            setNewTitle('');
            setNewDesc('');
            setError(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to add task');
        }
    };

    const deleteTask = async (id: string) => {
        if (!window.confirm('정말 이 작업을 삭제하시겠습니까?')) return;
        try {
            const params = new URLSearchParams({ id, projectId: currentProjectId });
            const res = await fetch(`/api/tasks?${params.toString()}`, {
                method: 'DELETE'
            });
            if (!res.ok) throw new Error('Failed to delete task');
            setTasks(prev => prev.filter(t => t.id !== id));
            setError(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to delete task');
        }
    };

    const clearFinished = async () => {
        if (!window.confirm('완료된 모든 작업을 기록에서 삭제하시겠습니까?')) return;
        try {
            const params = new URLSearchParams({ clearDone: 'true', projectId: currentProjectId });
            const res = await fetch(`/api/tasks?${params.toString()}`, {
                method: 'DELETE'
            });
            if (!res.ok) throw new Error('Failed to clear finished tasks');
            setTasks(prev => prev.filter(t => t.status !== 'done'));
            setError(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to clear finished tasks');
        }
    };

    const hasNoProjects = projects.length === 0 && !projectsLoading;
    const isDefaultUnstarted = currentProjectId === 'default' && hasNoProjects;

    if (projectsLoading || (loading && tasks.length === 0 && !error)) return (
        <div className="loading-state">
            <Loader2 className="spinning" />
            <span>데이터 동기화 중...</span>
        </div>
    );

    if (isDefaultUnstarted) return (
        <div className="kanban-page">
            <div className="empty-project-welcome">
                <Layout size={64} color="#0052cc" />
                <h2>시작된 프로젝트가 없습니다</h2>
                <p>아직 추가된 프로젝트가 없거나 'default' 프로젝트에 작업이 없습니다.</p>
                <div className="welcome-actions">
                    <button className="primary-btn" onClick={() => setIsCreateModalOpen(true)}>
                        <Plus size={18} /> 첫 번째 프로젝트/태스크 만들기
                    </button>
                    <button className="secondary-btn" onClick={() => setIsImportModalOpen(true)}>
                        <Monitor size={18} /> 기존 프로젝트 가져오기
                    </button>
                </div>
            </div>

            {isCreateModalOpen && (
                <AtlassianModal onClose={() => setIsCreateModalOpen(false)} title="새 태스크 추가">
                    <form onSubmit={addTask} className="modal-form">
                        <div className="field-group">
                            <label>작업 제목</label>
                            <input
                                type="text"
                                value={newTitle}
                                onChange={e => setNewTitle(e.target.value)}
                                placeholder="무엇을 개발해야 하나요?"
                                required
                            />
                        </div>
                        <div className="field-group">
                            <label>상세 설명</label>
                            <textarea
                                value={newDesc}
                                onChange={e => setNewDesc(e.target.value)}
                                placeholder="구체적인 요구사항이나 기능을 설명해주세요"
                                rows={4}
                                required
                            />
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="text-btn" onClick={() => setIsCreateModalOpen(false)}>취소</button>
                            <button type="submit" className="primary-btn">태스크 생성</button>
                        </div>
                    </form>
                </AtlassianModal>
            )}

            {isImportModalOpen && (
                <AtlassianModal onClose={() => setIsImportModalOpen(false)} title="외부 프로젝트 가져오기">
                    <form onSubmit={handleImport} className="modal-form">
                        <div className="field-group">
                            <label>로컬 폴더 경로</label>
                            <input
                                type="text"
                                value={importPath}
                                onChange={e => setImportPath(e.target.value)}
                                placeholder="예: C:\MyProjects\LegacyApp"
                                required
                                autoFocus
                            />
                            <p className="field-hint">시스템에 존재하는 절대 경로를 입력해 주세요.</p>
                        </div>
                        <div className="field-group">
                            <label>프로젝트 이름 (선택)</label>
                            <input
                                type="text"
                                value={newTitle}
                                onChange={e => setNewTitle(e.target.value)}
                                placeholder="생략하면 폴더명이 이름이 됩니다"
                            />
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="text-btn" onClick={() => setIsImportModalOpen(false)}>취소</button>
                            <button type="submit" className="primary-btn" disabled={loading}>
                                {loading ? '분석 중...' : '프로젝트 분석 및 추가'}
                            </button>
                        </div>
                    </form>
                </AtlassianModal>
            )}

            <style jsx>{`
                .empty-project-welcome {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 40px;
                    text-align: center;
                    background: white;
                    margin: 20px;
                    border-radius: 8px;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
                }
                .empty-project-welcome h2 { margin: 24px 0 12px; color: #172b4d; }
                .empty-project-welcome p { color: #5e6c84; margin-bottom: 32px; max-width: 400px; line-height: 1.5; }
                .welcome-actions { display: flex; gap: 12px; }
                .primary-btn {
                    background-color: #0052cc; color: white; border: none; border-radius: 3px;
                    padding: 10px 20px; font-size: 14px; font-weight: 600; cursor: pointer;
                    display: flex; align-items: center; gap: 8px;
                }
                .secondary-btn {
                    background-color: rgba(9, 30, 66, 0.04); color: #42526e; border: none; border-radius: 3px;
                    padding: 10px 20px; font-size: 14px; font-weight: 600; cursor: pointer;
                    display: flex; align-items: center; gap: 8px;
                }
                /* Reuse existing styles or define as needed */
            `}</style>
        </div>
    );

    return (
        <div className="kanban-page">
            <div className="page-content">
                <header className="board-header">
                    <div className="header-info">
                        <h1>Agent Hub</h1>
                        <ul className="breadcrumb">
                            <li><Link href="/">Projects</Link></li>
                            <li>Development</li>
                            <li className="active">Workflow Improvements</li>
                        </ul>
                    </div>
                    <div className="header-actions">
                        <div className="header-top-row">
                            <div className="search-box">
                                <Search size={16} className="search-icon" />
                                <input
                                    type="text"
                                    placeholder="작업 제목 또는 내용 검색..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                            <div className="setting-controls">
                                <label className="cli-switch">
                                    <input type="checkbox" checked={useCLI} onChange={(e) => setUseCLI(e.target.checked)} />
                                    <span className="slider"></span>
                                    <span className="label">Claude CLI</span>
                                </label>
                                <button className="clear-link" onClick={clearFinished}>완료 항목 비우기</button>
                            </div>
                        </div>
                        <div className="primary-buttons">
                            {currentProjectId !== 'default' && (
                                <button
                                    className="danger-btn"
                                    onClick={async () => {
                                        if (window.confirm(`프로젝트 "${projects.find(p => p.id === currentProjectId)?.name || currentProjectId}"를 삭제하시겠습니까?\n\n⚠️ 이 작업은 되돌릴 수 없습니다.`)) {
                                            const success = await deleteProject(currentProjectId);
                                            if (!success) {
                                                setError('프로젝트 삭제에 실패했습니다.');
                                            }
                                        }
                                    }}
                                >
                                    <Trash2 size={18} /> 프로젝트 삭제
                                </button>
                            )}
                            <button className="secondary-btn" onClick={() => setIsImportModalOpen(true)}>
                                <Monitor size={18} /> 프로젝트 가져오기
                            </button>
                            <button className="primary-btn" onClick={() => setIsCreateModalOpen(true)}>
                                <Plus size={18} /> 새 태스크 추가
                            </button>
                        </div>
                    </div>
                </header>

                {error && (
                    <div className="alert-banner">
                        <AlertCircle size={18} />
                        <span>{error}</span>
                        <button onClick={() => setError(null)}>×</button>
                    </div>
                )}

                {/* Task Statistics Header */}
                {tasks.length > 0 && <KanbanHeader tasks={tasks} />}

                <main className="board-container">
                    {!loading && tasks.length === 0 && !error ? (
                        <div className="empty-board-state">
                            <div className="illustration">
                                <Layout size={48} color="#a5adba" />
                            </div>
                            <h3>이 프로젝트에 아직 태스크가 없습니다</h3>
                            <p>오른쪽 상단의 '새 태스크 추가' 버튼을 눌러 첫 번째 작업을 시작해 보세요.</p>
                            <button className="primary-btn" onClick={() => setIsCreateModalOpen(true)}>
                                <Plus size={16} /> 새 태스크 추가하기
                            </button>
                        </div>
                    ) : (
                        <div className="board-columns">
                            {renderColumn('todo', 'TODO', <AlertCircle size={16} />)}
                            {renderColumn('review_needed', 'WAITING APPROVAL', <FileText size={16} />)}
                            {renderColumn('in-progress', 'IMPLEMENTATION', <Loader2 size={16} />)}
                            {renderColumn('testing', 'TESTING / REVIEW', <CheckCircle2 size={16} />)}
                            {renderColumn('done', 'FINISHED', <CheckCircle2 size={16} color="#36b37e" />)}
                        </div>
                    )}
                </main>
            </div>

            {/* Modals remains unchanged */}
            {isCreateModalOpen && (
                <AtlassianModal onClose={() => setIsCreateModalOpen(false)} title="새 태스크 추가">
                    <form onSubmit={addTask} className="modal-form">
                        <div className="field-group">
                            <label>작업 제목</label>
                            <input
                                type="text"
                                value={newTitle}
                                onChange={e => setNewTitle(e.target.value)}
                                placeholder="무엇을 개발해야 하나요?"
                                required
                            />
                        </div>
                        <div className="field-group">
                            <label>상세 설명</label>
                            <textarea
                                value={newDesc}
                                onChange={e => setNewDesc(e.target.value)}
                                placeholder="구체적인 요구사항이나 기능을 설명해주세요"
                                rows={4}
                                required
                            />
                            <div className="field-tip">
                                <Info size={14} />
                                <span><strong>Tip:</strong> 대상을 명확히 지정해 주세요 (예: '메인 페이지 로그인 버튼 아래에 안내 문구 추가'). AI는 기획 단계에서 파일 내용을 자동으로 읽지 않으므로 구체적인 맥락이 필요합니다.</span>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="text-btn" onClick={() => setIsCreateModalOpen(false)}>취소</button>
                            <button type="submit" className="primary-btn">태스크 생성</button>
                        </div>
                    </form>
                </AtlassianModal>
            )}

            {isImportModalOpen && (
                <AtlassianModal onClose={() => setIsImportModalOpen(false)} title="외부 프로젝트 가져오기">
                    <form onSubmit={handleImport} className="modal-form">
                        <div className="field-group">
                            <label>로컬 폴더 경로</label>
                            <input
                                type="text"
                                value={importPath}
                                onChange={e => setImportPath(e.target.value)}
                                placeholder="예: C:\MyProjects\LegacyApp"
                                required
                                autoFocus
                            />
                            <p className="field-hint">시스템에 존재하는 절대 경로를 입력해 주세요.</p>
                        </div>
                        <div className="field-group">
                            <label>프로젝트 이름</label>
                            <input
                                type="text"
                                value={newTitle}
                                onChange={e => setNewTitle(e.target.value)}
                                placeholder="생성될 프로젝트의 이름을 입력하세요"
                                required
                            />
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="text-btn" onClick={() => setIsImportModalOpen(false)}>취소</button>
                            <button type="submit" className="primary-btn" disabled={loading}>
                                {loading ? '분석 중...' : '프로젝트 분석 및 추가'}
                            </button>
                        </div>
                    </form>
                </AtlassianModal>
            )}

            {isPlanModalOpen && selectedTask && (
                <AtlassianModal onClose={() => { setIsPlanModalOpen(false); setSelectedTask(null); }} title="기획서 검토 및 승인" width="850px">
                    <div className="review-layout">
                        <div className="review-main">
                            <div className="section-header">
                                <Monitor size={18} className="section-icon" />
                                <h4>제안된 기술 사양서</h4>
                            </div>
                            <div className="spec-viewer markdown-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {selectedTask.plan || '계획을 불러오는 데 문제가 발생했습니다.'}
                                </ReactMarkdown>
                            </div>
                        </div>

                        <div className="review-footer-area">
                            {selectedTask.questions && selectedTask.questions.length > 0 && (
                                <div className="qa-section-fancy">
                                    <div className="section-header">
                                        <AlertCircle size={18} className="warn-icon" />
                                        <h5>확인이 필요한 사항</h5>
                                    </div>
                                    <div className="questions-grid">
                                        {selectedTask.questions.map((q, idx) => (
                                            <div key={idx} className="question-card">
                                                <span className="q-badge">질문 {idx + 1}</span>
                                                <p>{q}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="review-feedback-fancy">
                                <div className="section-header">
                                    <MessageSquare size={18} className="section-icon" />
                                    <label>추가 피드백 또는 답변 (선택 사항)</label>
                                </div>
                                <textarea
                                    value={userFeedback}
                                    onChange={e => setUserFeedback(e.target.value)}
                                    placeholder="기획서에 대한 수정 요청이나 위 질문에 대한 답변을 입력해주세요. 그대로 진행하려면 비워두세요."
                                    rows={4}
                                />
                                <p className="feedback-hint">피드백을 입력하면 다시 기획을 상세화하고, 비워두면 바로 개발을 시작합니다.</p>
                            </div>

                            <div className="modal-footer-fancy">
                                <button type="button" className="text-btn-large" onClick={() => { setIsPlanModalOpen(false); setSelectedTask(null); }}>나중에 하기</button>
                                <button type="button" className="success-btn-large" onClick={approveAndImplement}>
                                    <Check size={20} /> 승인 및 구현 시작
                                </button>
                            </div>
                        </div>
                    </div>
                </AtlassianModal>
            )}

            {isRefineModalOpen && selectedTask && (
                <AtlassianModal onClose={() => { setIsRefineModalOpen(false); setSelectedTask(null); }} title="수정 사항 요청">
                    <div className="modal-form">
                        <p className="notice">현재까지 구현된 내용을 바탕으로 개선 및 수정사항을 입력해주세요.</p>
                        <div className="field-group">
                            <label>수정 요청 상세</label>
                            <textarea
                                value={userFeedback}
                                onChange={e => setUserFeedback(e.target.value)}
                                placeholder="예: '로그인 버튼 크기를 키워줘', '입력값 검증 로직 추가해줘'"
                                rows={5}
                                autoFocus
                            />
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="text-btn" onClick={() => { setIsRefineModalOpen(false); setSelectedTask(null); }}>취소</button>
                            <button type="button" className="primary-btn" onClick={submitRefinement} disabled={!userFeedback.trim()}>
                                <RefreshCcw size={18} /> 수정 요청 전송
                            </button>
                        </div>
                    </div>
                </AtlassianModal>
            )}

            {/* Task Detail Modal */}
            {selectedTask && !isPlanModalOpen && !isRefineModalOpen && (
                <TaskDetailModal
                    task={selectedTask}
                    isOpen={true}
                    onClose={() => setSelectedTask(null)}
                    projectId={currentProjectId}
                    onTaskUpdate={(updatedTask) => {
                        setTasks(prev => prev.map(t => t.id === updatedTask.id ? updatedTask : t));
                        setSelectedTask(updatedTask);
                    }}
                    onSubmitRefinement={async (feedback: string) => {
                        if (!selectedTask) return;
                        const taskId = selectedTask.id;

                        // UI 즉시 업데이트 (낙관적 업데이트)
                        setTasks(prev => prev.map(t =>
                            t.id === taskId ? { ...t, status: 'implementing_fix' as const } : t
                        ));
                        setSelectedTask(null); // 모달 닫기

                        // API 호출
                        try {
                            const res = await fetch('/api/workflow/execute', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    taskId,
                                    projectId: currentProjectId,
                                    useCLI,
                                    action: 'refine',
                                    feedback
                                })
                            });
                            if (!res.ok) throw new Error('Refinement failed');
                        } catch (err) {
                            setError(err instanceof Error ? err.message : 'Failed to submit refinement');
                            await fetchTasks(); // 실패 시 상태 복구
                        }
                    }}
                />
            )}

            {/* Bottom Terminal Panel */}
            <BottomTerminal
                taskId={activeTask?.id || null}
                taskTitle={activeTask?.title}
            />

            <style jsx global>{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

                :root {
                    --bg-page: #f4f5f7;
                    --bg-nav: #ffffff;
                    --bg-column: transparent; 
                    --bg-list-area: rgba(9, 30, 66, 0.035); 
                    --bg-card: #ffffff;
                    --text-primary: #172b4d;
                    --text-secondary: #5e6c84;
                    --brand-blue: #0052cc;
                    --brand-blue-hover: #0747a6;
                    --border-color: #dfe1e6;
                    --shadow-card: 0 1px 1px rgba(9, 30, 66, 0.25), 0 0 1px rgba(9, 30, 66, 0.31);
                }

                .kanban-page { 
                    min-height: 100vh; 
                    display: flex; 
                    flex-direction: column; 
                    background-color: var(--bg-page);
                }

                .page-content {
                    padding: 0; 
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                }

                /* Board Header Fixes */
                .board-header { 
                    padding: 20px 0 40px;
                    display: flex; 
                    justify-content: space-between; 
                    align-items: flex-end; 
                    border-bottom: 1px solid var(--border-color);
                    margin-bottom: 32px;
                }
                .header-info h1 { font-size: 28px; font-weight: 600; margin-bottom: 12px; color: var(--text-primary); }
                .breadcrumb { list-style: none; display: flex; gap: 8px; font-size: 13px; color: var(--text-secondary); }
                .breadcrumb li a { color: inherit; text-decoration: none; }
                .breadcrumb li a:hover { color: var(--brand-blue); }
                .breadcrumb li:not(:last-child)::after { content: '/'; margin-left: 8px; font-weight: 300; }
                .breadcrumb li.active { color: var(--brand-blue); font-weight: 500; }

                .header-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 20px; }
                .header-top-row { display: flex; align-items: center; gap: 24px; }

                .search-box { position: relative; }
                .search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-secondary); }
                .search-box input {
                    background: white; border: 1px solid var(--border-color); border-radius: 4px;
                    padding: 8px 12px 8px 36px; width: 280px; font-size: 14px;
                    transition: border-color 0.2s;
                }
                .search-box input:focus { border-color: var(--brand-blue); outline: none; box-shadow: 0 0 0 2px rgba(0, 82, 204, 0.1); }

                .setting-controls { display: flex; align-items: center; gap: 24px; font-size: 13px; color: var(--text-secondary); }
                .clear-link { background: none; border: none; color: var(--text-secondary); cursor: pointer; text-decoration: none; border-bottom: 1px dashed var(--border-color); padding-bottom: 1px; }
                .clear-link:hover { color: var(--brand-blue); border-color: var(--brand-blue); }

                .primary-buttons { display: flex; gap: 10px; }

                /* Button Scale-up for Usability */
                .primary-btn {
                    background-color: var(--brand-blue); color: white; border: none; border-radius: 3px;
                    padding: 8px 16px; font-size: 14px; font-weight: 500; cursor: pointer;
                    display: flex; align-items: center; gap: 8px; transition: background 0.1s;
                }
                .primary-btn:hover { background-color: var(--brand-blue-hover); }

                .text-btn {
                    background-color: transparent; color: #42526e; border: none; border-radius: 3px;
                    padding: 8px 16px; font-size: 14px; font-weight: 500; cursor: pointer;
                    transition: background 0.1s;
                }
                .text-btn:hover { background-color: rgba(9, 30, 66, 0.08); }

                .secondary-btn {
                    background-color: rgba(9, 30, 66, 0.04); color: #42526e; border: none; border-radius: 3px;
                    padding: 10px 20px; font-size: 14px; font-weight: 600; cursor: pointer;
                    display: flex; align-items: center; gap: 8px; transition: background 0.2s;
                }
                .secondary-btn:hover { background-color: rgba(9, 30, 66, 0.08); }

                .danger-btn {
                    background-color: rgba(222, 53, 11, 0.1); color: #de350b; border: none; border-radius: 3px;
                    padding: 10px 20px; font-size: 14px; font-weight: 600; cursor: pointer;
                    display: flex; align-items: center; gap: 8px; transition: all 0.2s;
                }
                .danger-btn:hover { background-color: #de350b; color: white; }

                /* Board Layout & Scrolling Fixes */
                .board-container { 
                    flex: 1; 
                    overflow-x: auto; 
                    overflow-y: hidden;
                    margin: 0 -10px;
                    display: flex;
                }
                .board-columns { 
                    display: flex; 
                    gap: 16px; 
                    padding: 0 10px 24px;
                    height: 100%;
                    min-height: 600px;
                    align-items: stretch;
                }
                
                .kanban-column {
                    background: var(--bg-column); 
                    flex: 1;
                    min-width: 180px;
                    display: flex; 
                    flex-direction: column; 
                    max-height: 100%;
                }
                .column-header {
                    padding: 12px 14px; 
                    display: flex; 
                    align-items: center; 
                    gap: 12px;
                    margin-bottom: 4px;
                }
                .column-header h3 { color: var(--text-secondary); font-size: 11.5px; font-weight: 700; text-transform: uppercase; flex: 1; letter-spacing: 0.6px; }
                .count { font-size: 11px; font-weight: 700; color: var(--text-secondary); background: rgba(9, 30, 66, 0.08); padding: 1px 7px; border-radius: 10px; }

                .task-list { 
                    padding: 8px; 
                    display: flex; 
                    flex-direction: column; 
                    gap: 10px; 
                    overflow-y: auto; 
                    flex: 1;
                    border-radius: 4px;
                }
                .task-list.has-tasks {
                    background: var(--bg-list-area);
                }
                .task-list.empty {
                    background: transparent;
                }
                
                .task-card {
                    background: var(--bg-card); border-radius: 3px; padding: 16px;
                    box-shadow: var(--shadow-card); transition: transform 0.1s, box-shadow 0.1s; position: relative;
                }
                .task-card:hover { transform: translateY(-1px); box-shadow: 0 4px 8px -2px rgba(9,30,66,.25), 0 0 1px rgba(9,30,66,.31); cursor: pointer; }
                .task-card.external { border-left: 3px solid var(--brand-blue); }

                .task-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
                .title-wrapper h4 { font-size: 14.5px; font-weight: 600; color: var(--text-primary); margin-bottom: 6px; line-height: 1.4; }
                .external-badge { font-size: 10px; font-weight: 600; background: #deebff; color: #0747a6; padding: 2px 6px; border-radius: 3px; display: inline-flex; align-items: center; gap: 4px; }
                
                .delete-item-btn { 
                    background: transparent; border: none; color: transparent; cursor: pointer; 
                    border-radius: 4px; padding: 4px; transition: all 0.2s;
                }
                .task-card:hover .delete-item-btn { color: #a5adba; }
                .delete-item-btn:hover { background: #ffbdad; color: #bf2600 !important; }

                .task-desc { font-size: 13.5px; color: var(--text-secondary); line-height: 1.6; margin-bottom: 16px; }

                .task-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; align-items: center; }
                .action-group { display: flex; gap: 6px; width: 100%; justify-content: flex-end; }
                
                .primary-action-btn, .review-action-btn, .outline-action-btn, .success-action-btn { 
                    padding: 6px 12px; border-radius: 3px; font-size: 12px; font-weight: 600; cursor: pointer;
                    display: flex; align-items: center; gap: 6px; border: none; transition: background 0.2s;
                }
                
                .primary-action-btn { background: var(--brand-blue); color: white; }
                .primary-action-btn:hover { background: var(--brand-blue-hover); }
                
                .review-action-btn { background: #ffab00; color: #172b4d; }
                .review-action-btn:hover { background: #ff991f; }
                
                .outline-action-btn { background: #f4f5f7; color: #42526e; border: 1px solid var(--border-color); }
                .outline-action-btn:hover { background: #ebecf0; }

                .success-action-btn { background: #36b37e; color: white; }
                .success-action-btn:hover { background: #00875a; }

                .status-badge { font-size: 12px; display: flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 3px; font-weight: 600; }
                .status-badge.planning { background: #deebff; color: #0747a6; }
                .status-badge.progress { background: #eae6ff; color: #403294; }
                .status-badge.paused { background: #ffebe6; color: #bf2600; }
                .error-badge { background: #ffebe6; color: #bf2600; font-size: 12px; padding: 4px 10px; border-radius: 3px; font-weight: 600; }

                .done-state { display: flex; align-items: center; gap: 12px; }
                .done-icon { color: #36b37e; }
                .ghost-action-btn { background: none; border: none; color: var(--text-secondary); font-size: 12px; text-decoration: underline; cursor: pointer; }
                .ghost-action-btn:hover { color: var(--brand-blue); }

                .empty-column-msg { 
                    font-size: 12px; 
                    color: #a5adba; 
                    text-align: center; 
                    padding: 24px 0; 
                    border: 2px dashed #dfe1e6; 
                    border-radius: 4px; 
                    margin: 4px;
                    background: rgba(255, 255, 255, 0.4);
                }

                .empty-board-state {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 60px 20px;
                    background: white;
                    border-radius: 8px;
                    border: 2px dashed var(--border-color);
                    text-align: center;
                }
                .empty-board-state .illustration {
                    margin-bottom: 24px;
                    opacity: 0.5;
                }
                .empty-board-state h3 {
                    font-size: 20px;
                    color: var(--text-primary);
                    margin-bottom: 12px;
                }
                .empty-board-state p {
                    color: var(--text-secondary);
                    margin-bottom: 32px;
                    max-width: 400px;
                    line-height: 1.6;
                }

                .spinning { animation: spin 2s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

                /* Loading state */
                .loading-state { height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; color: var(--text-secondary); background: white; }

                /* Atlassian Style Modal Refinement */
                .modal-overlay { 
                    position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(9, 30, 66, 0.6); 
                    display: flex; align-items: center; justify-content: center; z-index: 2000; animation: fadeIn 0.1s ease-out;
                }
                .modal-container { 
                    background: white; border-radius: 4px; box-shadow: 0 20px 66px -20px rgba(9,30,66,.25), 0 0 1px rgba(9,30,66,.31);
                    display: flex; flex-direction: column; max-height: 90vh;
                }
                .modal-header { padding: 32px 32px 24px; }
                .modal-header h2 { font-size: 24px; font-weight: 500; color: #172b4d; }
                .modal-body { padding: 0 32px 32px; overflow-y: auto; }
                .modal-footer { padding: 24px 32px 32px; display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid var(--border-color); }

                .modal-form .field-group:last-child { margin-bottom: 0; }
                .field-group { margin-bottom: 24px; }
                .field-group label { display: block; font-size: 12px; font-weight: 600; color: #6b778c; margin-bottom: 6px; }
                .field-group input, .field-group textarea {
                    width: 100%; background: #fafbfc; border: 2px solid #dfe1e6; border-radius: 4px; padding: 10px 12px;
                    font-size: 14px; font-family: inherit; transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
                }
                .field-group input:focus, .field-group textarea:focus { background: white; border-color: var(--brand-blue); outline: none; }
                
                .field-tip { 
                    margin-top: 10px; 
                    padding: 10px 12px; 
                    background-color: #ebecf0; 
                    border-radius: 4px; 
                    display: flex; 
                    gap: 10px; 
                    font-size: 12px; 
                    line-height: 1.5; 
                    color: #42526e; 
                    border-left: 3px solid #0052cc;
                }
                .field-tip strong { color: #172b4d; }
                .field-tip :global(svg) { flex-shrink: 0; margin-top: 1px; color: #0052cc; }
                
                .success-btn { 
                    background: #36b37e; color: white; border: none; padding: 10px 20px; border-radius: 3px;
                    font-weight: 600; font-size: 14px; cursor: pointer; display: flex; align-items: center; gap: 8px; 
                }
                .success-btn:hover { background: #00875a; }

                /* Premium Planning Modal Styles */
                .review-layout { display: flex; flex-direction: column; gap: 0; }
                .review-main { padding: 0 0 24px 0; }
                .section-header { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; }
                .section-icon { color: var(--brand-blue); }
                .warn-icon { color: #ffab00; }
                
                .review-main h4 { font-size: 16px; font-weight: 700; color: #172b4d; margin: 0; }
                .spec-viewer { 
                    background: #fafbfc; border: 1px solid #dfe1e6; border-radius: 8px; padding: 24px; 
                    max-height: 400px; overflow-y: auto; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);
                }

                /* Markdown Contents Styling */
                .markdown-content { font-size: 15px; color: #172b4d; line-height: 1.6; }
                .markdown-content h1, .markdown-content h2, .markdown-content h3 { border-bottom: 1px solid #eee; padding-bottom: 8px; margin-top: 24px; margin-bottom: 12px; }
                .markdown-content h1 { font-size: 22px; }
                .markdown-content h2 { font-size: 18px; }
                .markdown-content p { margin-bottom: 12px; }
                .markdown-content ul, .markdown-content ol { padding-left: 24px; margin-bottom: 16px; }
                .markdown-content li { margin-bottom: 6px; }
                .markdown-content code { background: #f4f5f7; padding: 2px 6px; border-radius: 4px; font-family: 'SFMono-Medium', 'SF Mono', 'Segoe UI Mono', 'Roboto Mono', monospace; font-size: 13px; }
                .markdown-content blockquote { border-left: 4px solid #dfe1e6; padding-left: 16px; color: #6b778c; margin: 16px 0; }

                .review-footer-area { border-top: 1px solid #dfe1e6; padding-top: 24px; display: flex; flex-direction: column; gap: 24px; }
                
                .qa-section-fancy h5 { font-size: 15px; font-weight: 700; color: #172b4d; margin: 0; }
                .questions-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px; }
                .question-card { background: #fffcf0; border: 1px solid #fffae5; padding: 16px; border-radius: 8px; }
                .q-badge { display: inline-block; font-size: 10px; font-weight: 800; background: #ffab00; color: white; padding: 2px 6px; border-radius: 10px; margin-bottom: 8px; text-transform: uppercase; }
                .question-card p { font-size: 14px; color: #42526e; margin: 0; line-height: 1.4; }

                .review-feedback-fancy label { font-size: 15px; font-weight: 700; color: #172b4d; margin-bottom: 4px; }
                .review-feedback-fancy textarea { width: 100%; min-height: 100px; padding: 16px; border-radius: 8px; border: 2px solid #dfe1e6; font-size: 14px; margin-top: 12px; }
                .feedback-hint { font-size: 12px; color: #6b778c; margin-top: 8px; }

                .modal-footer-fancy { display: flex; justify-content: flex-end; align-items: center; gap: 16px; margin-top: 8px; padding-top: 24px; border-top: 1px solid transparent; }
                .text-btn-large { background: transparent; border: none; color: #42526e; font-weight: 600; cursor: pointer; padding: 12px 20px; border-radius: 4px; }
                .text-btn-large:hover { background: #f4f5f7; }
                .success-btn-large { 
                    background: #36b37e; color: white; border: none; padding: 12px 32px; border-radius: 6px;
                    font-weight: 700; font-size: 16px; cursor: pointer; display: flex; align-items: center; gap: 10px; 
                    box-shadow: 0 4px 14px rgba(54, 179, 126, 0.3); transition: all 0.2s;
                }
                .success-btn-large:hover { background: #00875a; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(54, 179, 126, 0.4); }

                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
            `}</style>
        </div>
    );
}

function AtlassianModal({ children, onClose, title, width = "600px" }: { children: React.ReactNode, onClose: () => void, title: string, width?: string }) {
    return (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal-container" style={{ width }}>
                <div className="modal-header">
                    <h2>{title}</h2>
                </div>
                <div className="modal-body">
                    {children}
                </div>
            </div>
        </div>
    );
}