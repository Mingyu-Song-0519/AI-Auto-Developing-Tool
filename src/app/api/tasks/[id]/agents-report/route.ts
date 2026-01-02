import { NextRequest, NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { id: taskId } = await context.params;
    const searchParams = request.nextUrl.searchParams;
    const projectId = searchParams.get('projectId') || 'default';

    try {
        const db = createDbClient(projectId);
        const result = await db
            .select({ agentReports: tasksTable.agentReports })
            .from(tasksTable)
            .where(eq(tasksTable.id, taskId))
            .get();

        if (!result) {
            return NextResponse.json({ error: 'Task not found' }, { status: 404 });
        }

        if (!result.agentReports) {
            return NextResponse.json({ reports: null });
        }

        return NextResponse.json({
            reports: JSON.parse(result.agentReports)
        });
    } catch (error) {
        console.error('Failed to fetch agent reports:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

