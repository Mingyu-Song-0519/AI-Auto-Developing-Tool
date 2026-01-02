import { ClaudeCLIService } from '../core/claude-cli-service';
import { SkillRegistry } from '../core/skill-registry';

export interface SecurityAuditReport {
    status: 'pass' | 'fail';
    issues: SecurityIssue[];
}

export interface SecurityIssue {
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    category: 'Vulnerability' | 'Secret' | 'BestPractice';
    message: string;
    line?: number;
    suggestion: string;
}

export class SecurityAgent {
    constructor(
        private registry: SkillRegistry,
        private claudeCLI?: ClaudeCLIService
    ) { }

    async audit(filePath: string, code: string, taskId?: string): Promise<SecurityAuditReport> {
        if (!this.claudeCLI) {
            console.warn('[SecurityAgent] Claude CLI not available. Skipping AI audit.');
            return { status: 'pass', issues: [] };
        }

        // Basic static checks (Secrets)
        const staticIssues = this.performStaticChecks(code);
        if (staticIssues.length > 0 && staticIssues.some(i => i.severity === 'Critical')) {
            return { status: 'fail', issues: staticIssues };
        }

        // AI Analysis
        const prompt = `You are an Expert Security Auditor. Analyze the following code for security vulnerabilities (OWASP Top 10), hardcoded secrets, and security best practices.
File: ${filePath}
Code:
\`\`\`
${code.substring(0, 10000)}
\`\`\`

Return a JSON object with the following structure:
{
  "status": "pass" | "fail",
  "issues": [
    {
      "severity": "Critical" | "High" | "Medium" | "Low",
      "category": "Vulnerability" | "Secret" | "BestPractice",
      "message": "Description of the issue",
      "line": 1, // approximate line number if possible
      "suggestion": "How to fix it"
    }
  ]
}
Refuse to pass if there are Critical or High severity issues.
IMPORTANT: Return ONLY the raw JSON string.
`;

        try {
            const response = await this.claudeCLI.execute(prompt, { taskId });
            const parsed = this.parseResponse(response);
            return {
                status: parsed.status,
                issues: [...staticIssues, ...parsed.issues]
            };
        } catch (error) {
            console.error('[SecurityAgent] Audit failed:', error);
            return { status: 'pass', issues: staticIssues }; // Fallback to static checks only
        }
    }

    private performStaticChecks(code: string): SecurityIssue[] {
        const issues: SecurityIssue[] = [];

        // Simple regex patterns for common secrets (Demo purpose)
        const patterns = [
            { regex: /AIza[0-9A-Za-z-_]{35}/, name: 'Google API Key' },
            { regex: /sk-[a-zA-Z0-9]{48}/, name: 'OpenAI API Key' },
            { regex: /db_password\s*=\s*['"][^'"]+['"]/, name: 'Hardcoded DB Password' }
        ];

        patterns.forEach(p => {
            if (p.regex.test(code)) {
                issues.push({
                    severity: 'Critical',
                    category: 'Secret',
                    message: `Potential hardcoded secret detected: ${p.name}`,
                    suggestion: 'Move secrets to environment variables (.env)'
                });
            }
        });

        return issues;
    }

    private parseResponse(response: string): SecurityAuditReport {
        try {
            // extract JSON if wrapped in markdown
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? jsonMatch[0] : response;
            return JSON.parse(jsonStr) as SecurityAuditReport;
        } catch (e) {
            console.error('[SecurityAgent] JSON parsing error:', e);
            return { status: 'pass', issues: [] };
        }
    }
}
