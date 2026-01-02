import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Creates a Drizzle database client for a specific project.
 * Each project gets its own SQLite database file for isolation.
 */
export function createDbClient(projectId: string) {
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }

    const dbPath = path.join(dataDir, `${projectId}.db`);
    const isNewDb = !fs.existsSync(dbPath);
    const sqlite = new Database(dbPath);

    // Enable WAL mode for better performance
    sqlite.pragma('journal_mode = WAL');

    // Initialize schema for new databases
    if (isNewDb) {
        console.log(`[DB] Initializing schema for new project: ${projectId}`);

        // Create projects table
        sqlite.exec(`
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY NOT NULL,
                name TEXT NOT NULL UNIQUE,
                description TEXT,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS projects_name_unique ON projects(name);
        `);

        // Create tasks table
        sqlite.exec(`
            CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY NOT NULL,
                project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                description TEXT,
                status TEXT NOT NULL,
                plan TEXT,
                working_dir TEXT,
                diagnostic TEXT,
                agent_reports TEXT,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );
        `);

        // Create snapshots table
        sqlite.exec(`
            CREATE TABLE IF NOT EXISTS snapshots (
                id TEXT PRIMARY KEY NOT NULL,
                project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
                state TEXT NOT NULL,
                message TEXT,
                created_at INTEGER NOT NULL
            );
        `);

        console.log(`[DB] Schema initialized successfully for ${projectId}`);
    }

    return drizzle(sqlite, { schema });
}

/**
 * Default client for system-wide projects management.
 */
export const db = createDbClient('default');

