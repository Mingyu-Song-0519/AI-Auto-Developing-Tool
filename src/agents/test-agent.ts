import { ClaudeCLIService } from '../core/claude-cli-service';
import { SkillRegistry } from '../core/skill-registry';
import * as fs from 'fs/promises';
import * as path from 'path';

export class TestAgent {
    constructor(
        private registry: SkillRegistry,
        private projectRoot: string,
        private claudeCLI?: ClaudeCLIService
    ) { }

    async generateTests(sourceFile: string, code: string, taskId?: string): Promise<string> {
        if (!this.claudeCLI) {
            return '// Claude CLI not available. Cannot generate tests.';
        }

        const fileName = path.basename(sourceFile);
        const prompt = `You are an Expert Test Engineer specialized in Jest and TypeScript.
Generate comprehensive unit tests for the following code.
File: ${fileName}
Code:
\`\`\`typescript
${code.substring(0, 15000)}
\`\`\`

Requirements:
1. Use 'jest' framework.
2. Cover happy paths and common edge cases.
3. Mock external dependencies where appropriate.
4. Output ONLY the TypeScript test code (no markdown, no explanations).
5. Ensure import paths are correct (assume test file is in 'test/unit/' or similar relative to source).
`;

        try {
            const response = await this.claudeCLI.execute(prompt, { taskId });
            return this.cleanCode(response);
        } catch (error) {
            console.error('[TestAgent] Test generation failed:', error);
            throw error;
        }
    }

    private cleanCode(response: string): string {
        // Remove markdown code blocks if present
        return response.replace(/^```typescript\s*/, '').replace(/```$/, '').trim();
    }
}
