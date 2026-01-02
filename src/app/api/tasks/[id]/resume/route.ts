import { NextRequest, NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';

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

        // Only allow resuming if task is paused
        if (task.status !== 'paused') {
            return NextResponse.json(
                { error: `Cannot resume task with status: ${task.status}. Task must be paused.` },
                { status: 400 }
            );
        }

        // Update task status back to in-progress
        await db.update(tasksTable)
            .set({
                status: 'in-progress',
                updatedAt: new Date()
            })
            .where(eq(tasksTable.id, taskId))
            .run();

        // TODO: In the future, integrate with WorkflowOrchestrator to restart execution
        // For now, we just update the status in the database

        console.log(`[Resume API] Task ${taskId} resumed successfully`);

        return NextResponse.json({
            success: true,
            message: 'Task resumed',
            previousStatus: 'paused',
            newStatus: 'in-progress'
        });
    } catch (error) {
        console.error('Error resuming task:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
