'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useLogs, LogEntry } from '../context/LogContext';
import styles from './LogViewer.module.css';

interface LogViewerProps {
    taskId: string;
    autoScroll?: boolean;
    maxLogs?: number;
}

type LogLevel = 'all' | 'info' | 'warn' | 'error' | 'debug';

export function LogViewer({ taskId, autoScroll = true, maxLogs = 1000 }: LogViewerProps) {
    const { logsByTask, appendLog, clearLogs: globalClearLogs } = useLogs();
    const logs = useMemo(() => logsByTask[taskId] || [], [logsByTask, taskId]);

    const [isConnected, setIsConnected] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isPaused, setIsPaused] = useState(false);
    const [levelFilter, setLevelFilter] = useState<LogLevel>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const eventSourceRef = useRef<EventSource | null>(null);

    // Memoized filtered logs for performance
    const filteredLogs = useMemo(() => {
        return logs.filter((log) => {
            // Level filter
            if (levelFilter !== 'all' && log.level !== levelFilter) {
                return false;
            }
            // Search filter
            if (searchQuery && !log.message.toLowerCase().includes(searchQuery.toLowerCase())) {
                return false;
            }
            return true;
        });
    }, [logs, levelFilter, searchQuery]);

    const scrollToBottom = useCallback(() => {
        if (containerRef.current && autoScroll && !isPaused) {
            containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
    }, [autoScroll, isPaused]);

    useEffect(() => {
        if (!taskId) return;

        const connect = () => {
            try {
                const eventSource = new EventSource(`/api/tasks/${taskId}/logs`);
                eventSourceRef.current = eventSource;

                eventSource.onopen = () => {
                    setIsConnected(true);
                    setError(null);
                };

                eventSource.onmessage = (event) => {
                    try {
                        const logEntry: LogEntry = JSON.parse(event.data);
                        appendLog(taskId, logEntry, maxLogs);
                    } catch (e) {
                        console.error('Failed to parse log entry:', e);
                    }
                };

                eventSource.onerror = () => {
                    setIsConnected(false);
                    setError('Connection lost. Reconnecting...');
                    eventSource.close();
                    setTimeout(connect, 3000);
                };
            } catch (e) {
                setError('Failed to connect to log stream');
                console.error('SSE connection error:', e);
            }
        };

        connect();

        return () => {
            if (eventSourceRef.current) {
                eventSourceRef.current.close();
            }
        };
    }, [taskId, maxLogs]);

    useEffect(() => {
        scrollToBottom();
    }, [filteredLogs, scrollToBottom]);

    const getLevelIcon = (level: LogEntry['level']) => {
        switch (level) {
            case 'error':
                return (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="15" y1="9" x2="9" y2="15" />
                        <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                );
            case 'warn':
                return (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                        <line x1="12" y1="9" x2="12" y2="13" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                );
            case 'debug':
                return (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                );
            default:
                return (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                );
        }
    };

    const formatTimestamp = (timestamp: string) => {
        return new Date(timestamp).toLocaleTimeString();
    };

    const clearLogs = () => {
        globalClearLogs(taskId);
    };

    const downloadLogs = () => {
        const content = logs.map(log =>
            `[${log.timestamp}] [${log.level.toUpperCase()}] ${log.message}`
        ).join('\n');
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `logs-${taskId}-${new Date().toISOString().slice(0, 10)}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className={styles.logViewer}>
            <div className={styles.header}>
                <div className={styles.title}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="4 17 10 11 4 5" />
                        <line x1="12" y1="19" x2="20" y2="19" />
                    </svg>
                    <span>Logs</span>
                    <span className={`${styles.status} ${isConnected ? styles.connected : styles.disconnected}`}>
                        {isConnected ? 'Connected' : 'Disconnected'}
                    </span>
                </div>
                <div className={styles.controls}>
                    <button
                        className={styles.controlBtn}
                        onClick={() => setIsPaused(!isPaused)}
                        title={isPaused ? 'Resume auto-scroll' : 'Pause auto-scroll'}
                    >
                        {isPaused ? (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                        ) : (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <rect x="6" y="4" width="4" height="16" />
                                <rect x="14" y="4" width="4" height="16" />
                            </svg>
                        )}
                    </button>
                    <button
                        className={styles.controlBtn}
                        onClick={downloadLogs}
                        title="Download logs"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                    </button>
                    <button
                        className={styles.controlBtn}
                        onClick={clearLogs}
                        title="Clear logs"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                    </button>
                    <span className={styles.logCount}>{filteredLogs.length}/{logs.length}</span>
                </div>
            </div>

            {/* Filter bar */}
            <div className={styles.filterBar}>
                <div className={styles.levelFilters}>
                    {(['all', 'info', 'warn', 'error', 'debug'] as LogLevel[]).map((level) => (
                        <button
                            key={level}
                            className={`${styles.levelBtn} ${levelFilter === level ? styles.active : ''} ${styles[level]}`}
                            onClick={() => setLevelFilter(level)}
                        >
                            {level === 'all' ? 'All' : level.charAt(0).toUpperCase() + level.slice(1)}
                        </button>
                    ))}
                </div>
                <div className={styles.searchBox}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search logs..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                        <button onClick={() => setSearchQuery('')} className={styles.clearSearch}>
                            ×
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className={styles.errorBanner}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {error}
                </div>
            )}

            <div ref={containerRef} className={styles.logContainer}>
                {filteredLogs.length === 0 ? (
                    <div className={styles.empty}>
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                            <polyline points="4 17 10 11 4 5" />
                            <line x1="12" y1="19" x2="20" y2="19" />
                        </svg>
                        <p>{logs.length === 0 ? 'Waiting for logs...' : 'No logs match your filter'}</p>
                    </div>
                ) : (
                    filteredLogs.map((log, index) => (
                        <div key={index} className={`${styles.logEntry} ${styles[log.level]}`}>
                            <span className={styles.timestamp}>{formatTimestamp(log.timestamp)}</span>
                            <span className={styles.levelIcon}>{getLevelIcon(log.level)}</span>
                            <span className={styles.message}>{log.message}</span>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

