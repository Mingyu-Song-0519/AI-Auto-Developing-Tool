import { NextResponse } from 'next/server';
import { SnapshotManager } from '@/core/snapshot-manager';

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const projectId = searchParams.get('projectId') || 'default';

        const manager = new SnapshotManager(projectId);
        const snapshots = await manager.listSnapshots();

        return NextResponse.json(snapshots);
    } catch (error) {
        console.error('[API] GET /api/snapshots error:', error);
        return NextResponse.json(
            { error: 'Failed to retrieve snapshots' },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { projectId = 'default', message } = body;

        if (!message || typeof message !== 'string') {
            return NextResponse.json(
                { error: 'Message is required' },
                { status: 400 }
            );
        }

        const manager = new SnapshotManager(projectId);
        const snapshotId = await manager.createSnapshot(message);

        return NextResponse.json({ snapshotId }, { status: 201 });
    } catch (error) {
        console.error('[API] POST /api/snapshots error:', error);
        return NextResponse.json(
            { error: 'Failed to create snapshot' },
            { status: 500 }
        );
    }
}
