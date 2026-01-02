import { SkillRegistry } from '../core/skill-registry';
import { ClaudeCLIService } from '../core/claude-cli-service';
import * as fs from 'fs/promises';
import * as path from 'path';

export class PlanningAgent {
    constructor(
        private registry: SkillRegistry,
        private claudeCLI?: ClaudeCLIService
    ) { }

    async plan(request: string, taskId?: string): Promise<string> {
        return await this.generateSpecification(request, taskId);
    }

    private sanitizeInput(input: string): string {
        return input
            .replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '')
            .replace(/[<>]/g, '')
            .substring(0, 10000);
    }

    async generateSpecification(request: string, taskId?: string): Promise<string> {
        const metaSkill = this.registry.getSkill('Meta-Prompt Generator');
        const featureSkill = this.registry.getSkill('feature-planner');

        if (!metaSkill) {
            console.warn('Skill \'Meta-Prompt Generator\' not found.');
            return request;
        }

        if (this.claudeCLI) {
            const sanitizedRequest = this.sanitizeInput(request);
            const TIMEOUT_MS = 90000;

            const executeWithTimeout = async (prompt: string, fallback: string): Promise<string> => {
                const aiPromise = this.claudeCLI!.execute(prompt, { taskId });
                const timeoutPromise = new Promise<string>((resolve) => {
                    setTimeout(() => {
                        console.warn('[PlanningAgent] ⏰ Timeout reached (90s). Returning fallback.');
                        resolve(fallback);
                    }, TIMEOUT_MS);
                });
                return await Promise.race([aiPromise, timeoutPromise]);
            };

            const prompt1 = 'COMMAND: Generate a technical specification or ask questions.\n' +
                'DECISION RULES:\n' +
                '- Start with "[DECISION: REQUIRE_FEEDBACK]" if you need more info.\n' +
                '- Start with "[DECISION: PROCEED]" if you can create a spec.\n\n' +
                'USER REQUEST: ' + sanitizedRequest;

            console.log('[PlanningAgent] 🤖 Generating initial plan/questions...');
            const response = await executeWithTimeout(prompt1, '[DECISION: REQUIRE_FEEDBACK]\n요청을 처리하는 중에 시간이 초과되었습니다. 조금 더 구체적으로 말씀해 주시겠습니까?');
            return response;
        }

        return request;
    }

    async analyzeExistingProject(dirPath: string, taskId?: string): Promise<string> {
        console.log(`[PlanningAgent] 🔍 Analyzing existing project at ${dirPath}`);
        try {
            const files = await fs.readdir(dirPath, { withFileTypes: true });
            const fileList = files.map(f => f.name).join(', ');

            let packageJson = '';
            try {
                packageJson = await fs.readFile(path.join(dirPath, 'package.json'), 'utf-8');
            } catch (e) { }

            const analysisPrompt = `You are an expert system architect analyzing an existing local project.
Folder: ${dirPath}
Files: ${fileList}
PackageInfo: ${packageJson.substring(0, 2000)}

COMMAND: Generate a detailed technical specification for this project.
OUTPUT FORMAT:
# [Project Name]
- Tech Stack: ...
- Structure: ...
- Features: ...
- Improvement Ideas: ...

DECISION: PROCEED
`;
            if (this.claudeCLI) {
                return await this.claudeCLI.execute(analysisPrompt, { taskId });
            }
            return `# Analysis of ${path.basename(dirPath)}\nFiles: ${fileList}`;
        } catch (error) {
            console.error('[PlanningAgent] Analysis failed:', error);
            return 'Failed to analyze project.';
        }
    }

    async refinePlan(feedback: string, currentSpec: string, taskId?: string): Promise<string> {
        if (this.claudeCLI) {
            const refinePrompt = `You are a system architect refining a technical specification.
CURRENT SPEC:
${currentSpec}

USER FEEDBACK:
${feedback}

COMMAND: Update the specification based on the feedback.
DECISION RULES:
- Start with "[DECISION: COMPLEX]" if the feedback requires a significant redesign.
- Start with "[DECISION: SIMPLE]" if it's a minor adjustment.
\nUpdated Specification:`;

            console.log('[PlanningAgent] 🤖 Refining specification...');
            return await this.claudeCLI.execute(refinePrompt, { taskId });
        }
        return currentSpec + '\n\nFeedback added: ' + feedback;
    }

    async summarizeSkill(skillName: string, content: string, taskId?: string): Promise<string> {
        if (!this.claudeCLI) return 'Analysis requires Claude CLI connection.';

        const prompt = `당신은 전문 시니어 개발자입니다. 다음 AI 스킬(Skill) 파일의 내용을 분석하여 개발자가 이해하기 쉽게 한 문장으로 요약하고, 핵심 기능을 리스트업해 주세요.
모든 설명은 한국어로 작성해 주세요.

스킬 이름: ${skillName}
스킬 내용:
${content}

형식:
[요약] (한 문장 요약)
[핵심 기능]
- 기능 1
- 기능 2...`;

        try {
            return await this.claudeCLI.execute(prompt, { taskId });
        } catch (error) {
            console.error('[PlanningAgent] Skill summarization failed:', error);
            return '스킬 요약 중 오류가 발생했습니다.';
        }
    }
}