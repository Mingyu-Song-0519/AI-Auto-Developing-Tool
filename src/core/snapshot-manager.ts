import { createDbClient } from '../db/client';
import { tasks, snapshots } from '../db/schema';
import { eq, desc } from 'drizzle-orm';
import crypto from 'crypto';

export interface Snapshot {
    id: string;
    message: string | null;
    createdAt: Date;
}

export class SnapshotManager {
    constructor(private projectId: string) { }

    /**
     * Create a snapshot of current project state
     * @param message User-provided description of the snapshot
     * @returns Snapshot ID
     */
    async createSnapshot(message: string): Promise<string> {
        const db = createDbClient(this.projectId);

        // 1. Get all tasks for this project
        const currentTasks = await db
            .select()
            .from(tasks)
            .where(eq(tasks.projectId, this.projectId));

        // 2. Serialize to JSON
        const state = JSON.stringify(currentTasks);

        // 3. Insert snapshot record
        const snapshot = await db
            .insert(snapshots)
            .values({
                id: crypto.randomUUID(),
                projectId: this.projectId,
                state,
                message,
                createdAt: new Date(),
            })
            .returning();

        console.log(`[SnapshotManager] ✅ Created snapshot: ${snapshot[0].id} (${currentTasks.length} tasks)`);
        return snapshot[0].id;
    }

    /**
     * Restore project to a previous snapshot state
     * @param snapshotId ID of the snapshot to restore
     */
    async restoreSnapshot(snapshotId: string): Promise<void> {
        const db = createDbClient(this.projectId);

        // 1. Get snapshot
        const snapshotResult = await db
            .select()
            .from(snapshots)
            .where(eq(snapshots.id, snapshotId))
            .limit(1);

        if (!snapshotResult[0]) {
            throw new Error('Snapshot not found');
        }

        const snapshot = snapshotResult[0];

        // 2. Create auto-backup before restore
        console.log('[SnapshotManager] 💾 Creating auto-backup before restore...');
        await this.createSnapshot('Auto-backup before restore');

        // 3. Delete all current tasks for this project
        await db.delete(tasks).where(eq(tasks.projectId, this.projectId));

        // 4. Restore tasks from snapshot
        const restoredTasks = JSON.parse(snapshot.state);

        // Optimize insert: use single batch insert if possible, or loop if necessary
        // Drizzle supports batch insert.
        if (restoredTasks.length > 0) {
            // Need to ensure createdAt/updatedAt are Date objects if they were serialized as strings
            const formattedTasks = restoredTasks.map((t: any) => ({
                ...t,
                createdAt: new Date(t.createdAt),
                updatedAt: new Date(t.updatedAt),
                projectId: this.projectId // Ensure projectId matches (though it should be the same)
            }));

            // Batch insert is faster
            await db.insert(tasks).values(formattedTasks);
        }

        console.log(`[SnapshotManager] ✅ Restored ${restoredTasks.length} tasks from snapshot ${snapshotId}`);
    }

    /**
     * List all snapshots for this project
     * @returns Array of snapshots, sorted by createdAt (newest first)
     */
    async listSnapshots(): Promise<Snapshot[]> {
        const db = createDbClient(this.projectId);

        const snapshotList = await db
            .select({
                id: snapshots.id,
                message: snapshots.message,
                createdAt: snapshots.createdAt,
            })
            .from(snapshots)
            .where(eq(snapshots.projectId, this.projectId))
            .orderBy(desc(snapshots.createdAt));

        return snapshotList;
    }
}
