import { NextRequest, NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { tasks } from '@/db/schema';
import { inArray, eq } from 'drizzle-orm';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const taskIdsParam = searchParams.get('taskIds');
        const projectId = searchParams.get('projectId') || 'default';

        if (!taskIdsParam) {
            return NextResponse.json({ error: 'taskIds parameter is required' }, { status: 400 });
        }

        const taskIds = taskIdsParam.split(',').map(id => id.trim());
        const db = createDbClient(projectId);

        const results = await db.select()
            .from(tasks)
            .where(inArray(tasks.id, taskIds));

        const reports = results.reduce((acc, task) => {
            acc[task.id] = task.agentReports ? JSON.parse(task.agentReports) : {};
            return acc;
        }, {} as Record<string, any>);

        return NextResponse.json(reports);
    } catch (error) {
        console.error('Error fetching batch agent reports:', error);
        return NextResponse.json({ error: 'Failed to fetch batch agent reports' }, { status: 500 });
    }
}
