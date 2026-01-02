import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';

interface OutputFile {
    name: string;
    path: string;
    size: number;
    type: 'file' | 'directory';
    extension?: string;
}

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const projectId = searchParams.get('projectId');

        if (!projectId) {
            return NextResponse.json({ error: 'projectId required' }, { status: 400 });
        }

        const db = createDbClient(projectId);
        const taskId = (await params).id;

        // Get task to find working directory
        const task = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();

        if (!task) {
            return NextResponse.json({ error: 'Task not found' }, { status: 404 });
        }

        const workingDir = task.workingDir;

        if (!workingDir) {
            return NextResponse.json({ files: [] });
        }

        // Check if directory exists
        try {
            await fs.access(workingDir);
        } catch {
            return NextResponse.json({ files: [] });
        }

        // Read directory contents
        const entries = await fs.readdir(workingDir, { withFileTypes: true });

        const files: OutputFile[] = await Promise.all(
            entries.map(async (entry) => {
                const fullPath = path.join(workingDir, entry.name);
                let size = 0;

                if (entry.isFile()) {
                    const stats = await fs.stat(fullPath);
                    size = stats.size;
                }

                return {
                    name: entry.name,
                    path: entry.name, // Relative path only for security
                    size,
                    type: entry.isDirectory() ? 'directory' : 'file',
                    extension: entry.isFile() ? path.extname(entry.name).slice(1) : undefined
                } as OutputFile;
            })
        );

        // Sort: directories first, then files alphabetically
        files.sort((a, b) => {
            if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
            return a.name.localeCompare(b.name);
        });

        return NextResponse.json({ files, workingDir });
    } catch (error) {
        console.error('Error fetching outputs:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
