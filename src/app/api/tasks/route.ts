import { NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import crypto from 'crypto';
import path from 'path';

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const projectId = searchParams.get('projectId') || 'default';

        const db = createDbClient(projectId);
        const tasks = await db.select().from(tasksTable).where(eq(tasksTable.projectId, projectId));

        return NextResponse.json(tasks);
    } catch (error: any) {
        console.error('GET /api/tasks error:', error);
        if (error.message?.includes('no such table')) {
            return NextResponse.json([]);
        }
        return NextResponse.json({ error: 'Failed to retrieve tasks' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const projectId = body.projectId || 'default';
        const title = body.title ? String(body.title).trim() : '';
        const description = body.description ? String(body.description).trim() : '';

        if (!title) {
            return NextResponse.json({ error: 'Title is required' }, { status: 400 });
        }

        const slug = title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '')
            .substring(0, 30);

        const shortId = crypto.randomBytes(2).toString('hex');
        const id = `${slug || 'task'}-${shortId}`;

        const newTask = {
            id,
            projectId,
            title,
            description,
            status: 'todo',
            createdAt: new Date(),
            updatedAt: new Date(),
            workingDir: body.workingDir || path.join(process.cwd(), 'tasks', id)
        };

        const db = createDbClient(projectId);
        await db.insert(tasksTable).values(newTask);

        return NextResponse.json(newTask, { status: 201 });
    } catch (error: any) {
        console.error('POST /api/tasks error:', error);
        return NextResponse.json({ error: 'Failed to create task' }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get('id');
        const projectId = searchParams.get('projectId') || 'default';
        const clearDone = searchParams.get('clearDone') === 'true';

        const db = createDbClient(projectId);

        if (clearDone) {
            await db.delete(tasksTable).where(
                and(
                    eq(tasksTable.projectId, projectId),
                    eq(tasksTable.status, 'done')
                )
            );
        } else if (id) {
            await db.delete(tasksTable).where(
                and(
                    eq(tasksTable.projectId, projectId),
                    eq(tasksTable.id, id)
                )
            );
        } else {
            return NextResponse.json({ error: 'ID or clearDone parameter required' }, { status: 400 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('DELETE /api/tasks error:', error);
        return NextResponse.json({ error: 'Failed to delete task(s)' }, { status: 500 });
    }
}