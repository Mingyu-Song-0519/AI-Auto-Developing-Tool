import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const projects = sqliteTable('projects', {
    id: text('id').primaryKey(),
    name: text('name').notNull().unique(),
    description: text('description'),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const tasks = sqliteTable('tasks', {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    status: text('status').notNull(),
    plan: text('plan'), // Renamed from spec for frontend compatibility
    workingDir: text('working_dir'),
    diagnostic: text('diagnostic'), // JSON string for error details
    agentReports: text('agent_reports'), // JSON string for structured agent analysis results
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

export const snapshots = sqliteTable('snapshots', {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    state: text('state').notNull(), // JSON string
    message: text('message'),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});
