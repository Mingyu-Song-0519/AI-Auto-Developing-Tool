'use client';

import React, { useState } from 'react';
import { AgentReports, SecurityReport, TestReport, DesignReport } from '@/types/agent-reports';
import styles from './AgentReportPanel.module.css';

interface AgentReportPanelProps {
    reports: Partial<AgentReports>;
}

type Tab = 'security' | 'testing' | 'design';

export function AgentReportPanel({ reports }: AgentReportPanelProps) {
    const [activeTab, setActiveTab] = useState<Tab>('security');

    if (!reports.security && !reports.testing && !reports.design) {
        return (
            <div className={styles.emptyState}>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                <p>No reports available yet</p>
            </div>
        );
    }

    return (
        <div className={styles.agentReportPanel}>
            {/* 탭 헤더 */}
            <div className={styles.tabsHeader} role="tablist">
                <button
                    role="tab"
                    aria-selected={activeTab === 'security'}
                    className={`${styles.tab} ${activeTab === 'security' ? styles.active : ''}`}
                    onClick={() => setActiveTab('security')}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    Security
                    {reports.security && (
                        <span className={`${styles.badge} ${styles[getSeverityColor(reports.security.severity)]}`}>
                            {reports.security.severity}
                        </span>
                    )}
                </button>
                <button
                    role="tab"
                    aria-selected={activeTab === 'testing'}
                    className={`${styles.tab} ${activeTab === 'testing' ? styles.active : ''}`}
                    onClick={() => setActiveTab('testing')}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                        <polyline points="14 2 14 8 20 8" />
                        <path d="M9 15l2 2 4-4" />
                    </svg>
                    Testing
                </button>
                <button
                    role="tab"
                    aria-selected={activeTab === 'design'}
                    className={`${styles.tab} ${activeTab === 'design' ? styles.active : ''}`}
                    onClick={() => setActiveTab('design')}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="13.5" cy="6.5" r="2.5" />
                        <circle cx="17.5" cy="15.5" r="2.5" />
                        <circle cx="8.5" cy="15.5" r="2.5" />
                    </svg>
                    Design
                </button>
            </div>

            {/* 탭 컨텐츠 */}
            <div className={styles.tabContent}>
                {activeTab === 'security' && reports.security && (
                    <SecurityReportView report={reports.security} />
                )}
                {activeTab === 'testing' && reports.testing && (
                    <TestReportView report={reports.testing} />
                )}
                {activeTab === 'design' && reports.design && (
                    <DesignReportView report={reports.design} />
                )}
            </div>
        </div>
    );
}

function getSeverityColor(severity: string): string {
    switch (severity.toUpperCase()) {
        case 'CRITICAL': return 'critical';
        case 'HIGH': return 'high';
        case 'MEDIUM': return 'medium';
        default: return 'low';
    }
}

function SecurityReportView({ report }: { report: SecurityReport }) {
    return (
        <div className={styles.securityReport}>
            <div className={styles.header}>
                <h3>Security Analysis</h3>
                <span className={`${styles.severityBadge} ${styles[getSeverityColor(report.severity)]}`}>
                    {report.severity}
                </span>
            </div>

            {report.vulnerabilities.length === 0 ? (
                <div className={styles.noIssues}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    <span>No vulnerabilities found</span>
                </div>
            ) : (
                <div className={styles.vulnerabilities}>
                    <h4>Vulnerabilities ({report.vulnerabilities.length})</h4>
                    <ul>
                        {report.vulnerabilities.map((vuln, idx) => (
                            <li key={idx} className={styles.vulnerabilityItem}>
                                <span className={styles.vulnType}>{vuln.type}</span>
                                <span className={styles.vulnLocation}>{vuln.file}:{vuln.line}</span>
                                {vuln.description && (
                                    <p className={styles.vulnDescription}>{vuln.description}</p>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className={styles.timestamp}>
                Last updated: {new Date(report.timestamp).toLocaleString()}
            </div>
        </div>
    );
}

function TestReportView({ report }: { report: TestReport }) {
    return (
        <div className={styles.testReport}>
            <div className={styles.stats}>
                <div className={styles.stat}>
                    <span className={styles.statValue}>{report.coverage}%</span>
                    <span className={styles.statLabel}>Coverage</span>
                </div>
                <div className={styles.stat}>
                    <span className={styles.statValue}>{report.totalTests}</span>
                    <span className={styles.statLabel}>Total Tests</span>
                </div>
                <div className={styles.stat}>
                    <span className={`${styles.statValue} ${styles.pass}`}>{report.totalTests - report.failedTests}</span>
                    <span className={styles.statLabel}>Passed</span>
                </div>
                <div className={styles.stat}>
                    <span className={`${styles.statValue} ${report.failedTests > 0 ? styles.fail : ''}`}>
                        {report.failedTests}
                    </span>
                    <span className={styles.statLabel}>Failed</span>
                </div>
            </div>

            {report.testFiles.length > 0 && (
                <div className={styles.testFiles}>
                    <h4>Test Files</h4>
                    <ul>
                        {report.testFiles.map((file, idx) => (
                            <li key={idx}>
                                <span className={styles.fileName}>{file.file}</span>
                                <span className={styles.fileStats}>
                                    <span className={styles.passed}>{file.passed} passed</span>
                                    {file.failed > 0 && <span className={styles.failed}>{file.failed} failed</span>}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className={styles.timestamp}>
                Last run: {new Date(report.timestamp).toLocaleString()}
            </div>
        </div>
    );
}

function DesignReportView({ report }: { report: DesignReport }) {
    return (
        <div className={styles.designReport}>
            <div className={styles.scoreSection}>
                <div className={styles.scoreRing}>
                    <svg viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#e5e7eb" strokeWidth="8" />
                        <circle
                            cx="50"
                            cy="50"
                            r="45"
                            fill="none"
                            stroke={report.score >= 80 ? '#16a34a' : report.score >= 50 ? '#d97706' : '#dc2626'}
                            strokeWidth="8"
                            strokeDasharray={`${report.score * 2.83} 283`}
                            strokeLinecap="round"
                            transform="rotate(-90 50 50)"
                        />
                    </svg>
                    <span className={styles.scoreValue}>{report.score}</span>
                </div>
                <span className={styles.scoreLabel}>Design Score</span>
            </div>

            {report.suggestions.length > 0 && (
                <div className={styles.suggestions}>
                    <h4>Suggestions ({report.suggestions.length})</h4>
                    <ul>
                        {report.suggestions.map((suggestion, idx) => (
                            <li key={idx}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2">
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="16" x2="12" y2="12" />
                                    <line x1="12" y1="8" x2="12.01" y2="8" />
                                </svg>
                                {suggestion}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {report.warnings.length > 0 && (
                <div className={styles.warnings}>
                    <h4>Warnings ({report.warnings.length})</h4>
                    <ul>
                        {report.warnings.map((warning, idx) => (
                            <li key={idx}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2">
                                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                                    <line x1="12" y1="9" x2="12" y2="13" />
                                    <line x1="12" y1="17" x2="12.01" y2="17" />
                                </svg>
                                {warning}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className={styles.timestamp}>
                Last reviewed: {new Date(report.timestamp).toLocaleString()}
            </div>
        </div>
    );
}
