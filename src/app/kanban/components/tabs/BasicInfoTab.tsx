'use client';

import React, { useState, useCallback } from 'react';
import { Edit2, Save, X, Clock, Calendar, AlertCircle, CheckCircle2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Task {
    id: string;
    title: string;
    description: string;
    status: string;
    plan?: string;
    agentReports?: string; // JSON string
    createdAt?: string;
    updatedAt?: string;
    workingDir?: string;
}

interface BasicInfoTabProps {
    task: Task;
    projectId: string;
    onTaskUpdate?: (updatedTask: Task) => void;
}

export function BasicInfoTab({ task, projectId, onTaskUpdate }: BasicInfoTabProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [editedDescription, setEditedDescription] = useState(task.description);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const handleSave = useCallback(async () => {
        if (editedDescription === task.description) {
            setIsEditing(false);
            return;
        }

        setSaving(true);
        setError(null);

        try {
            const res = await fetch(`/api/tasks/${task.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    description: editedDescription,
                    projectId
                })
            });

            if (!res.ok) {
                throw new Error('Failed to update task');
            }

            const updatedTask = await res.json();
            onTaskUpdate?.(updatedTask);
            setIsEditing(false);
            setSuccess(true);
            setTimeout(() => setSuccess(false), 2000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Update failed');
        } finally {
            setSaving(false);
        }
    }, [editedDescription, task.description, task.id, projectId, onTaskUpdate]);

    const handleCancel = () => {
        setEditedDescription(task.description);
        setIsEditing(false);
        setError(null);
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return '-';
        const date = new Date(dateStr);
        return date.toLocaleString('ko-KR', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getStatusLabel = (status: string) => {
        const labels: Record<string, string> = {
            'todo': '할 일',
            'planning': '계획 중',
            'waiting_for_approval': '승인 대기',
            'in-progress': '진행 중',
            'implementing_fix': '수정 중',
            'testing': '테스팅',
            'done': '완료',
            'failed': '실패'
        };
        return labels[status] || status;
    };

    return (
        <div className="basic-info-tab">
            {/* Status Section */}
            <div className="info-section">
                <h3>현재 상태</h3>
                <div className={`status-display status-${task.status}`}>
                    {task.status === 'done' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                    <span>{getStatusLabel(task.status)}</span>
                </div>
            </div>

            {/* Description Section */}
            <div className="info-section">
                <div className="section-header">
                    <h3>설명 (Description)</h3>
                    {!isEditing && (
                        <button className="edit-btn" onClick={() => setIsEditing(true)}>
                            <Edit2 size={14} /> 수정
                        </button>
                    )}
                </div>

                {isEditing ? (
                    <div className="edit-mode">
                        <textarea
                            value={editedDescription}
                            onChange={(e) => setEditedDescription(e.target.value)}
                            rows={6}
                            placeholder="작업에 대한 상세 설명을 입력하세요..."
                            autoFocus
                        />
                        <div className="edit-actions">
                            <button className="cancel-btn" onClick={handleCancel} disabled={saving}>
                                <X size={14} /> 취소
                            </button>
                            <button className="save-btn" onClick={handleSave} disabled={saving}>
                                {saving ? '저장 중...' : <><Save size={14} /> 저장</>}
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="description-display markdown-content">
                        {task.description ? (
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {task.description}
                            </ReactMarkdown>
                        ) : (
                            <span className="empty">설명이 없습니다</span>
                        )}
                    </div>
                )}

                {error && <div className="error-message"><AlertCircle size={14} /> {error}</div>}
                {success && <div className="success-message"><CheckCircle2 size={14} /> 저장되었습니다</div>}
            </div>

            {/* Metadata Section */}
            <div className="info-section metadata">
                <div className="meta-item">
                    <Calendar size={14} />
                    <span className="meta-label">생성일:</span>
                    <span className="meta-value">{formatDate(task.createdAt)}</span>
                </div>
                <div className="meta-item">
                    <Clock size={14} />
                    <span className="meta-label">수정일:</span>
                    <span className="meta-value">{formatDate(task.updatedAt)}</span>
                </div>
            </div>

            {/* Working Directory */}
            {task.workingDir && (
                <div className="info-section">
                    <h3>작업 디렉토리</h3>
                    <code className="working-dir">{task.workingDir}</code>
                </div>
            )}

            <style jsx>{`
                .basic-info-tab {
                    display: flex;
                    flex-direction: column;
                    gap: 24px;
                }

                .info-section {
                    background: #f8f9fa;
                    border-radius: 8px;
                    padding: 16px 20px;
                }

                .info-section h3 {
                    font-size: 12px;
                    font-weight: 600;
                    text-transform: uppercase;
                    color: #6b778c;
                    margin: 0 0 12px 0;
                    letter-spacing: 0.5px;
                }

                .section-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }

                .section-header h3 {
                    margin: 0;
                }

                .status-display {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    padding: 8px 16px;
                    border-radius: 20px;
                    font-weight: 600;
                    font-size: 14px;
                }

                .status-todo { background: #e2e8f0; color: #475569; }
                .status-planning, .status-waiting_for_approval { background: #fef3c7; color: #92400e; }
                .status-in-progress, .status-implementing_fix { background: #dbeafe; color: #1e40af; }
                .status-testing { background: #e0e7ff; color: #3730a3; }
                .status-done { background: #d1fae5; color: #065f46; }
                .status-failed { background: #fee2e2; color: #b91c1c; }

                .edit-btn {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    background: none;
                    border: 1px solid #e1e4e8;
                    padding: 6px 12px;
                    border-radius: 4px;
                    font-size: 12px;
                    color: #6b778c;
                    cursor: pointer;
                    transition: all 0.15s;
                }

                .edit-btn:hover {
                    background: #f4f5f7;
                    color: #172b4d;
                    border-color: #c1c7d0;
                }

                .edit-mode textarea {
                    width: 100%;
                    padding: 12px;
                    border: 1px solid #dfe1e6;
                    border-radius: 4px;
                    font-size: 14px;
                    font-family: inherit;
                    resize: vertical;
                    min-height: 100px;
                }

                .edit-mode textarea:focus {
                    outline: none;
                    border-color: #0052cc;
                    box-shadow: 0 0 0 2px rgba(0, 82, 204, 0.2);
                }

                .edit-actions {
                    display: flex;
                    justify-content: flex-end;
                    gap: 8px;
                    margin-top: 12px;
                }

                .cancel-btn, .save-btn {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    padding: 8px 16px;
                    border-radius: 4px;
                    font-size: 13px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.15s;
                }

                .cancel-btn {
                    background: #f4f5f7;
                    border: 1px solid #dfe1e6;
                    color: #6b778c;
                }

                .cancel-btn:hover:not(:disabled) {
                    background: #ebecf0;
                }

                .save-btn {
                    background: #0052cc;
                    border: none;
                    color: white;
                }

                .save-btn:hover:not(:disabled) {
                    background: #0747a6;
                }

                .save-btn:disabled, .cancel-btn:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }

                .description-display {
                    font-size: 14px;
                    line-height: 1.6;
                    color: #172b4d;
                }

                .description-display.markdown-content :global(p) { margin-bottom: 12px; }
                .description-display.markdown-content :global(ul), .description-display.markdown-content :global(ol) { padding-left: 20px; margin-bottom: 12px; }
                .description-display.markdown-content :global(code) { background: #f4f5f7; padding: 2px 4px; border-radius: 3px; font-size: 0.9em; }

                .description-display .empty {
                    color: #a5adba;
                    font-style: italic;
                }

                .error-message, .success-message {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    padding: 8px 12px;
                    border-radius: 4px;
                    font-size: 13px;
                    margin-top: 12px;
                }

                .error-message {
                    background: #ffebe6;
                    color: #de350b;
                }

                .success-message {
                    background: #e3fcef;
                    color: #00875a;
                }

                .metadata {
                    display: flex;
                    gap: 24px;
                    flex-wrap: wrap;
                }

                .meta-item {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 13px;
                    color: #6b778c;
                }

                .meta-label {
                    font-weight: 500;
                }

                .meta-value {
                    color: #172b4d;
                }

                .working-dir {
                    display: block;
                    padding: 10px 14px;
                    background: #172b4d;
                    color: #b3d4ff;
                    border-radius: 4px;
                    font-size: 13px;
                    overflow-x: auto;
                }
            `}</style>
        </div>
    );
}

export default BasicInfoTab;
