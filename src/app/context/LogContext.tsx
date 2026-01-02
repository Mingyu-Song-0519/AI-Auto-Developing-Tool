'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';

export interface LogEntry {
    timestamp: string;
    level: 'info' | 'warn' | 'error' | 'debug';
    message: string;
    taskId?: string;
}

interface LogContextType {
    logsByTask: Record<string, LogEntry[]>;
    appendLog: (taskId: string, entry: LogEntry, maxLogs?: number) => void;
    clearLogs: (taskId: string) => void;
}

const LogContext = createContext<LogContextType | undefined>(undefined);

export function LogProvider({ children }: { children: React.ReactNode }) {
    const [logsByTask, setLogsByTask] = useState<Record<string, LogEntry[]>>({});

    const appendLog = useCallback((taskId: string, entry: LogEntry, maxLogs: number = 1000) => {
        setLogsByTask((prev) => {
            const currentLogs = prev[taskId] || [];
            const newLogs = [...currentLogs, entry];

            // Limit log count
            if (newLogs.length > maxLogs) {
                return {
                    ...prev,
                    [taskId]: newLogs.slice(-maxLogs)
                };
            }

            return {
                ...prev,
                [taskId]: newLogs
            };
        });
    }, []);

    const clearLogs = useCallback((taskId: string) => {
        setLogsByTask((prev) => ({
            ...prev,
            [taskId]: []
        }));
    }, []);

    return (
        <LogContext.Provider value={{ logsByTask, appendLog, clearLogs }}>
            {children}
        </LogContext.Provider>
    );
}

export function useLogs() {
    const context = useContext(LogContext);
    if (context === undefined) {
        throw new Error('useLogs must be used within a LogProvider');
    }
    return context;
}
