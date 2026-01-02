import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';

export function migrateAgentReports() {
    const dbDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dbDir)) {
        console.log('No data directory found, skipping migration');
        return;
    }

    const dbFiles = fs.readdirSync(dbDir).filter(f => f.endsWith('.db'));

    for (const dbFile of dbFiles) {
        const dbPath = path.join(dbDir, dbFile);
        const db = new Database(dbPath);

        try {
            // tasks 테이블이 있는지 먼저 확인
            const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='tasks'").get();
            if (!tableExists) {
                console.log(`⏭️ tasks table does not exist in ${dbFile}, skipping.`);
                continue;
            }

            // agentReports 컬럼이 이미 있는지 확인
            const tableInfo = db.pragma('table_info(tasks)') as any[];
            const hasColumn = tableInfo.some((col: any) => col.name === 'agent_reports');

            if (!hasColumn) {
                console.log(`Adding agent_reports column to ${dbFile}...`);
                db.exec('ALTER TABLE tasks ADD COLUMN agent_reports TEXT');
                console.log(`✅ Migration complete for ${dbFile}`);
            } else {
                console.log(`⏭️ agent_reports column already exists in ${dbFile}`);
            }
        } catch (error) {
            console.error(`Error migrating ${dbFile}:`, error);
        } finally {
            db.close();
        }
    }
}

// CLI에서 직접 실행 가능
if (process.argv[1] && (process.argv[1].endsWith('add-agent-reports-column.ts') || process.argv[1].endsWith('add-agent-reports-column'))) {
    migrateAgentReports();
}
