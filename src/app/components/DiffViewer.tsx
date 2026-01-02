'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import styles from './DiffViewer.module.css';

// Dynamically import react-diff-viewer to avoid SSR issues
const ReactDiffViewer = dynamic(() => import('react-diff-viewer-continued'), {
    ssr: false,
    loading: () => <div className={styles.loading}>Loading diff viewer...</div>
});

interface FileDiff {
    path: string;
    oldContent: string | null;
    newContent: string | null;
    status: 'added' | 'removed' | 'modified';
}

interface DiffViewerProps {
    snapshotId: string;
    compareToId: string;
    projectId?: string;
}

interface DiffData {
    currentSnapshot: {
        id: string;
        message: string;
        createdAt: number;
    };
    compareSnapshot: {
        id: string;
        message: string;
        createdAt: number;
    };
    diffs: FileDiff[];
    summary: {
        added: number;
        removed: number;
        modified: number;
        total: number;
    };
}

export function DiffViewer({ snapshotId, compareToId, projectId = 'default' }: DiffViewerProps) {
    const [data, setData] = useState<DiffData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedFile, setSelectedFile] = useState<FileDiff | null>(null);
    const [splitView, setSplitView] = useState(true);

    useEffect(() => {
        const fetchDiff = async () => {
            setLoading(true);
            setError(null);

            try {
                const res = await fetch(
                    `/api/snapshots/${snapshotId}/diff?projectId=${projectId}&compareTo=${compareToId}`
                );

                if (!res.ok) {
                    throw new Error('Failed to fetch diff');
                }

                const diffData = await res.json();
                setData(diffData);

                // Auto-select first file with changes
                if (diffData.diffs.length > 0) {
                    setSelectedFile(diffData.diffs[0]);
                }
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Unknown error');
            } finally {
                setLoading(false);
            }
        };

        if (snapshotId && compareToId) {
            fetchDiff();
        }
    }, [snapshotId, compareToId, projectId]);

    const getStatusColor = (status: FileDiff['status']) => {
        switch (status) {
            case 'added': return '#16a34a';
            case 'removed': return '#dc2626';
            case 'modified': return '#d97706';
            default: return '#6b7280';
        }
    };

    const getStatusIcon = (status: FileDiff['status']) => {
        switch (status) {
            case 'added':
                return (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                );
            case 'removed':
                return (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2">
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                );
            case 'modified':
                return (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                );
        }
    };

    if (loading) {
        return (
            <div className={styles.loadingContainer}>
                <div className={styles.spinner}></div>
                <p>Loading diff...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className={styles.error}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <p>{error}</p>
            </div>
        );
    }

    if (!data || data.diffs.length === 0) {
        return (
            <div className={styles.noChanges}>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <p>No changes between these snapshots</p>
            </div>
        );
    }

    return (
        <div className={styles.diffViewer}>
            {/* Header */}
            <div className={styles.header}>
                <div className={styles.headerInfo}>
                    <h3>Comparing Snapshots</h3>
                    <div className={styles.snapshotInfo}>
                        <span className={styles.snapshotBadge}>
                            {data.compareSnapshot.message || 'Older'}
                        </span>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                        </svg>
                        <span className={styles.snapshotBadge}>
                            {data.currentSnapshot.message || 'Newer'}
                        </span>
                    </div>
                </div>
                <div className={styles.controls}>
                    <button
                        className={`${styles.viewToggle} ${splitView ? styles.active : ''}`}
                        onClick={() => setSplitView(true)}
                    >
                        Split
                    </button>
                    <button
                        className={`${styles.viewToggle} ${!splitView ? styles.active : ''}`}
                        onClick={() => setSplitView(false)}
                    >
                        Unified
                    </button>
                </div>
            </div>

            {/* Summary */}
            <div className={styles.summary}>
                <span className={styles.summaryItem} style={{ color: '#16a34a' }}>
                    +{data.summary.added} added
                </span>
                <span className={styles.summaryItem} style={{ color: '#dc2626' }}>
                    -{data.summary.removed} removed
                </span>
                <span className={styles.summaryItem} style={{ color: '#d97706' }}>
                    ~{data.summary.modified} modified
                </span>
            </div>

            <div className={styles.content}>
                {/* File list */}
                <div className={styles.fileList}>
                    {data.diffs.map((file) => (
                        <div
                            key={file.path}
                            className={`${styles.fileItem} ${selectedFile?.path === file.path ? styles.selected : ''}`}
                            onClick={() => setSelectedFile(file)}
                        >
                            <span className={styles.fileIcon}>{getStatusIcon(file.status)}</span>
                            <span className={styles.fileName}>{file.path}</span>
                            <span
                                className={styles.fileStatus}
                                style={{ color: getStatusColor(file.status) }}
                            >
                                {file.status}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Diff content */}
                <div className={styles.diffContent}>
                    {selectedFile && (
                        <ReactDiffViewer
                            oldValue={selectedFile.oldContent || ''}
                            newValue={selectedFile.newContent || ''}
                            splitView={splitView}
                            useDarkTheme={false}
                            leftTitle={`${selectedFile.path} (before)`}
                            rightTitle={`${selectedFile.path} (after)`}
                            styles={{
                                variables: {
                                    light: {
                                        diffViewerBackground: '#ffffff',
                                        addedBackground: '#e6ffec',
                                        addedColor: '#24292e',
                                        removedBackground: '#ffebe9',
                                        removedColor: '#24292e',
                                        wordAddedBackground: '#7ee787',
                                        wordRemovedBackground: '#ff8182',
                                    }
                                },
                                line: {
                                    padding: '4px 8px',
                                    fontSize: '13px',
                                    fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                                }
                            }}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
