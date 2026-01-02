import { NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await req.json();
        const { status, projectId = 'default' } = body;

        if (!status) {
            return NextResponse.json({ error: 'Status is required' }, { status: 400 });
        }

        const db = createDbClient(projectId);

        const updatedTask = await db.update(tasksTable)
            .set({ status, updatedAt: new Date() })
            .where(eq(tasksTable.id, id))
            .returning();

        if (updatedTask.length === 0) {
            return NextResponse.json({ error: 'Task not found' }, { status: 404 });
        }

        return NextResponse.json(updatedTask[0]);
    } catch (error) {
        console.error('PATCH /api/tasks/[id]/status error:', error);
        return NextResponse.json({ error: 'Failed to update task status' }, { status: 500 });
    }
}
