import { SkillRegistry } from '../core/skill-registry';
import { ArchitectureValidator } from '../validators/architecture-validator';
import * as fs from 'fs/promises';
import * as path from 'path';

import { ClaudeCLIService } from '../core/claude-cli-service';

export class ImplementationAgent {
    constructor(
        private registry: SkillRegistry,
        private projectRoot: string,
        private claudeCLI?: ClaudeCLIService
    ) { }

    async implement(taskId: string, spec: string, workingDir?: string): Promise<string> {
        // 1. Load relevant skills
        const implementSkill = this.registry.getSkill('sc:implement');
        const structureSkill = this.registry.getSkill('Next.js 15 Initializer');

        const targetDir = workingDir || path.join('tasks', taskId);

        // 2. Perform implementation with DECISION pattern
        if (this.claudeCLI) {
            const prompt = `### COMMAND:
EVALUATE the following technical specification FIRST, then decide:

### DECISION RULES:
1. If the specification is CLEAR and COMPLETE:
   - Start your response with "[DECISION: PROCEED]"
   - IMPLEMENT immediately using your tools
   - DO NOT ASK for permission once you decide to proceed
   - JUST CODE

2. If the specification is AMBIGUOUS or MISSING critical information:
   - Start your response with "[DECISION: NEED_CLARIFICATION]"
   - List specific questions about what is unclear
   - DO NOT write any code
   - Format questions as a bulleted list

### EXAMPLES OF AMBIGUOUS SPECS:
- Missing component location (where should it be placed?)
- Unclear styling requirements (what colors, sizes, layout?)
- Missing functionality details (what should happen on click?)
- Incomplete data structure (what fields are needed?)

### WORKSPACE:
You are in the project root. Your target workspace is \`${targetDir}\`.

### PERMISSION:
You have been GRANTED full write/execute access to the project root for this task.

### CRITICAL INSTRUCTIONS (if you decide to PROCEED):
- FIRST, create the directory \`${targetDir}\` if it does not exist
- PLACE ALL FILES inside \`${targetDir}\`
- USE YOUR TOOLS (write_file, edit_file) DIRECTLY
- DO NOT modify files outside this path

### TARGET SPECIFICATION:
${this.sanitizeInput(spec)}

### YOUR DECISION AND ACTION:`;

            // Run in the stable project root to avoid 'new directory' permission hurdles
            const response = await this.claudeCLI.execute(prompt, { printOnly: false, cwd: this.projectRoot, taskId });
            return response;
        }

        // 2. Fallback: Simulate AI parsing for simulation/tests
        const filesToGenerate = this.parseSpecForFiles(spec);

        for (const file of filesToGenerate) {
            // 3. Validate and correct paths based on architecture rules
            const validatedPath = ArchitectureValidator.validatePath(file.path);

            // 4. Prevent path traversal attacks
            const fullPath = this.sanitizePath(path.join(this.projectRoot, validatedPath));

            // 5. Ensure directory exists
            await fs.mkdir(path.dirname(fullPath), { recursive: true });

            // 6. Simulate code generation logic
            const content = this.generateContent(file.name, spec);

            await fs.writeFile(fullPath, content, { encoding: 'utf-8', mode: 0o644 });
        }

        return '[DECISION: PROCEED]\n구현 완료 (시뮬레이션 모드)';
    }

    /**
     * Sanitizes input to prevent injection attacks.
     */
    private sanitizeInput(input: string): string {
        // Remove potentially dangerous characters while preserving legitimate spec content
        return input.replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
    }

    /**
     * Sanitizes file paths to prevent path traversal attacks.
     */
    private sanitizePath(filePath: string): string {
        const normalized = path.normalize(filePath);
        const resolved = path.resolve(normalized);
        const projectRootResolved = path.resolve(this.projectRoot);

        // Ensure the resolved path is within the project root
        if (!resolved.startsWith(projectRootResolved + path.sep) && resolved !== projectRootResolved) {
            throw new Error('Path traversal detected: file path must be within project root');
        }

        return resolved;
    }

    /**
     * Mock parser for specifications.
     */
    private parseSpecForFiles(spec: string): { name: string; path: string }[] {
        const files: { name: string; path: string }[] = [];

        // Simple mock logic for test cases
        if (spec.includes('named Button') && spec.includes('src/components/Button.tsx')) {
            files.push({ name: 'Button', path: 'src/components/Button.tsx' });
        } else if (spec.includes('src/pages/home.tsx')) {
            files.push({ name: 'Home', path: 'src/pages/home.tsx' });
        } else if (spec.includes('Contact Page')) {
            files.push({ name: 'Contact', path: 'src/app/contact/page.tsx' });
        }

        return files;
    }

    /**
     * Mock code generator.
     */
    private generateContent(name: string, spec: string): string {
        const sanitizedName = this.sanitizeComponentName(name);
        const sanitizedSpec = this.sanitizeInput(spec);

        return '/**\n' +
            ' * Generated based on spec: ' + sanitizedSpec + '\n' +
            ' */\n' +
            'import React from \'react\';\n\n' +
            'export const ' + sanitizedName + ' = () => {\n' +
            '  return (\n' +
            '    <div>\n' +
            '      <h1>' + sanitizedName + ' Component</h1>\n' +
            '    </div>\n' +
            '  );\n' +
            '};\n\n' +
            'export default ' + sanitizedName + ';\n';
    }

    /**
     * Sanitizes component names to prevent code injection.
     */
    private sanitizeComponentName(name: string): string {
        // Only allow valid JavaScript identifiers
        const sanitized = name.replace(/[^a-zA-Z0-9_$]/g, '');

        // Ensure it starts with a letter, underscore, or dollar sign
        if (sanitized.length > 0 && /^[0-9]/.test(sanitized)) {
            return '_' + sanitized;
        }

        return sanitized || 'Component';
    }
}