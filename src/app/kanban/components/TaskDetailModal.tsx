'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, Info, Terminal, FolderOpen, MessageSquare, Paperclip, Pause, Play } from 'lucide-react';
import ReactDOM from 'react-dom';
import BasicInfoTab from './tabs/BasicInfoTab';
import ExecutionLogsTab from './tabs/ExecutionLogsTab';
import OutputsTab from './tabs/OutputsTab';
import FeedbackTab from './tabs/FeedbackTab';

interface Task {
    id: string;
    title: string;
    description: string;
    status: 'todo' | 'planning' | 'waiting_for_approval' | 'in-progress' | 'testing' | 'implementing_fix' | 'done' | 'failed' | 'paused';
    plan?: string;
    agentReports?: string; // JSON string
    createdAt?: string;
    updatedAt?: string;
    workingDir?: string;
}

interface TaskDetailModalProps {
    task: Task;
    isOpen: boolean;
    onClose: () => void;
    onTaskUpdate?: (updatedTask: Task) => void;
    projectId: string;
    onSubmitRefinement?: (feedback: string) => Promise<void>;
}

type TaskStatus = Task['status'];
type TabKey = 'basic' | 'logs' | 'outputs' | 'feedback' | 'attachments';

interface TabConfig {
    key: TabKey;
    label: string;
    icon: React.ReactNode;
}

const TABS: TabConfig[] = [
    { key: 'basic', label: 'Basic Info', icon: <Info size={16} /> },
    { key: 'logs', label: 'Execution Logs', icon: <Terminal size={16} /> },
    { key: 'outputs', label: 'Outputs', icon: <FolderOpen size={16} /> },
    { key: 'feedback', label: 'Feedback', icon: <MessageSquare size={16} /> },
    { key: 'attachments', label: 'Attachments', icon: <Paperclip size={16} /> },
];

/** 상태별 탭 표시 규칙 */
const TAB_VISIBILITY: Record<TabKey, TaskStatus[]> = {
    'basic': ['todo', 'planning', 'waiting_for_approval', 'in-progress', 'implementing_fix', 'testing', 'done', 'failed'],
    'logs': ['waiting_for_approval', 'in-progress', 'implementing_fix', 'testing', 'done', 'failed'],
    'outputs': ['in-progress', 'implementing_fix', 'testing', 'done', 'failed'],
    'feedback': ['in-progress', 'implementing_fix', 'testing', 'done', 'failed'],
    'attachments': ['todo', 'planning', 'waiting_for_approval', 'in-progress', 'implementing_fix', 'testing', 'done', 'failed']
};

/** 상태별 기본 탭 */
const STATUS_DEFAULT_TAB: Record<TaskStatus, TabKey> = {
    'todo': 'basic',
    'planning': 'basic',
    'waiting_for_approval': 'basic',
    'in-progress': 'logs',
    'implementing_fix': 'logs',
    'testing': 'feedback',
    'done': 'outputs',
    'failed': 'logs',
    'paused': 'logs'
};

/** 주어진 상태에서 보여줄 탭 목록 반환 */
const getVisibleTabs = (status: TaskStatus): TabKey[] => {
    return TABS.map(tab => tab.key).filter(key => TAB_VISIBILITY[key].includes(status));
};

/** 주어진 상태의 기본 탭 반환 */
const getDefaultTab = (status: TaskStatus): TabKey => {
    return STATUS_DEFAULT_TAB[status] || 'basic';
};

