'use client';

import React, { useState, useEffect } from 'react';
import { FolderOpen, File, Download, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';

interface OutputFile {
    name: string;
    path: string;
    size: number;
    type: 'file' | 'directory';
    extension?: string;
    createdAt?: string;
}

interface OutputsTabProps {
    taskId: string;
    workingDir?: string;
    projectId: string;
}

function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getFileIcon(extension?: string): React.ReactNode {
    const iconSize = 18;
    // Could be extended with specific icons for different file types
    return <File size={iconSize} />;
}

export function OutputsTab({ taskId, workingDir, projectId }: OutputsTabProps) {
    const [files, setFiles] = useState<OutputFile[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [downloading, setDownloading] = useState<string | null>(null);

    const fetchOutputs = async () => {
        setLoading(true);
        setError(null);

        try {
            const res = await fetch(`/api/tasks/${taskId}/outputs?projectId=${projectId}`);
            if (!res.ok) {
                throw new Error('Failed to fetch outputs');
            }
            const data = await res.json();
            setFiles(data.files || []);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load files');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (taskId) {
            fetchOutputs();
        }
    }, [taskId]);

    const handleDownload = async (file: OutputFile) => {
        setDownloading(file.name);

        try {
            const res = await fetch(
                `/api/tasks/${taskId}/outputs/download?file=${encodeURIComponent(file.path)}&projectId=${projectId}`
            );

            if (!res.ok) {
                throw new Error('Download failed');
            }

            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = file.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Download error:', err);
        } finally {
            setDownloading(null);
        }
    };

    if (loading) {
        return (
            <div className="loading-state">
                <RefreshCw className="spinning" size={24} />
                <p>파일 목록 로딩 중...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="error-state">
                <AlertCircle size={32} />
                <p>{error}</p>
                <button onClick={fetchOutputs}>다시 시도</button>
            </div>
        );
    }

    return (
        <div className="outputs-tab">
            {/* Working Directory Header */}
            {workingDir && (
                <div className="working-dir">
                    <FolderOpen size={16} />
                    <code>{workingDir}</code>
                </div>
            )}

            {/* File List */}
            {files.length > 0 ? (
                <div className="file-list">
                    <div className="file-header">
                        <span className="col-name">파일명</span>
                        <span className="col-size">크기</span>
                        <span className="col-actions">작업</span>
                    </div>
                    {files.map((file, index) => (
                        <div key={index} className="file-row">
                            <div className="file-name">
                                {getFileIcon(file.extension)}
                                <span>{file.name}</span>
                            </div>
                            <div className="file-size">
                                {file.type === 'file' ? formatFileSize(file.size) : '-'}
                            </div>
                            <div className="file-actions">
                                {file.type === 'file' && (
                                    <button
                                        className="download-btn"
                                        onClick={() => handleDownload(file)}
                                        disabled={downloading === file.name}
                                    >
                                        <Download size={14} />
                                        {downloading === file.name ? '다운로드 중...' : '다운로드'}
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="empty-state">
                    <FolderOpen size={48} />
                    <h3>생성된 파일 없음</h3>
                    <p>작업이 완료되면 생성된 파일이 여기에 표시됩니다.</p>
                </div>
            )}

            <style jsx>{`
                .outputs-tab {
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                }

                .working-dir {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 12px 16px;
                    background: #1e1e1e;
                    border-radius: 6px;
                    color: #b3d4ff;
                    font-size: 13px;
                }

                .working-dir code {
                    font-family: monospace;
                }

                .file-list {
                    border: 1px solid #e1e4e8;
                    border-radius: 8px;
                    overflow: hidden;
                }

                .file-header {
                    display: grid;
                    grid-template-columns: 1fr 100px 120px;
                    gap: 16px;
                    padding: 12px 16px;
                    background: #f6f8fa;
                    border-bottom: 1px solid #e1e4e8;
                    font-size: 12px;
                    font-weight: 600;
                    color: #6b778c;
                    text-transform: uppercase;
                }

                .file-row {
                    display: grid;
                    grid-template-columns: 1fr 100px 120px;
                    gap: 16px;
                    padding: 12px 16px;
                    border-bottom: 1px solid #e1e4e8;
                    transition: background 0.15s;
                }

                .file-row:last-child {
                    border-bottom: none;
                }

                .file-row:hover {
                    background: #f8f9fa;
                }

                .file-name {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    font-size: 14px;
                    color: #172b4d;
                }

                .file-size {
                    display: flex;
                    align-items: center;
                    font-size: 13px;
                    color: #6b778c;
                }

                .file-actions {
                    display: flex;
                    align-items: center;
                    justify-content: flex-end;
                }

                .download-btn {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    padding: 6px 12px;
                    background: #0052cc;
                    color: white;
                    border: none;
                    border-radius: 4px;
                    font-size: 12px;
                    cursor: pointer;
                    transition: background 0.15s;
                }

                .download-btn:hover:not(:disabled) {
                    background: #0747a6;
                }

                .download-btn:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }

                .empty-state, .loading-state, .error-state {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 48px 24px;
                    color: #6b778c;
                    text-align: center;
                }

                .empty-state h3 {
                    margin: 16px 0 8px;
                    font-size: 16px;
                    color: #172b4d;
                }

                .empty-state p, .loading-state p, .error-state p {
                    margin: 0;
                    font-size: 14px;
                }

                .error-state {
                    color: #de350b;
                }

                .error-state button {
                    margin-top: 16px;
                    padding: 8px 16px;
                    background: #de350b;
                    color: white;
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                }

                :global(.spinning) {
                    animation: spin 1s linear infinite;
                }

                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
}

export default OutputsTab;
