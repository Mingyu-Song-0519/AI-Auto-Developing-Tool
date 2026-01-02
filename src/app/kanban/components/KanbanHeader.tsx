'use client';

import React from 'react';
import { calculateTaskCounts, TaskCountResult } from '../utils';

interface Task {
    id: string;
    title: string;
    description: string;
    status: 'todo' | 'planning' | 'waiting_for_approval' | 'in-progress' | 'testing' | 'implementing_fix' | 'done' | 'failed' | 'paused';
}

interface KanbanHeaderProps {
    tasks: Task[];
}

interface StatusBadgeProps {
    label: string;
    count: number;
    colorClass: string;
    icon?: React.ReactNode;
}

/**
 * Individual status badge component
 */
function StatusBadge({ label, count, colorClass, icon }: StatusBadgeProps) {
    return (
        <div className={`status-badge ${colorClass}`}>
            {icon && <span className="badge-icon">{icon}</span>}
            <span className="badge-label">{label}</span>
            <span className="badge-count">{count}</span>
        </div>
    );
}

/**
 * Kanban header component showing task counts by status
 */
export function KanbanHeader({ tasks }: KanbanHeaderProps) {
    const counts: TaskCountResult = calculateTaskCounts(tasks);

    return (
        <div className="kanban-header">
            <div className="header-stats">
                <StatusBadge
                    label="전체"
                    count={counts.total}
                    colorClass="stat-total"
                />
                <StatusBadge
                    label="할 일"
                    count={counts.todo}
                    colorClass="stat-todo"
                />
                <StatusBadge
                    label="계획 중"
                    count={counts.planning}
                    colorClass="stat-planning"
                />
                <StatusBadge
                    label="진행 중"
                    count={counts.inProgress}
                    colorClass="stat-progress"
                />
                <StatusBadge
                    label="테스팅"
                    count={counts.testing}
                    colorClass="stat-testing"
                />
                <StatusBadge
                    label="완료"
                    count={counts.done}
                    colorClass="stat-done"
                />
                <StatusBadge
                    label="실패"
                    count={counts.failed}
                    colorClass="stat-failed"
                />
            </div>

            <style jsx>{`
                .kanban-header {
                    padding: 16px 0;
                    margin-bottom: 16px;
                }
                
                .header-stats {
                    display: flex;
                    gap: 12px;
                    flex-wrap: wrap;
                }
                
                .status-badge {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 8px 14px;
                    border-radius: 20px;
                    font-size: 13px;
                    font-weight: 600;
                    transition: transform 0.15s ease, box-shadow 0.15s ease;
                }
                
                .status-badge:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                }
                
                .badge-label {
                    color: inherit;
                    opacity: 0.9;
                }
                
                .badge-count {
                    font-weight: 700;
                    font-size: 14px;
                }
                
                .stat-total {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                }
                
                .stat-todo {
                    background: linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 100%);
                    color: #475569;
                }
                
                .stat-planning {
                    background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
                    color: #92400e;
                }
                
                .stat-progress {
                    background: linear-gradient(135deg, #dbeafe 0%, #93c5fd 100%);
                    color: #1e40af;
                }
                
                .stat-testing {
                    background: linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%);
                    color: #3730a3;
                }
                
                .stat-done {
                    background: linear-gradient(135deg, #d1fae5 0%, #6ee7b7 100%);
                    color: #065f46;
                }
                
                .stat-failed {
                    background: linear-gradient(135deg, #fee2e2 0%, #fca5a5 100%);
                    color: #b91c1c;
                }
            `}</style>
        </div>
    );
}

export default KanbanHeader;
