import { NextResponse } from 'next/server';
// Force rebuild trigger
import { SkillRegistry } from '@/core/skill-registry';
import { WorkflowOrchestrator } from '@/core/workflow-orchestrator';
import { ClaudeCLIService } from '@/core/claude-cli-service';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';
import path from 'path';

interface RequestBody {
    taskId: string;
    projectId?: string;
    useCLI?: boolean;
    action?: 'plan' | 'implement';
    feedback?: string;
}

export async function GET(req: Request) {
    return NextResponse.json({ message: "Workflow Execute API is Alive (GET)" });
}

export async function POST(req: Request) {
    try {
        const body: RequestBody = await req.json();
        const { taskId, projectId = 'default', useCLI, action = 'plan', feedback } = body;

        if (!taskId || typeof taskId !== 'string') {
            return NextResponse.json({ error: 'Invalid taskId' }, { status: 400 });
        }

        const projectRoot = process.cwd();
        const skillsDir = path.join(projectRoot, '.claude/skills');

        const db = createDbClient(projectId);

        // Check if task exists in DB
        const existingTasks = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).limit(1);
        const task = existingTasks[0];

        if (!task) {
            return NextResponse.json({ error: 'Task not found in database' }, { status: 404 });
        }

        const registry = new SkillRegistry();
        await registry.loadSkills(skillsDir);

        const claudeCLI = useCLI ? new ClaudeCLIService() : undefined;
        // Pass projectId to Orchestrator
        const orchestrator = new WorkflowOrchestrator(registry, projectRoot, claudeCLI, projectId);

        // Helper to run tasks in background and update status in SQLite
        const runInBackground = async (taskFn: () => Promise<any>, successStatus: string) => {
            try {
                const result = await taskFn();

                const updateData: any = {
                    updatedAt: new Date()
                };

                // Handle clarification_needed status from implementation
                if (result && result.status === 'clarification_needed') {
                    updateData.status = 'waiting_for_approval';
                    if (result.questions && result.questions.length > 0) {
                        updateData.questions = JSON.stringify(result.questions);
                    }
                    console.log(`[Background] Task ${taskId} requires clarification. Questions: ${result.questions?.length || 0}`);
                } else if (result && result.status === 'failure') {
                    updateData.status = 'failed';
                } else {
                    updateData.status = successStatus;
                }

                // Only update plan if action is 'plan' or if we are refining complex plan
                if (action === 'plan' && result && result.spec) {
                    updateData.plan = result.spec;
                }

                // Also handle questions from plan action
                if (action === 'plan' && result && result.questions) {
                    updateData.questions = JSON.stringify(result.questions);
                }

                await db.update(tasksTable)
                    .set(updateData)
                    .where(eq(tasksTable.id, taskId))
                    .run();

                console.log(`[Background] Task ${taskId} ${action} completed with status ${updateData.status} in DB`);
            } catch (err) {
                console.error(`[Background] Task ${taskId} ${action} failed:`, err);
                await db.update(tasksTable)
                    .set({ status: 'failed', updatedAt: new Date() })
                    .where(eq(tasksTable.id, taskId))
                    .run();
            }
        };

        if (action === 'plan') {
            await db.update(tasksTable)
                .set({ status: 'planning', updatedAt: new Date() })
                .where(eq(tasksTable.id, taskId))
                .run();

            const isImportTask = taskId.startsWith('import-');
            runInBackground(
                () => orchestrator.plan(taskId, task.title + ': ' + (task.description || ''), task.workingDir || undefined),
                isImportTask ? 'testing' : 'waiting_for_approval'
            );

            return NextResponse.json({ success: true, message: 'Planning started in background (SQLite)' });

        } else if (action === 'implement') {
            if (!task.plan) {
                return NextResponse.json({ error: 'Plan not generated yet' }, { status: 400 });
            }

            await db.update(tasksTable)
                .set({ status: 'in-progress', updatedAt: new Date() })
                .where(eq(tasksTable.id, taskId))
                .run();

            let augmentedPlan = task.plan;
            if (feedback) {
                augmentedPlan += '\n\n### User Feedback / clarifications:\n' + feedback;
            }

            runInBackground(
                () => orchestrator.implement(taskId, augmentedPlan, task.workingDir || undefined),
                'testing'
            );

            return NextResponse.json({ success: true, message: 'Implementation started in background (SQLite)' });

        } else if (action === 'refine') {
            if (!feedback) {
                return NextResponse.json({ error: 'Feedback required for refinement' }, { status: 400 });
            }

            await db.update(tasksTable)
                .set({ status: 'planning', updatedAt: new Date() })
                .where(eq(tasksTable.id, taskId))
                .run();

            const currentSpec = task.plan || '';

            (async () => {
                try {
                    const { spec, decision } = await orchestrator.refine(taskId, feedback, currentSpec);

                    if (decision === 'SIMPLE') {
                        console.log(`[API-Background] Simple feedback for ${taskId}. Auto-implementing.`);
                        await db.update(tasksTable)
                            .set({ status: 'implementing_fix', updatedAt: new Date() })
                            .where(eq(tasksTable.id, taskId))
                            .run();

                        const result = await orchestrator.implement(taskId, spec, task.workingDir || undefined);
                        await db.update(tasksTable)
                            .set({
                                status: result.status === 'success' ? 'testing' : 'failed',
                                updatedAt: new Date()
                            })
                            .where(eq(tasksTable.id, taskId))
                            .run();
                    } else {
                        console.log(`[API-Background] Complex feedback for ${taskId}. Update plan.`);
                        await db.update(tasksTable)
                            .set({
                                plan: spec,
                                status: 'waiting_for_approval',
                                updatedAt: new Date()
                            })
                            .where(eq(tasksTable.id, taskId))
                            .run();
                    }
                } catch (err) {
                    console.error(`[Background] Refine task ${taskId} failed:`, err);
                    await db.update(tasksTable)
                        .set({ status: 'failed', updatedAt: new Date() })
                        .where(eq(tasksTable.id, taskId))
                        .run();
                }
            })();

            return NextResponse.json({ success: true, message: 'Refinement started in background (SQLite)' });
        } else {
            return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
        }

    } catch (error) {
        console.error('Workflow API Error:', error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        return NextResponse.json({ error: errorMessage }, { status: 500 });
    }
}