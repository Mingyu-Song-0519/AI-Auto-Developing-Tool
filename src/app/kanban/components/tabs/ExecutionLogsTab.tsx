import React, { useMemo } from 'react';
import { LogViewer } from '@/app/components/LogViewer';
import { Terminal, AlertCircle, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface ExecutionLogsTabProps {
    taskId: string;
    taskStatus: string;
    agentReports?: string;
}

export function ExecutionLogsTab({ taskId, taskStatus, agentReports }: ExecutionLogsTabProps) {
    const isActive = ['planning', 'in-progress', 'implementing_fix', 'testing'].includes(taskStatus);
    const isCompleted = taskStatus === 'done' || taskStatus === 'failed';

    // Parse agent reports to get walkthrough
    const walkthrough = useMemo(() => {
        if (!agentReports) return null;
        try {
            const parsed = JSON.parse(agentReports);
            return parsed.walkthrough || null;
        } catch (e) {
            console.error('Failed to parse agent reports:', e);
            return null;
        }
    }, [agentReports]);

    // Show walkthrough if it exists and task is in testing/review state
    const showWalkthrough = (taskStatus === 'testing' || taskStatus === 'waiting_for_approval') && walkthrough;

    return (
        <div className="execution-logs-tab">
            {/* Status Banner */}
            <div className={`status-banner ${isActive ? 'active' : isCompleted ? 'completed' : 'idle'}`}>
                {showWalkthrough ? <FileText size={16} /> : <Terminal size={16} />}
                <span>
                    {showWalkthrough ? '작업 요약 (Walkthrough)' : (
                        <>
                            {isActive && '실행 중 - 실시간 로그 스트리밍'}
                            {isCompleted && '완료됨 - 저장된 로그 표시'}
                            {!isActive && !isCompleted && '대기 중 - 작업이 시작되면 로그가 표시됩니다'}
                        </>
                    )}
                </span>
            </div>

            {/* Content Area */}
            <div className={`tab-content-area ${showWalkthrough ? 'markdown-view' : 'log-view'}`}>
                {showWalkthrough ? (
                    <div className="markdown-container">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {walkthrough}
                        </ReactMarkdown>
                    </div>
                ) : taskId ? (
                    <LogViewer
                        taskId={taskId}
                        autoScroll={isActive}
                        maxLogs={1000}
                    />
                ) : (
                    <div className="empty-state">
                        <AlertCircle size={32} />
                        <p>로그를 표시할 작업을 선택하세요</p>
                    </div>
                )}
            </div>

            <style jsx>{`
                .execution-logs-tab {
                    display: flex;
                    flex-direction: column;
                    height: 100%;
                    min-height: 400px;
                }

                .status-banner {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 10px 16px;
                    border-radius: 6px;
                    font-size: 13px;
                    font-weight: 500;
                    margin-bottom: 16px;
                }

                .status-banner.active {
                    background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
                    color: #1e40af;
                }

                .status-banner.completed {
                    background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%);
                    color: #065f46;
                }

                .status-banner.idle {
                    background: #f3f4f6;
                    color: #6b7280;
                }

                .tab-content-area {
                    flex: 1;
                    border-radius: 8px;
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;
                }

                .tab-content-area.log-view {
                    background: #1e1e1e;
                }

                .tab-content-area.markdown-view {
                    background: white;
                    border: 1px solid #e1e4e8;
                    overflow-y: auto;
                    padding: 24px;
                }

                .markdown-container {
                    color: #24292e;
                    line-height: 1.6;
                    font-size: 14px;
                }

                .markdown-container :global(h1), 
                .markdown-container :global(h2), 
                .markdown-container :global(h3) {
                    margin-top: 24px;
                    margin-bottom: 16px;
                    font-weight: 600;
                    line-height: 1.25;
                    border-bottom: 1px solid #eaecef;
                    padding-bottom: 0.3em;
                }

                .markdown-container :global(ul) {
                    padding-left: 2em;
                    margin-bottom: 16px;
                }

                .markdown-container :global(li) {
                    margin-bottom: 4px;
                }

                .markdown-container :global(code) {
                    padding: 0.2em 0.4em;
                    margin: 0;
                    font-size: 85%;
                    background-color: rgba(27,31,35,0.05);
                    border-radius: 3px;
                    font-family: monospace;
                }

                .empty-state {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    height: 300px;
                    color: #9ca3af;
                    gap: 12px;
                }

                .empty-state p {
                    margin: 0;
                    font-size: 14px;
                }
            `}</style>
        </div>
    );
}

export default ExecutionLogsTab;
