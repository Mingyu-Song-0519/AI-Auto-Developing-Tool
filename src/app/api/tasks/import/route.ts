import { NextResponse } from 'next/server';
import { SkillRegistry } from '@/core/skill-registry';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { externalPath, title, projectId = 'default' } = body;

        if (!externalPath) {
            return NextResponse.json({ error: 'External path is required' }, { status: 400 });
        }

        // Validate path
        try {
            const stats = await fs.stat(externalPath);
            if (!stats.isDirectory()) {
                return NextResponse.json({ error: 'Path is not a directory' }, { status: 400 });
            }
        } catch (e) {
            return NextResponse.json({ error: 'Could not access the external path' }, { status: 400 });
        }

        const projectRoot = process.cwd();
        const skillsDir = path.join(projectRoot, '.claude/skills');
        const db = createDbClient(projectId);

        // Generate meaningful ID
        const slug = (title || path.basename(externalPath))
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .substring(0, 30);
        const shortId = crypto.randomBytes(2).toString('hex');
        const taskId = `import-${slug}-${shortId}`;

        // Create initial task in SQLite
        const newTask = {
            id: taskId,
            projectId,
            title: title || `Import: ${path.basename(externalPath)}`,
            description: `Imported project from ${externalPath}`,
            status: 'todo', // Just added to TODO, not analyzing yet
            workingDir: externalPath,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        await db.insert(tasksTable).values(newTask);

        return NextResponse.json(newTask, { status: 201 });

        return NextResponse.json(newTask, { status: 201 });

    } catch (error) {
        console.error('POST /api/tasks/import error:', error);
        return NextResponse.json({ error: 'Failed to import project' }, { status: 500 });
    }
}
