import { NextResponse } from 'next/server';
import { db, createDbClient } from '@/db/client';
import { projects } from '@/db/schema';
import crypto from 'crypto';

export async function GET() {
    try {
        const allProjects = await db.select().from(projects);
        return NextResponse.json(allProjects);
    } catch (error) {
        console.error('GET /api/projects error:', error);
        return NextResponse.json({ error: 'Failed to retrieve projects' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { name, description } = body;

        if (!name) {
            return NextResponse.json({ error: 'Project name is required' }, { status: 400 });
        }

        const id = crypto.randomUUID();
        const newProject = {
            id,
            name,
            description: description || '',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        // Insert into default DB (for project list)
        await db.insert(projects).values(newProject);

        // Also insert into the new project's own DB
        const projectDb = createDbClient(id);
        await projectDb.insert(projects).values(newProject);

        return NextResponse.json(newProject, { status: 201 });
    } catch (error) {
        console.error('POST /api/projects error:', error);
        return NextResponse.json({ error: 'Failed to create project' }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const projectId = searchParams.get('id');

        if (!projectId) {
            return NextResponse.json({ error: 'Project ID is required' }, { status: 400 });
        }

        // Prevent deleting the default project
        if (projectId === 'default') {
            return NextResponse.json({ error: 'Cannot delete default project' }, { status: 400 });
        }

        // Delete from default DB
        const { eq } = await import('drizzle-orm');
        await db.delete(projects).where(eq(projects.id, projectId));

        // Note: The project's own DB file can be manually deleted if needed
        // The project DB is stored as: data/projects/{projectId}.db

        console.log(`[Delete Project] Project ${projectId} deleted successfully`);

        return NextResponse.json({ success: true, message: 'Project deleted' });
    } catch (error) {
        console.error('DELETE /api/projects error:', error);
        return NextResponse.json({ error: 'Failed to delete project' }, { status: 500 });
    }
}
