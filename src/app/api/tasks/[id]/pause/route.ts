import { NextRequest, NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';

import { ClaudeCLIService } from '@/core/claude-cli-service';

export async function POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const body = await request.json();
        const projectId = body.projectId;

        if (!projectId) {
            return NextResponse.json({ error: 'projectId required' }, { status: 400 });
        }

        const db = createDbClient(projectId);
        const taskId = (await params).id;

        // Get current task
        const task = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();

        if (!task) {
            return NextResponse.json({ error: 'Task not found' }, { status: 404 });
        }

        // Only allow pausing if task is in-progress or implementing_fix
        const pausableStatuses = ['in-progress', 'implementing_fix', 'planning', 'testing'];
        if (!pausableStatuses.includes(task.status)) {
            return NextResponse.json(
                { error: `Cannot pause task with status: ${task.status}` },
                { status: 400 }
            );
        }

        // Update task status to paused
        await db.update(tasksTable)
            .set({
                status: 'paused',
                updatedAt: new Date()
            })
            .where(eq(tasksTable.id, taskId))
            .run();

        // Abort active Claude CLI process if exists
        const claudeCLI = new ClaudeCLIService();
        const wasAborted = claudeCLI.abort(taskId);
        if (wasAborted) {
            console.log(`[Pause API] Active process for task ${taskId} was aborted.`);
        }

        console.log(`[Pause API] Task ${taskId} paused successfully`);

        return NextResponse.json({
            success: true,
            message: 'Task paused',
            previousStatus: task.status,
            newStatus: 'paused'
        });
    } catch (error) {
        console.error('Error pausing task:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
