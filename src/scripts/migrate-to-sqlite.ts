import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createDbClient } from '../db/client';
import { tasks as tasksTable, projects as projectsTable } from '../db/schema';

/**
 * Normalizes task data for checksum calculation.
 */
function calculateChecksum(data: any[]): string {
    const normalized = data.map(t => ({
        id: t.id,
        title: t.title,
        status: t.status
    })).sort((a, b) => a.id.localeCompare(b.id)); // Sort by ID to be order-independent

    const json = JSON.stringify(normalized);
    return crypto.createHash('sha256').update(json).digest('hex');
}

async function migrate() {
    const tasksJsonPath = path.join(process.cwd(), 'data', 'tasks.json');

    if (!existsSync(tasksJsonPath)) {
        console.error('❌ tasks.json not found in data directory.');
        process.exit(1);
    }

    try {
        // 1. Create Backup
        const timestamp = Date.now();
        const backupPath = `${tasksJsonPath}.backup.${timestamp}`;
        await fs.copyFile(tasksJsonPath, backupPath);
        console.log(`📡 Backup created: ${backupPath}`);

        // 2. Read tasks.json
        const rawData = await fs.readFile(tasksJsonPath, 'utf-8');
        const tasksData = JSON.parse(rawData);

        if (!Array.isArray(tasksData)) {
            throw new Error('Invalid tasks.json format. Expected an array.');
        }

        const checksumBefore = calculateChecksum(tasksData);
        console.log(`🔍 Checksum (before): ${checksumBefore}`);

        // 3. Initialize Database Client
        const db = createDbClient('default');

        // 4. Create Default Project if not exists
        const defaultProject = {
            id: 'default',
            name: 'Default Project',
            description: 'Automatically created during migration from tasks.json',
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        try {
            await db.insert(projectsTable).values(defaultProject).onConflictDoNothing();
            console.log('🏗️ Default project initialized.');
        } catch (err) {
            console.log('ℹ️ Default project already exists.');
        }

        // 5. Migrate Tasks
        console.log(`🚀 Migrating ${tasksData.length} tasks...`);

        for (const task of tasksData) {
            // Basic data transformation
            const migratedTask = {
                id: task.id || crypto.randomUUID(),
                projectId: 'default',
                title: task.title || 'Untitled Task',
                description: task.description || '',
                status: task.status || 'todo',
                plan: task.plan || task.spec || null, // Handle both legacy and intermediate names
                workingDir: task.workingDir || null,
                createdAt: task.createdAt ? new Date(task.createdAt) : new Date(),
                updatedAt: task.updatedAt ? new Date(task.updatedAt) : new Date(),
            };

            await db.insert(tasksTable).values(migratedTask).onConflictDoUpdate({
                target: tasksTable.id,
                set: {
                    title: migratedTask.title,
                    description: migratedTask.description,
                    status: migratedTask.status,
                    plan: migratedTask.plan,
                    workingDir: migratedTask.workingDir,
                    updatedAt: migratedTask.updatedAt
                }
            });
        }

        // 6. Verify with Checksum After
        const migratedTasks = await db.query.tasks.findMany({
            where: (tasks, { eq }) => eq(tasks.projectId, 'default')
        });

        const checksumAfter = calculateChecksum(migratedTasks);
        console.log(`🔍 Checksum (after):  ${checksumAfter}`);

        if (checksumBefore !== checksumAfter) {
            throw new Error(`Data integrity check failed! Before: ${checksumBefore}, After: ${checksumAfter}`);
        }

        console.log('✅ Migration successful! Data integrity verified.');

    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

migrate();
