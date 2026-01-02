import { NextRequest, NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { snapshots } from '@/db/schema';
import { eq } from 'drizzle-orm';

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { id: snapshotId } = await context.params;
    const searchParams = request.nextUrl.searchParams;
    const projectId = searchParams.get('projectId') || 'default';
    const compareToId = searchParams.get('compareTo');

    try {
        const db = createDbClient(projectId);

        // Get the current snapshot
        const currentSnapshot = await db
            .select()
            .from(snapshots)
            .where(eq(snapshots.id, snapshotId))
            .get();

        if (!currentSnapshot) {
            return NextResponse.json({ error: 'Snapshot not found' }, { status: 404 });
        }

        // Parse current state
        let currentState: Record<string, string> = {};
        try {
            currentState = JSON.parse(currentSnapshot.state);
        } catch (e) {
            return NextResponse.json({ error: 'Invalid snapshot state format' }, { status: 500 });
        }

        // If no compareToId, return just the current snapshot files
        if (!compareToId) {
            return NextResponse.json({
                snapshot: {
                    id: currentSnapshot.id,
                    message: currentSnapshot.message,
                    createdAt: currentSnapshot.createdAt,
                },
                files: Object.keys(currentState).map(file => ({
                    path: file,
                    content: currentState[file],
                    status: 'current'
                }))
            });
        }

        // Get the comparison snapshot
        const compareSnapshot = await db
            .select()
            .from(snapshots)
            .where(eq(snapshots.id, compareToId))
            .get();

        if (!compareSnapshot) {
            return NextResponse.json({ error: 'Comparison snapshot not found' }, { status: 404 });
        }

        let compareState: Record<string, string> = {};
        try {
            compareState = JSON.parse(compareSnapshot.state);
        } catch (e) {
            return NextResponse.json({ error: 'Invalid comparison snapshot state format' }, { status: 500 });
        }

        // Calculate diff between two snapshots
        const allFiles = new Set([...Object.keys(currentState), ...Object.keys(compareState)]);
        const diffs: Array<{
            path: string;
            oldContent: string | null;
            newContent: string | null;
            status: 'added' | 'removed' | 'modified' | 'unchanged';
        }> = [];

        for (const file of allFiles) {
            const oldContent = compareState[file] || null;
            const newContent = currentState[file] || null;

            let status: 'added' | 'removed' | 'modified' | 'unchanged';
            if (!oldContent && newContent) {
                status = 'added';
            } else if (oldContent && !newContent) {
                status = 'removed';
            } else if (oldContent !== newContent) {
                status = 'modified';
            } else {
                status = 'unchanged';
            }

            // Only include files that have changes
            if (status !== 'unchanged') {
                diffs.push({
                    path: file,
                    oldContent,
                    newContent,
                    status
                });
            }
        }

        return NextResponse.json({
            currentSnapshot: {
                id: currentSnapshot.id,
                message: currentSnapshot.message,
                createdAt: currentSnapshot.createdAt,
            },
            compareSnapshot: {
                id: compareSnapshot.id,
                message: compareSnapshot.message,
                createdAt: compareSnapshot.createdAt,
            },
            diffs,
            summary: {
                added: diffs.filter(d => d.status === 'added').length,
                removed: diffs.filter(d => d.status === 'removed').length,
                modified: diffs.filter(d => d.status === 'modified').length,
                total: diffs.length
            }
        });
    } catch (error) {
        console.error('Failed to get snapshot diff:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
