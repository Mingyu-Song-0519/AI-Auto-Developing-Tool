export interface SecurityReport {
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    vulnerabilities: Array<{
        type: string;
        line: number;
        file: string;
        description?: string;
    }>;
    timestamp: string;
}

export interface TestReport {
    coverage: number; // 0-100
    failedTests: number;
    totalTests: number;
    testFiles: Array<{
        file: string;
        passed: number;
        failed: number;
    }>;
    timestamp: string;
}

export interface DesignReport {
    suggestions: string[];
    warnings: string[];
    score: number; // 0-100
    timestamp: string;
}

export interface AgentReports {
    security?: SecurityReport;
    testing?: TestReport;
    design?: DesignReport;
    walkthrough?: string;
}
