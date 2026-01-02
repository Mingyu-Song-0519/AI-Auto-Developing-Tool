'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { FileText, Download, Filter, Search, ChevronRight, RefreshCw, X } from 'lucide-react';
import Link from 'next/link';
import { AgentReportPanel } from '../components/AgentReportPanel';
import type { AgentReports } from '@/types/agent-reports';

interface Report {
    id: string;
    title: string;
    date: string;
    summary: string;
    reports?: AgentReports;
}

import { useProject } from '../context/ProjectContext';

export default function ReportsPage() {
    const [reports, setReports] = useState<Report[]>([]);
    const [loading, setLoading] = useState(true);
    const { currentProjectId } = useProject();
    const [error, setError] = useState<string | null>(null);
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [modalPos, setModalPos] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

    const handleMouseDown = (e: React.MouseEvent) => {
        // Only allow dragging from the header
        if ((e.target as HTMLElement).closest('.log-modal-header')) {
            setIsDragging(true);
            setDragOffset({
                x: e.clientX - modalPos.x,
                y: e.clientY - modalPos.y
            });
        }
    };

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (isDragging) {
                setModalPos({
                    x: e.clientX - dragOffset.x,
                    y: e.clientY - dragOffset.y
                });
            }
        };
        const handleMouseUp = () => setIsDragging(false);

        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, dragOffset]);

    // Reset position when modal opens
    useEffect(() => {
        if (selectedTaskId) {
            setModalPos({ x: 0, y: 20 }); // Slight offset from top center
        }
    }, [selectedTaskId]);

    const fetchReports = useCallback(async () => {
        setLoading(reports.length === 0);
        try {
            const res = await fetch(`/api/reports?projectId=${currentProjectId}`);
            if (!res.ok) {
                throw new Error(`HTTP error! status: ${res.status}`);
            }
            const data = await res.json();
            // Map API response to the local Report interface
            const mappedReports: Report[] = (data.tasks || []).map((t: any) => ({
                id: t.id,
                title: t.title,
                date: new Date(t.updatedAt).toLocaleDateString(),
                summary: t.reports?.security?.vulnerabilities?.length > 0
                    ? `${t.reports.security.vulnerabilities.length} security issues found.`
                    : (t.status === 'success' ? 'Task completed successfully.' : `Status: ${t.status}`),
                reports: t.reports
            }));
            setReports(mappedReports);
            setError(null);
        } catch (err) {
            console.error('Failed to fetch reports:', err);
            setError('리포트를 불러오는 데 실패했습니다. 나중에 다시 시도해 주세요.');
        } finally {
            setLoading(false);
        }
    }, [currentProjectId, reports.length]);

    useEffect(() => {
        fetchReports();
    }, [fetchReports]);

    if (loading && reports.length === 0) return (
        <div className="loading-state">
            <p>리포트 데이터를 분석 중입니다...</p>
        </div>
    );

    return (
        <div className="reports-page animate-fade-in">
            <header className="page-header">
                <div className="title-area">
                    <h1>System Reports</h1>
                    <ul className="breadcrumb">
                        <li><Link href="/">Dashboard</Link></li>
                        <li className="active">Reports</li>
                    </ul>
                </div>
                <div className="header-actions">
                    <div className="search-box">
                        <Search size={16} className="search-icon" />
                        <input type="text" placeholder="리포트 검색..." />
                    </div>
                    <button className="secondary-btn" type="button"><Download size={16} /> 익스포트</button>
                    <button
                        className="secondary-btn"
                        type="button"
                        onClick={() => fetchReports()}
                        disabled={loading}
                    >
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> 리프레시
                    </button>
                </div>
            </header>

            {error && (
                <div className="error-banner" role="alert">
                    <span>{error}</span>
                    <button className="retry-btn" onClick={() => fetchReports()}>다시 시도</button>
                </div>
            )}

            <div className="reports-grid">
                {reports.map(report => (
                    <div key={report.id} className="report-card">
                        <div className="report-header">
                            <div className="report-type-icon">
                                <FileText size={20} />
                            </div>
                            <div className="report-meta">
                                <h3>{report.title}</h3>
                                <span className="date">{report.date}</span>
                            </div>
                        </div>
                        <p className="summary">{report.summary}</p>
                        <div className="report-footer">
                            <button className="ghost-btn" type="button" onClick={() => setSelectedTaskId(report.id)}>
                                리포트 상세보기 <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                ))}
                {reports.length === 0 && !loading && (
                    <div className="empty-state">
                        <FileText size={48} />
                        <p>생성된 리포트가 없습니다.</p>
                    </div>
                )}
            </div>

            {/* Report Detail Modal */}
            {selectedTaskId && (
                <div className="log-modal-backdrop">
                    <div
                        className="log-modal"
                        style={{ transform: `translate(${modalPos.x}px, ${modalPos.y}px)` }}
                        onMouseDown={handleMouseDown}
                    >
                        <div className="log-modal-header" style={{ cursor: isDragging ? 'grabbing' : 'grab' }}>
                            <h3>에이전트 분석 리포트</h3>
                            <button className="close-btn" onClick={() => setSelectedTaskId(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="log-modal-body" style={{ overflowY: 'auto', padding: '0 20px 20px' }}>
                            {reports.find(r => r.id === selectedTaskId)?.reports && (
                                <AgentReportPanel reports={reports.find(r => r.id === selectedTaskId)!.reports!} />
                            )}
                        </div>
                    </div>
                </div>
            )}

            <style jsx>{`
                .reports-page { max-width: 1200px; margin: 0 auto; }
                
                .page-header { 
                    display: flex; 
                    justify-content: space-between; 
                    align-items: flex-start; 
                    margin-bottom: 56px; 
                    padding-top: 20px;
                }
                
                .title-area h1 { font-size: 32px; font-weight: 700; margin-bottom: 12px; }
                .breadcrumb { list-style: none; display: flex; gap: 8px; font-size: 13px; color: var(--text-secondary); }
                .breadcrumb li a { color: inherit; text-decoration: none; }
                .breadcrumb li a:hover { color: var(--accent-color); }
                .breadcrumb li:not(:last-child)::after { content: '/'; margin-left: 8px; }
                .breadcrumb li.active { color: var(--accent-color); font-weight: 500; }

                .header-actions { display: flex; gap: 16px; align-items: center; }
                
                .search-box { position: relative; }
                .search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-secondary); }
                .search-box input {
                    background: white; border: 1px solid var(--border-color); border-radius: 4px;
                    padding: 8px 12px 8px 36px; width: 220px; font-size: 14px;
                }
                
                .secondary-btn {
                    background: #f4f5f7; border: 1px solid var(--border-color); color: #42526e;
                    padding: 8px 16px; border-radius: 3px; font-weight: 600; font-size: 14px;
                    cursor: pointer; display: flex; align-items: center; gap: 8px;
                }
                .secondary-btn:hover { background: #ebecf0; }

                .reports-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 24px; }
                
                .report-card { 
                    background: white; border: 1px solid var(--border-color); border-radius: 4px;
                    padding: 24px; display: flex; flex-direction: column; gap: 16px;
                    transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
                }
                .report-card:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(9, 30, 66, 0.15); }
                
                .report-header { display: flex; gap: 16px; align-items: flex-start; }
                .report-type-icon { color: var(--accent-color); background: #deebff; padding: 10px; border-radius: 6px; }
                .report-meta h3 { font-size: 17px; font-weight: 600; margin-bottom: 4px; }
                .report-meta .date { font-size: 12px; color: var(--text-secondary); }
                
                .summary { font-size: 14px; color: var(--text-secondary); line-height: 1.6; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
                
                .report-footer { margin-top: auto; padding-top: 12px; border-top: 1px solid #f4f5f7; }
                .ghost-btn { 
                    background: none; border: none; color: var(--accent-color); font-weight: 600; 
                    font-size: 13px; cursor: pointer; display: flex; align-items: center; gap: 4px; padding: 0;
                }
                .ghost-btn:hover { text-decoration: underline; }

                .loading-state, .empty-state { text-align: center; padding: 100px 0; color: var(--text-secondary); }
                .empty-state p { margin-top: 16px; font-size: 16px; }
                
                .error-banner { 
                    background: #ffebe6; color: #bf2600; padding: 12px 20px; border-radius: 4px; 
                    margin-bottom: 24px; font-weight: 500; font-size: 14px;
                    display: flex; justify-content: space-between; align-items: center;
                }
                .retry-btn {
                    background: #bf2600; color: white; border: none; padding: 4px 12px;
                    border-radius: 3px; font-size: 12px; cursor: pointer; font-weight: 600;
                }
                .retry-btn:hover { background: #de350b; }

                .animate-spin {
                    animation: spin 1s linear infinite;
                }
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }

                /* Log Modal Styles */
                .log-modal-backdrop {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(9, 30, 66, 0.54);
                    display: flex;
                    align-items: flex-start; /* Fix for top cut-off */
                    justify-content: center;
                    z-index: 1000;
                    padding-top: 40px; /* Space from top */
                    pointer-events: none; /* Allow interaction through backdrop if not clicking modal */
                }
                .log-modal {
                    background: white;
                    border-radius: 8px;
                    width: 90%;
                    max-width: 900px;
                    max-height: 85vh;
                    display: flex;
                    flex-direction: column;
                    box-shadow: 0 20px 66px rgba(9, 30, 66, 0.4);
                    pointer-events: all; /* Re-enable pointer events for modal content */
                    user-select: none; /* Prevent text selection while dragging header */
                }
                .log-modal-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 16px 20px;
                    border-bottom: 1px solid var(--border-color);
                    user-select: none;
                }
                .log-modal-header h3 {
                    font-size: 18px;
                    font-weight: 600;
                    color: var(--text-primary);
                }
                .close-btn {
                    background: none;
                    border: none;
                    color: var(--text-secondary);
                    cursor: pointer;
                    padding: 4px;
                    border-radius: 4px;
                }
                .close-btn:hover {
                    background: #f4f5f7;
                    color: var(--text-primary);
                }
                .log-modal-body {
                    flex: 1;
                    overflow: hidden;
                    padding: 0;
                    min-height: 400px;
                }
            `}</style>
        </div>
    );
}