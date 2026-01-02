import { NextResponse } from 'next/server';
import { SnapshotManager } from '@/core/snapshot-manager';

export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await req.json();
        const { projectId = 'default' } = body;

        const manager = new SnapshotManager(projectId);

        const startTime = Date.now();
        await manager.restoreSnapshot(id);
        const duration = Date.now() - startTime;

        return NextResponse.json({
            success: true,
            duration,
            message: `Restored in ${duration}ms`,
        });
    } catch (error) {
        console.error('[API] POST /api/snapshots/[id]/restore error:', error);

        if (error instanceof Error && error.message === 'Snapshot not found') {
            return NextResponse.json(
                { error: 'Snapshot not found' },
                { status: 404 }
            );
        }

        return NextResponse.json(
            { error: 'Failed to restore snapshot' },
            { status: 500 }
        );
    }
}
