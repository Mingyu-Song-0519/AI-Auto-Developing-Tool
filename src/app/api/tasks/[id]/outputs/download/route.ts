import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const projectId = searchParams.get('projectId');
        const requestedFile = searchParams.get('file');

        if (!projectId) {
            return NextResponse.json({ error: 'projectId required' }, { status: 400 });
        }

        if (!requestedFile) {
            return NextResponse.json({ error: 'file parameter required' }, { status: 400 });
        }

        const db = createDbClient(projectId);
        const taskId = (await params).id;

        // Get task to find working directory
        const task = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();

        if (!task || !task.workingDir) {
            return NextResponse.json({ error: 'Task not found' }, { status: 404 });
        }

        // CRITICAL: Path Traversal Protection
        const baseDir = path.resolve(task.workingDir);
        const requestedPath = path.resolve(baseDir, requestedFile);

        // Validate that requested path is within the working directory
        if (!requestedPath.startsWith(baseDir)) {
            console.warn(`[SECURITY] Path traversal attempt blocked: ${requestedFile}`);
            return NextResponse.json({ error: 'Access denied' }, { status: 403 });
        }

        // Check if file exists and is a file
        try {
            const stats = await fs.stat(requestedPath);
            if (!stats.isFile()) {
                return NextResponse.json({ error: 'Not a file' }, { status: 400 });
            }
        } catch {
            return NextResponse.json({ error: 'File not found' }, { status: 404 });
        }

        // Read and return file
        const fileBuffer = await fs.readFile(requestedPath);
        const filename = path.basename(requestedPath);

        // Determine content type based on extension
        const ext = path.extname(filename).toLowerCase();
        const contentTypes: Record<string, string> = {
            '.txt': 'text/plain',
            '.html': 'text/html',
            '.css': 'text/css',
            '.js': 'application/javascript',
            '.json': 'application/json',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.pdf': 'application/pdf',
            '.zip': 'application/zip',
        };
        const contentType = contentTypes[ext] || 'application/octet-stream';

        return new NextResponse(fileBuffer, {
            headers: {
                'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
                'Content-Type': contentType,
                'Content-Length': fileBuffer.length.toString(),
            },
        });
    } catch (error) {
        console.error('Error downloading file:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
