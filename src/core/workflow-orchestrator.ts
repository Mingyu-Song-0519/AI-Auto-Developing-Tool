import { SkillRegistry } from './skill-registry';
import { PlanningAgent } from '../agents/planning-agent';
import { ImplementationAgent } from '../agents/implementation-agent';
import { ValidationAgent } from '../agents/validation-agent';
import { ReportingAgent } from '../agents/reporting-agent';
import { ClaudeCLIService } from './claude-cli-service';
import { createDbClient } from '../db/client';
import { tasks as tasksTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import * as fs from 'fs/promises';
import * as path from 'path';
import { EventEmitter } from 'events';

import { SnapshotManager } from './snapshot-manager';
import { SecurityAgent, SecurityAuditReport } from '../agents/security-agent';
import { TestAgent } from '../agents/test-agent';
import { DesignAgent, DesignReview } from '../agents/design-agent';
import { AgentReports, SecurityReport, TestReport, DesignReport } from '../types/agent-reports';
import { parseDecisionTag, extractQuestionsFromResponse } from '../utils/question-extractor';

export interface WorkflowResult {
    status: 'success' | 'failure' | 'clarification_needed';
    artifacts: string[];
    summary: string;
    questions?: string[];
}

export interface LogEntry {
    timestamp: string;
    level: 'info' | 'warn' | 'error' | 'debug';
    message: string;
    taskId?: string;
}

// Global event emitter for real-time log streaming
export const workflowEvents = new EventEmitter();
workflowEvents.setMaxListeners(100); // Allow many SSE connections

export class WorkflowOrchestrator {
    private planningAgent: PlanningAgent;
    private implementationAgent: ImplementationAgent;
    private validationAgent: ValidationAgent;
    private reportingAgent: ReportingAgent;
    private snapshotManager: SnapshotManager;
    private securityAgent: SecurityAgent;
    private testAgent: TestAgent;
    private designAgent: DesignAgent;

    constructor(
        private registry: SkillRegistry,
        private projectRoot: string,
        private claudeCLI?: ClaudeCLIService,
        private projectId: string = 'default'
    ) {
        this.planningAgent = new PlanningAgent(this.registry, this.claudeCLI);
        this.implementationAgent = new ImplementationAgent(this.registry, this.projectRoot, this.claudeCLI);
        this.validationAgent = new ValidationAgent(this.registry, this.claudeCLI);
        this.reportingAgent = new ReportingAgent(this.registry, this.projectRoot, this.claudeCLI);
        this.snapshotManager = new SnapshotManager(this.projectId);
        this.securityAgent = new SecurityAgent(this.registry, this.claudeCLI);
        this.testAgent = new TestAgent(this.registry, this.projectRoot, this.claudeCLI);
        this.designAgent = new DesignAgent(this.registry, this.claudeCLI);
    }

    /**
     * Emits a log event for real-time streaming
     */
    private emitLog(level: LogEntry['level'], message: string, taskId?: string) {
        const entry: LogEntry = {
            timestamp: new Date().toISOString(),
            level,
            message,
            taskId
        };
        workflowEvents.emit('log', entry);
        workflowEvents.emit(`log:${taskId}`, entry);

        // Also log to console
        const prefix = `[Orchestrator${taskId ? `:${taskId}` : ''}]`;
        if (level === 'error') {
            console.error(prefix, message);
        } else if (level === 'warn') {
            console.warn(prefix, message);
        } else {
            console.log(prefix, message);
        }
    }

    async plan(taskId: string, userRequest: string, workingDir?: string): Promise<{ spec: string; questions?: string[] }> {
        console.log(`[Orchestrator] Starting plan for task ${taskId} in project ${this.projectId}: "${userRequest}"`);

        let spec: string;
        if (taskId.startsWith('import-') && workingDir) {
            this.emitLog('info', `Imported task detected. Analyzing existing project at ${workingDir}...`, taskId);
            spec = await this.planningAgent.analyzeExistingProject(workingDir, taskId);
        } else {
            spec = await this.planningAgent.plan(userRequest, taskId);
        }

        // Use the new question-extractor utility
        const { decision, content } = parseDecisionTag(spec);
        let questions: string[] = [];
        let finalSpec = content;

        // Check if feedback is required based on decision tag
        if (decision === 'REQUIRE_FEEDBACK' || decision === 'NEED_CLARIFICATION') {
            questions = extractQuestionsFromResponse(content);

            if (questions.length === 0) {
                questions.push('요청 사항이 구체적이지 않습니다. 어떤 작업을 원하시는지 조금 더 자세히 설명해 주세요.');
            }
        } else if (decision === 'NONE' && spec.length < 500 && (spec.includes('?') || spec.includes('help'))) {
            // Fallback: detect questions in short responses without explicit decision tag
            questions = extractQuestionsFromResponse(content);
        }

        // Validate spec quality
        const cleanedSpec = finalSpec.trim();
        if (questions.length === 0 && (cleanedSpec.length < 50 || !cleanedSpec.includes('#'))) {
            questions.push('상세 기획서가 생성되지 않았습니다. 요청 사항을 좀 더 구체적으로 적어주시거나, 다시 시도해 주세요.');
            return { spec: cleanedSpec, questions };
        }

        return { spec: cleanedSpec, questions: questions.length > 0 ? questions : undefined };
    }

    async implement(taskId: string, approvedSpec: string, workingDir?: string): Promise<WorkflowResult> {
        try {
            const taskDir = workingDir || path.join(this.projectRoot, 'tasks', taskId);

            // 1. Create a snapshot before starting implementation (Safety First)
            this.emitLog('info', `Creating safety snapshot before implementing task...`, taskId);
            await this.snapshotManager.createSnapshot(`Auto-backup before task ${taskId}`);

            if (!path.isAbsolute(taskDir)) {
                await fs.mkdir(path.join(this.projectRoot, taskDir), { recursive: true });
            } else {
                await fs.mkdir(taskDir, { recursive: true });
                this.emitLog('info', `External project detected. Backing up original state of ${taskDir}...`, taskId);
                await this.backupProjectState(taskDir);
            }

            this.emitLog('info', `Starting implementation. Working in ${taskDir}`, taskId);

            const taskImplAgent = new ImplementationAgent(this.registry, this.projectRoot, this.claudeCLI);
            const agentResponse = await taskImplAgent.implement(taskId, approvedSpec, workingDir);

            // Parse DECISION tag from agent response
            const { decision, content } = parseDecisionTag(agentResponse);

            // Check if clarification is needed
            if (decision === 'NEED_CLARIFICATION') {
                const questions = extractQuestionsFromResponse(content);

                this.emitLog('warn', `Implementation requires clarification. Found ${questions.length} questions.`, taskId);

                return {
                    status: 'clarification_needed',
                    artifacts: [],
                    summary: content,
                    questions: questions.length > 0 ? questions : ['구현에 필요한 정보가 부족합니다. 기획서를 보완해 주세요.']
                };
            }

            // Continue with normal implementation flow
            const files = await this.getAllFiles(taskDir);
            const changes: string[] = [];

            // Aggregated reports for the entire task
            const taskReports: AgentReports = {
                security: { severity: 'LOW', vulnerabilities: [], timestamp: new Date().toISOString() },
                testing: { coverage: 0, failedTests: 0, totalTests: 0, testFiles: [], timestamp: new Date().toISOString() },
                design: { suggestions: [], warnings: [], score: 100, timestamp: new Date().toISOString() }
            };

            for (const file of files) {
                const normalizedFile = path.normalize(file);
                if (this.shouldIgnoreFile(normalizedFile)) continue;

                if (file.endsWith('.ts') || file.endsWith('.tsx') || file.endsWith('.py') || file.endsWith('.js') || file.endsWith('.html') || file.endsWith('.css')) {
                    const fileName = path.basename(file);
                    this.emitLog('info', `Analyzing and validating ${fileName}...`, taskId);
                    let code = await fs.readFile(file, 'utf-8');
                    const report = await this.validationAgent.analyze(code);

                    if (report.status === 'fail') {
                        const fileName = path.basename(file);
                        const fixedCode = await this.validationAgent.remediate(code);
                        await fs.writeFile(file, fixedCode, 'utf-8');
                        changes.push(`Validated and fixed issues in ${fileName}`);
                    } else {
                        changes.push(`Verified ${path.basename(file)}`);
                    }

                    // 1. Security Audit & Auto-fix Loop
                    try {
                        this.emitLog('debug', `Running security audit for ${fileName}...`, taskId);
                        let securityReport = await this.securityAgent.audit(file, code, taskId);
                        if (securityReport.status === 'fail') {
                            this.emitLog('warn', `Security issues found in ${path.basename(file)}. Attempting auto-fix...`, taskId);

                            // Attempt fix using ValidationAgent's remediation capability
                            const fixedCode = await this.validationAgent.remediate(code);

                            if (fixedCode !== code) {
                                await fs.writeFile(file, fixedCode, 'utf-8');
                                code = fixedCode; // Update for subsequent steps
                                changes.push(`[Security] 🛡️ Auto-fixed security issues in ${path.basename(file)}`);

                                // Re-audit
                                securityReport = await this.securityAgent.audit(file, code);
                            }
                        }

                        if (securityReport.status === 'fail') {
                            changes.push(`[Security] ⚠️ Critical issues persisted in ${path.basename(file)}: ${securityReport.issues.map(i => i.message).join(', ')}`);
                        }

                        // Update aggregated security report
                        if (securityReport.issues.length > 0) {
                            taskReports.security!.vulnerabilities.push(...securityReport.issues.map(issue => ({
                                type: issue.category,
                                line: issue.line || 0,
                                file: path.basename(file),
                                description: issue.message
                            })));

                            // Set overall severity to the highest found
                            const severities = ['Critical', 'High', 'Medium', 'Low'];
                            const currentMaxIdx = severities.indexOf(taskReports.security!.severity as any);
                            securityReport.issues.forEach(i => {
                                const idx = severities.indexOf(i.severity);
                                if (idx < currentMaxIdx) {
                                    (taskReports.security as any).severity = i.severity.toUpperCase();
                                }
                            });
                        }
                    } catch (err) {
                        this.emitLog('error', `SecurityAgent failed for ${path.basename(file)}: ${err}`, taskId);
                        changes.push(`[Security] ❌ Analysis failed for ${path.basename(file)}`);
                    }

                    // 2. Design Review (UI files only)
                    if (file.endsWith('.tsx') || file.endsWith('.css')) {
                        try {
                            this.emitLog('debug', `Reviewing design for ${fileName}...`, taskId);
                            const designReview: DesignReview = await this.designAgent.reviewDesign(code, taskId);
                            if (designReview.score < 80) {
                                changes.push(`[Design] 🎨 Improvements suggested for ${path.basename(file)}: ${designReview.suggestions.slice(0, 3).join(', ')}`);
                            }

                            // Update aggregated design report
                            taskReports.design!.suggestions.push(...designReview.suggestions.map(s => `[${path.basename(file)}] ${s}`));
                            taskReports.design!.warnings.push(...designReview.feedback.map(f => `[${path.basename(file)}] ${f}`));
                            taskReports.design!.score = Math.min(taskReports.design!.score, designReview.score);
                        } catch (err) {
                            this.emitLog('error', `DesignAgent failed for ${path.basename(file)}: ${err}`, taskId);
                            changes.push(`[Design] ❌ Review failed for ${path.basename(file)}`);
                        }
                    }

                    // 3. Test Generation (Source files only)
                    const isSupportedForTest = ['.ts', '.tsx', '.js', '.py'].some(ext => file.endsWith(ext));
                    if (isSupportedForTest && !file.includes('.test.') && !file.includes('.spec.') && !file.includes('test_')) {
                        try {
                            // Simple heuristic: generate test file path
                            const testDir = path.join(path.dirname(file), '__tests__');
                            const ext = path.extname(file);
                            const testFile = path.join(testDir, path.basename(file, ext) + '.test' + ext);

                            // Check if test already exists
                            try {
                                await fs.access(testFile);
                            } catch {
                                // Test doesn't exist, generate it
                                this.emitLog('info', `Generating unit tests for ${fileName}...`, taskId);
                                const testCode = await this.testAgent.generateTests(file, code, taskId);
                                if (!testCode.startsWith('// Claude CLI not available')) {
                                    await fs.mkdir(testDir, { recursive: true });
                                    await fs.writeFile(testFile, testCode, 'utf-8');
                                    changes.push(`[Test] 🧪 Generated unit tests for ${path.basename(file)}`);

                                    // Update aggregated test report (stub for now as we only generate)
                                    taskReports.testing!.totalTests += 1;
                                    taskReports.testing!.testFiles.push({
                                        file: path.basename(testFile),
                                        passed: 0,
                                        failed: 0
                                    });
                                }
                            }
                        } catch (err) {
                            this.emitLog('error', `Test generation error: ${err}`, taskId);
                        }
                    }
                }
            }

            // Save aggregated reports to DB
            const db = createDbClient(this.projectId);
            await db.update(tasksTable)
                .set({
                    agentReports: JSON.stringify(taskReports),
                    updatedAt: new Date()
                })
                .where(eq(tasksTable.id, taskId));

            this.emitLog('info', `Structured agent reports saved for task`, taskId);

            const taskReportingAgent = new ReportingAgent(this.registry, taskDir, this.claudeCLI);
            const changelogEntries = ['Task ID: ' + taskId, ...changes, 'Generated project structure in ' + taskDir];
            await taskReportingAgent.generateChangelog(changelogEntries, taskId);
            const walkthroughMarkdown = await taskReportingAgent.generateWalkthrough({
                title: `Task ${taskId} Implementation`,
                highlights: [`Implemented core logic in ${taskDir}`, ...changes.slice(0, 5)]
            }, taskId);

            // Update taskReports with walkthrough and save to DB
            taskReports.walkthrough = walkthroughMarkdown;
            await db.update(tasksTable)
                .set({
                    agentReports: JSON.stringify(taskReports),
                    updatedAt: new Date()
                })
                .where(eq(tasksTable.id, taskId));

            this.emitLog('info', `Workthrough and structured agent reports saved for task`, taskId);

            return {
                status: 'success',
                artifacts: await this.getAllFiles(taskDir, true),
                summary: `Task ${taskId} implemented successfully`
            };

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            this.emitLog('error', `Workflow failed: ${errorMessage}`, taskId);

            try {
                const db = createDbClient(this.projectId);
                const diagnosticInfo = {
                    error: errorMessage,
                    timestamp: new Date().toISOString(),
                    step: 'implementation_or_validation'
                };

                await db.update(tasksTable)
                    .set({
                        diagnostic: JSON.stringify(diagnosticInfo),
                        updatedAt: new Date()
                    })
                    .where(eq(tasksTable.id, taskId));

                this.emitLog('info', `Diagnostic info recorded for task`, taskId);
            } catch (e) {
                this.emitLog('error', `Failed to write diagnostic info to DB: ${e}`, taskId);
            }

            return { status: 'failure', artifacts: [], summary: 'Error: ' + errorMessage };
        }
    }

    private async backupProjectState(dirPath: string): Promise<void> {
        try {
            const backupDir = path.join(dirPath, '.backup');
            await fs.mkdir(backupDir, { recursive: true });
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const targetBackup = path.join(backupDir, `snapshot-${timestamp}`);
            await this.copyDir(dirPath, targetBackup, ['.backup', 'node_modules', '.git', '.next']);
            console.log(`[Orchestrator] Backup created at ${targetBackup}`);
        } catch (error) {
            console.error('[Orchestrator] Backup failed:', error);
        }
    }

    private async copyDir(src: string, dest: string, ignoreList: string[] = []): Promise<void> {
        await fs.mkdir(dest, { recursive: true });
        const entries = await fs.readdir(src, { withFileTypes: true });
        for (const entry of entries) {
            if (ignoreList.includes(entry.name)) continue;
            const srcPath = path.join(src, entry.name);
            const destPath = path.join(dest, entry.name);
            if (entry.isDirectory()) {
                await this.copyDir(srcPath, destPath, ignoreList);
            } else {
                await fs.copyFile(srcPath, destPath);
            }
        }
    }

    async refine(taskId: string, feedback: string, currentSpec: string): Promise<{ spec: string; decision: 'SIMPLE' | 'COMPLEX' }> {
        const response = await this.planningAgent.refinePlan(feedback, currentSpec, taskId);
        const isComplex = response.includes('[DECISION: COMPLEX]');
        const cleanedSpec = response.replace(/\[DECISION:\s*(SIMPLE|COMPLEX)\]/g, '').trim();
        return { spec: cleanedSpec, decision: isComplex ? 'COMPLEX' : 'SIMPLE' };
    }

    private shouldIgnoreFile(filePath: string): boolean {
        const ignoredDirs = ['node_modules', '.git', '.next', '.backup'];
        const parts = filePath.split(path.sep);
        return parts.some(part => ignoredDirs.includes(part));
    }

    private async getAllFiles(dir: string, relative = false, baseDir = dir): Promise<string[]> {
        let results: string[] = [];
        try {
            const entries = await fs.readdir(dir, { withFileTypes: true });
            for (const entry of entries) {
                if (['node_modules', '.git', '.next', '.backup'].includes(entry.name)) continue;
                const res = path.resolve(dir, entry.name);
                if (entry.isDirectory()) {
                    results = results.concat(await this.getAllFiles(res, relative, baseDir));
                } else {
                    results.push(relative ? path.relative(baseDir, res) : res);
                }
            }
        } catch (e) { }
        return results;
    }

    /**
     * Parses security agent output into a structured SecurityReport.
     * Supports multiple output formats with fallback parsing.
     */
    parseSecurityReport(output: string): SecurityReport {
        // Parse severity
        const severityMatch = output.match(/Severity:\s*(CRITICAL|HIGH|MEDIUM|LOW)/i) ||
            output.match(/(CRITICAL|HIGH|MEDIUM|LOW):/i);

        let severity: SecurityReport['severity'] = 'LOW';
        if (severityMatch) {
            severity = severityMatch[1].toUpperCase() as SecurityReport['severity'];
        }

        // Parse vulnerabilities
        const vulnerabilities: SecurityReport['vulnerabilities'] = [];

        // Pattern 1: "SQL Injection at src/file.ts:42"
        const pattern1 = /[-•]\s*(.+?)\s+at\s+(.+?):(\d+)/g;
        let match;
        while ((match = pattern1.exec(output)) !== null) {
            vulnerabilities.push({
                type: match[1].trim(),
                file: match[2].trim(),
                line: parseInt(match[3], 10),
                description: undefined
            });
        }

        // Pattern 2: "CRITICAL: Buffer overflow in crypto.c line 234"
        const pattern2 = /(CRITICAL|HIGH|MEDIUM|LOW):\s*(.+?)\s+in\s+(.+?)\s+line\s+(\d+)/gi;
        while ((match = pattern2.exec(output)) !== null) {
            // Update severity if higher
            const foundSeverity = match[1].toUpperCase() as SecurityReport['severity'];
            const severityOrder = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
            if (severityOrder.indexOf(foundSeverity) > severityOrder.indexOf(severity)) {
                severity = foundSeverity;
            }

            vulnerabilities.push({
                type: match[2].trim(),
                file: match[3].trim(),
                line: parseInt(match[4], 10),
                description: undefined
            });
        }

        // Upgrade severity if many vulnerabilities found
        if (vulnerabilities.length > 5 && severity === 'LOW') {
            severity = 'MEDIUM';
        }

        return {
            severity,
            vulnerabilities,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Parses test agent output into a structured TestReport.
     */
    parseTestReport(output: string): TestReport {
        // Parse coverage
        let coverage = 0;
        const coverageMatch = output.match(/Coverage:\s*([\d.]+)%/i);
        if (coverageMatch) {
            coverage = parseFloat(coverageMatch[1]);
        }

        // Parse test results
        let totalTests = 0;
        let failedTests = 0;

        const passedMatch = output.match(/(\d+)\s+tests?\s+passed/i);
        const failedMatch = output.match(/(\d+)\s+tests?\s+failed/i);

        if (passedMatch) totalTests += parseInt(passedMatch[1], 10);
        if (failedMatch) {
            failedTests = parseInt(failedMatch[1], 10);
            totalTests += failedTests;
        }

        // Parse per-file results
        const testFiles: TestReport['testFiles'] = [];
        const filePattern = /[-•]\s*(.+?\.test\.(?:ts|js|tsx|jsx))\s*\((\d+)\s+failed,\s+(\d+)\s+passed\)/gi;
        let match;
        while ((match = filePattern.exec(output)) !== null) {
            testFiles.push({
                file: match[1].trim(),
                failed: parseInt(match[2], 10),
                passed: parseInt(match[3], 10)
            });
        }

        return {
            coverage,
            failedTests,
            totalTests,
            testFiles,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Parses design agent output into a structured DesignReport.
     */
    parseDesignReport(output: string): DesignReport {
        // Parse score
        let score = 0;
        const scoreMatch = output.match(/Score:\s*(\d+)(?:\/100)?/i) ||
            output.match(/(\d+)\/100/);
        if (scoreMatch) {
            score = parseInt(scoreMatch[1], 10);
        }

        // Parse suggestions
        const suggestions: string[] = [];
        const suggestionsSection = output.match(/Suggestions?:([\s\S]*?)(?:Warnings?:|$)/i);
        if (suggestionsSection) {
            const lines = suggestionsSection[1].split('\n');
            for (const line of lines) {
                const trimmed = line.trim();
                if (trimmed.startsWith('-') || trimmed.startsWith('•')) {
                    suggestions.push(trimmed.replace(/^[-•]\s*/, ''));
                }
            }
        }

        // Parse warnings
        const warnings: string[] = [];
        const warningsSection = output.match(/Warnings?:([\s\S]*?)$/i);
        if (warningsSection) {
            const lines = warningsSection[1].split('\n');
            for (const line of lines) {
                const trimmed = line.trim();
                if (trimmed.startsWith('-') || trimmed.startsWith('•')) {
                    warnings.push(trimmed.replace(/^[-•]\s*/, ''));
                }
            }
        }

        return {
            suggestions,
            warnings,
            score,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Saves agent reports to the database for a specific task.
     */
    async saveAgentReports(taskId: string, reports: AgentReports): Promise<void> {
        const db = createDbClient(this.projectId);

        try {
            const result = await db.update(tasksTable)
                .set({
                    agentReports: JSON.stringify(reports),
                    updatedAt: new Date()
                })
                .where(eq(tasksTable.id, taskId))
                .returning();

            if (result.length === 0) {
                throw new Error(`Task ${taskId} not found`);
            }

            console.log(`[Orchestrator] Saved agent reports for task ${taskId}`);
        } catch (error) {
            console.error(`[Orchestrator] Failed to save agent reports:`, error);
            throw error;
        }
    }
}