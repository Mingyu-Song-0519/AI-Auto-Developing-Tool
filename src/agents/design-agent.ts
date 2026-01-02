import { ClaudeCLIService } from '../core/claude-cli-service';
import { SkillRegistry } from '../core/skill-registry';

export interface DesignReview {
    score: number; // 0-100
    feedback: string[];
    suggestions: string[];
}

export class DesignAgent {
    constructor(
        private registry: SkillRegistry,
        private claudeCLI?: ClaudeCLIService
    ) { }

    async reviewDesign(code: string, taskId?: string): Promise<DesignReview> {
        if (!this.claudeCLI) {
            return { score: 0, feedback: ['Claude CLI not available'], suggestions: [] };
        }

        const prompt = `You are a Senior UI/UX Designer and Frontend Specialist.
Review the following UI code (React/Tailwind) for design quality, consistency, and best practices.

Code:
\`\`\`tsx
${code.substring(0, 10000)}
\`\`\`

Evaluate based on:
1. Visual Hierarchy & Spacing
2. Color Palette Harmony
3. Responsive Design
4. Tailwind CSS Best Practices (utility usage)

Return a JSON object:
{
  "score": number, // 0-100
  "feedback": ["point 1", "point 2"],
  "suggestions": ["improvement A", "improvement B"]
}
Return ONLY the JSON string.
`;

        try {
            const response = await this.claudeCLI.execute(prompt, { taskId });
            return this.parseResponse(response);
        } catch (error) {
            console.error('[DesignAgent] Review failed:', error);
            return { score: 0, feedback: ['Analysis failed'], suggestions: [] };
        }
    }

    private parseResponse(response: string): DesignReview {
        try {
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? jsonMatch[0] : response;
            return JSON.parse(jsonStr) as DesignReview;
        } catch (e) {
            return { score: 0, feedback: [], suggestions: [] };
        }
    }
}
