'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Terminal, ChevronUp, ChevronDown, X, Minimize2, Maximize2, GripHorizontal } from 'lucide-react';
import { LogViewer } from '../../components/LogViewer';

interface BottomTerminalProps {
    taskId: string | null;
    taskTitle?: string;
    onClose?: () => void;
}

const TERMINAL_COLLAPSED_KEY = 'kanban-terminal-collapsed';
const TERMINAL_HEIGHT_KEY = 'kanban-terminal-height';
const MIN_HEIGHT = 100;
const MAX_HEIGHT = 600;
const DEFAULT_HEIGHT = 300;

export function BottomTerminal({ taskId, taskTitle, onClose }: BottomTerminalProps) {
    const [isCollapsed, setIsCollapsed] = useState(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(TERMINAL_COLLAPSED_KEY) === 'true';
        }
        return true;
    });
    const [height, setHeight] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem(TERMINAL_HEIGHT_KEY);
            return saved ? parseInt(saved, 10) : DEFAULT_HEIGHT;
        }
        return DEFAULT_HEIGHT;
    });
    const [isResizing, setIsResizing] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // 접힘 상태 localStorage 저장
    useEffect(() => {
        localStorage.setItem(TERMINAL_COLLAPSED_KEY, String(isCollapsed));
    }, [isCollapsed]);

    // 높이 localStorage 저장
    useEffect(() => {
        localStorage.setItem(TERMINAL_HEIGHT_KEY, String(height));
    }, [height]);

    // 키보드 단축키 (Ctrl+`)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === '`') {
                e.preventDefault();
                setIsCollapsed(prev => !prev);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // 리사이즈 핸들링
    useEffect(() => {
        if (!isResizing) return;

        const handleMouseMove = (e: MouseEvent) => {
            const newHeight = window.innerHeight - e.clientY;
            setHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, newHeight)));
        };

        const handleMouseUp = () => {
            setIsResizing(false);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizing]);

    const toggleCollapse = useCallback(() => {
        setIsCollapsed(prev => !prev);
    }, []);

    const handleResizeStart = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsResizing(true);
    }, []);

    // 태스크가 없으면 미니 상태로만 표시
    if (!taskId) {
        return (
            <div className="bottom-terminal-container no-task">
                <div className="terminal-header collapsed">
                    <div className="header-left">
                        <Terminal size={16} />
                        <span>터미널</span>
                        <span className="no-task-label">활성 작업 없음</span>
                    </div>
                    <div className="header-right">
                        <span className="shortcut-hint">Ctrl+`</span>
                    </div>
                </div>

                <style jsx>{`
                    .bottom-terminal-container.no-task {
                        position: fixed;
                        bottom: 0;
                        left: 0;
                        right: 0;
                        z-index: 1000;
                    }

                    .terminal-header.collapsed {
                        display: flex;
                        align-items: center;
                        justify-content: space-between;
                        padding: 8px 16px;
                        background: linear-gradient(135deg, #1e1e1e 0%, #2d2d2d 100%);
                        color: #6b778c;
                        font-size: 13px;
                    }

                    .header-left {
                        display: flex;
                        align-items: center;
                        gap: 8px;
                    }

                    .header-right {
                        display: flex;
                        align-items: center;
                        gap: 8px;
                    }

                    .no-task-label {
                        color: #5e6c84;
                        font-style: italic;
                    }

                    .shortcut-hint {
                        font-size: 11px;
                        color: #5e6c84;
                        padding: 2px 6px;
                        background: rgba(255,255,255,0.1);
                        border-radius: 3px;
                        font-family: monospace;
                    }
                `}</style>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className={`bottom-terminal-container ${isCollapsed ? 'collapsed' : 'expanded'}`}
            style={{ height: isCollapsed ? '40px' : `${height}px` }}
        >
            {/* Resize Handle */}
            {!isCollapsed && (
                <div
                    className="resize-handle"
                    onMouseDown={handleResizeStart}
                >
                    <GripHorizontal size={16} />
                </div>
            )}

            {/* Header */}
            <div className="terminal-header" onClick={toggleCollapse}>
                <div className="header-left">
                    <Terminal size={16} />
                    <span className="terminal-title">
                        터미널 - {taskTitle || taskId}
                    </span>
                    <span className="status-indicator active" />
                </div>
                <div className="header-right">
                    <span className="shortcut-hint">Ctrl+`</span>
                    <button className="icon-btn" onClick={toggleCollapse} title={isCollapsed ? '펼치기' : '접기'}>
                        {isCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                    {onClose && (
                        <button className="icon-btn close-btn" onClick={(e) => { e.stopPropagation(); onClose(); }} title="닫기">
                            <X size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Terminal Content */}
            <div className="terminal-content" style={{ display: isCollapsed ? 'none' : 'block' }}>
                <LogViewer taskId={taskId} />
            </div>

            <style jsx>{`
                .bottom-terminal-container {
                    position: fixed;
                    bottom: 0;
                    left: 0;
                    right: 0;
                    z-index: 1000;
                    background: #1a1a2e;
                    border-top: 1px solid #333;
                    box-shadow: 0 -4px 20px rgba(0,0,0,0.4);
                    transition: ${isResizing ? 'none' : 'height 0.3s ease'};
                }

                .resize-handle {
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: 8px;
                    background: linear-gradient(180deg, rgba(255,255,255,0.1) 0%, transparent 100%);
                    cursor: ns-resize;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: #666;
                    transition: all 0.15s;
                }

                .resize-handle:hover {
                    background: linear-gradient(180deg, rgba(0,212,255,0.3) 0%, transparent 100%);
                    color: #00d4ff;
                }

                .resize-handle:active {
                    background: linear-gradient(180deg, rgba(0,212,255,0.5) 0%, transparent 100%);
                }

                .terminal-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 10px 16px;
                    background: linear-gradient(135deg, #0f0f23 0%, #1a1a2e 100%);
                    cursor: pointer;
                    user-select: none;
                }

                .terminal-header:hover {
                    background: linear-gradient(135deg, #16163a 0%, #1f1f3a 100%);
                }

                .header-left {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    color: #00d4ff;
                }

                .terminal-title {
                    font-size: 13px;
                    font-weight: 500;
                    color: #e0e0e0;
                }

                .status-indicator {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: #00ff88;
                    animation: pulse 2s infinite;
                }

                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }

                .header-right {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }

                .shortcut-hint {
                    font-size: 11px;
                    color: #666;
                    padding: 2px 6px;
                    background: rgba(255,255,255,0.08);
                    border-radius: 3px;
                    font-family: monospace;
                }

                .icon-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 28px;
                    height: 28px;
                    background: transparent;
                    border: none;
                    border-radius: 4px;
                    color: #888;
                    cursor: pointer;
                    transition: all 0.15s;
                }

                .icon-btn:hover {
                    background: rgba(255,255,255,0.1);
                    color: #fff;
                }

                .close-btn:hover {
                    background: rgba(239, 68, 68, 0.2);
                    color: #ef4444;
                }

                .terminal-content {
                    height: calc(100% - 48px);
                    overflow: hidden;
                    background: #0d0d1a;
                }

                :global(.terminal-content .log-viewer) {
                    height: 100%;
                    border: none;
                    border-radius: 0;
                }
            `}</style>
        </div>
    );
}

export default BottomTerminal;
