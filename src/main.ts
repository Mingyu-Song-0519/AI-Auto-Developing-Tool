import { SkillRegistry } from './core/skill-registry';
import { WorkflowOrchestrator } from './core/workflow-orchestrator';
import { ClaudeCLIService } from './core/claude-cli-service';
import * as path from 'path';
import crypto from 'crypto';

async function main() {
    const userRequest = process.argv[2] || 'Create a contact page for my website.';
    const projectRoot = process.cwd();
    const skillsDir = path.join(projectRoot, '.claude/skills');

    console.log('=== AI Workflow System v2.1 (SQLite) ===');
    console.log('User Request: "' + userRequest + '"');
    console.log('========================================\n');

    try {
        // 1. Initialize Registry and load skills
        const registry = new SkillRegistry();
        await registry.loadSkills(skillsDir);

        // 2. Initialize Claude CLI (Optional but good for real execution)
        const claudeCLI = new ClaudeCLIService();

        // 3. Initialize Orchestrator
        // Use default project ID
        const orchestrator = new WorkflowOrchestrator(registry, projectRoot, claudeCLI, 'default');

        // 4. Create a temporary task ID for this CLI run
        const taskId = `cli-run-${crypto.randomUUID().substring(0, 8)}`;

        // 5. Plan
        console.log(`[Main] Planning task ${taskId}...`);
        const planResult = await orchestrator.plan(taskId, userRequest);

        if (planResult.questions) {
            console.log('\n[Main] Questions from AI:');
            planResult.questions.forEach(q => console.log(' - ' + q));
            console.log('\n(Since this is a CLI run, we cannot answer interactively. Exiting.)');
            return;
        }

        console.log('\n[Main] Plan created:\n', planResult.spec.substring(0, 200) + '...');

        // 6. Implement (Auto-approve for CLI demo)
        console.log(`\n[Main] Implementing task ${taskId}...`);
        const result = await orchestrator.implement(taskId, planResult.spec);

        if (result.status === 'success') {
            console.log('\n✅ Workflow completed successfully!');
            console.log('Created/Modified ' + result.artifacts.length + ' files.');
            console.log('Check CHANGELOG.md and walkthrough.md for details.');
        } else {
            console.log('\n❌ Workflow failed.');
            console.log(result.summary);
        }
    } catch (error) {
        console.error('Fatal error during execution:', error instanceof Error ? error.message : String(error));
        process.exit(1);
    }
}

main().catch((error) => {
    console.error('Unhandled error in main:', error instanceof Error ? error.message : String(error));
    process.exit(1);
});