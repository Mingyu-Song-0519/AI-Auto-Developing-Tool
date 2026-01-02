import fs from 'fs/promises';
import path from 'path';

async function rollback() {
    const dataDir = path.join(process.cwd(), 'data');
    const tasksJsonPath = path.join(dataDir, 'tasks.json');
    const dbPath = path.join(dataDir, 'default.db');
    const dbWalPath = path.join(dataDir, 'default.db-wal');
    const dbShmPath = path.join(dataDir, 'default.db-shm');

    try {
        const files = await fs.readdir(dataDir);
        const backups = files
            .filter(f => f.startsWith('tasks.json.backup.'))
            .sort((a, b) => b.localeCompare(a)); // Newest first

        if (backups.length === 0) {
            console.error('❌ No backup files found to rollback.');
            return;
        }

        const latestBackup = path.join(dataDir, backups[0]);
        console.log(`🔄 Rolling back to latest backup: ${latestBackup}`);

        // 1. Restore tasks.json
        await fs.copyFile(latestBackup, tasksJsonPath);
        console.log('✅ tasks.json restored.');

        // 2. Remove SQLite files
        const filesToDelete = [dbPath, dbWalPath, dbShmPath];
        for (const f of filesToDelete) {
            if (await fs.stat(f).catch(() => null)) {
                await fs.unlink(f);
                console.log(`🗑️ Removed ${path.basename(f)}`);
            }
        }

        console.log('✅ Rollback complete. System returned to JSON file mode.');
    } catch (error) {
        console.error('❌ Rollback failed:', error);
    }
}

rollback();