export function TaskDetailModal({ task, isOpen, onClose, onTaskUpdate, projectId, onSubmitRefinement }: TaskDetailModalProps) {
    const [activeTab, setActiveTab] = useState<TabKey>('basic');
    const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);

    // 모달 열릴 때 상태에 맞는 기본 탭 설정
    useEffect(() => {
        if (isOpen) {
            const defaultTab = getDefaultTab(task.status);
            setActiveTab(defaultTab);
        }
    }, [isOpen, task.status]);

    useEffect(() => {
        setPortalRoot(document.body);
    }, []);

    // Handle Escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };

        if (isOpen) {
            document.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        }

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [isOpen, onClose]);

    const handleBackdropClick = useCallback((e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    }, [onClose]);

    const isRunning = ['planning', 'in-progress', 'implementing_fix'].includes(task.status);

    const handlePause = async () => {
        try {
            const res = await fetch(`/api/tasks/${task.id}/pause`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ projectId })
            });
            if (!res.ok) throw new Error('Failed to pause task');
            // Optionally refresh task state
        } catch (err) {
            console.error('Failed to pause:', err);
        }
    };

    const renderTabContent = () => {
        switch (activeTab) {
            case 'basic':
                return <BasicInfoTab task={task} projectId={projectId} onTaskUpdate={onTaskUpdate} />;
            case 'logs':
                return <ExecutionLogsTab taskId={task.id} taskStatus={task.status} agentReports={task.agentReports} />;
            case 'outputs':
                return <OutputsTab taskId={task.id} workingDir={task.workingDir} projectId={projectId} />;
            case 'feedback':
                return (
                    <FeedbackTab
                        taskId={task.id}
                        projectId={projectId}
                        taskStatus={task.status}
                        onSubmitRefinement={onSubmitRefinement}
                    />
                );
            case 'attachments':
                return <div className="tab-placeholder">Attachments (Phase 4B)</div>;
            default:
                return null;
        }
    };

    if (!isOpen || !portalRoot) return null;

    const modalContent = (
        <div className="modal-backdrop" onClick={handleBackdropClick}>
            <div className="modal-container" role="dialog" aria-modal="true" aria-labelledby="modal-title">
                {/* Header */}
                <div className="modal-header">
                    <div className="header-left">
                        <h2 id="modal-title">{task.title}</h2>
                        <span className={`status-badge status-${task.status}`}>{task.status}</span>
                    </div>
                    <div className="header-right">
                        {isRunning && (
                            <button className="pause-btn" onClick={handlePause} title="Pause task">
                                <Pause size={18} />
                            </button>
                        )}
                        <button className="close-btn" onClick={onClose} aria-label="Close modal">
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="tab-nav" role="tablist">
                    {TABS.filter(tab => getVisibleTabs(task.status).includes(tab.key)).map(tab => (
                        <button
                            key={tab.key}
                            role="tab"
                            aria-selected={activeTab === tab.key}
                            className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
                            onClick={() => setActiveTab(tab.key)}
                        >
                            {tab.icon}
                            <span>{tab.label}</span>
                        </button>
                    ))}
                </div>

                {/* Tab Content */}
                <div className="tab-content" role="tabpanel">
                    {renderTabContent()}
                </div>
            </div>

            <style jsx>{`
                .modal-backdrop {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(9, 30, 66, 0.54);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 1000;
                    padding: 40px;
                }

                .modal-container {
                    background: white;
                    border-radius: 8px;
                    width: 100%;
                    max-width: 900px;
                    max-height: 85vh;
                    display: flex;
                    flex-direction: column;
                    box-shadow: 0 20px 66px rgba(9, 30, 66, 0.4);
                    overflow: hidden;
                }

                .modal-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 20px 24px;
                    border-bottom: 1px solid #e1e4e8;
                    background: #fafbfc;
                }

                .header-left {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .header-left h2 {
                    font-size: 18px;
                    font-weight: 600;
                    color: #172b4d;
                    margin: 0;
                }

                .status-badge {
                    font-size: 11px;
                    font-weight: 600;
                    padding: 4px 10px;
                    border-radius: 12px;
                    text-transform: uppercase;
                }

                .status-todo { background: #e2e8f0; color: #475569; }
                .status-planning { background: #fef3c7; color: #92400e; }
                .status-waiting_for_approval { background: #fef3c7; color: #92400e; }
                .status-in-progress { background: #dbeafe; color: #1e40af; }
                .status-implementing_fix { background: #dbeafe; color: #1e40af; }
                .status-testing { background: #e0e7ff; color: #3730a3; }
                .status-done { background: #d1fae5; color: #065f46; }
                .status-failed { background: #fee2e2; color: #b91c1c; }

                .header-right {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }

                .pause-btn, .close-btn {
                    background: none;
                    border: none;
                    padding: 8px;
                    border-radius: 4px;
                    cursor: pointer;
                    color: #6b778c;
                    transition: all 0.15s;
                }

                .pause-btn:hover { background: #ffebe6; color: #de350b; }
                .close-btn:hover { background: #f4f5f7; color: #172b4d; }

                .tab-nav {
                    display: flex;
                    padding: 0 24px;
                    border-bottom: 1px solid #e1e4e8;
                    background: white;
                }

                .tab-btn {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 14px 16px;
                    background: none;
                    border: none;
                    border-bottom: 2px solid transparent;
                    font-size: 13px;
                    font-weight: 500;
                    color: #6b778c;
                    cursor: pointer;
                    transition: all 0.15s;
                }

                .tab-btn:hover {
                    color: #172b4d;
                    background: #f4f5f7;
                }

                .tab-btn.active {
                    color: #0052cc;
                    border-bottom-color: #0052cc;
                }

                .tab-content {
                    flex: 1;
                    overflow-y: auto;
                    padding: 24px;
                }

                .tab-placeholder {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    height: 200px;
                    color: #6b778c;
                    font-size: 14px;
                }
            `}</style>
        </div>
    );

    return ReactDOM.createPortal(modalContent, portalRoot);
}

export default TaskDetailModal;
