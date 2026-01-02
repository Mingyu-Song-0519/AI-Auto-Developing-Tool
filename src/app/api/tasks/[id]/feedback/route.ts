import { NextRequest, NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { tasks as tasksTable } from '@/db/schema';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';

interface FeedbackEntry {
    id: string;
    rating?: number;
    comment: string;
    createdAt: string;
    type: 'positive' | 'negative' | 'neutral';
}

interface AgentReportsWithFeedback {
    security?: unknown;
    testing?: unknown;
    design?: unknown;
    feedback?: FeedbackEntry[];
}

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const projectId = searchParams.get('projectId');

        if (!projectId) {
            return NextResponse.json({ error: 'projectId required' }, { status: 400 });
        }

        const db = createDbClient(projectId);
        const taskId = (await params).id;

        const task = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();

        if (!task) {
            return NextResponse.json({ error: 'Task not found' }, { status: 404 });
        }

        // Parse feedback from agentReports JSON
        let feedback: FeedbackEntry[] = [];
        try {
            if (task.agentReports) {
                const parsed: AgentReportsWithFeedback = JSON.parse(task.agentReports);
                feedback = parsed.feedback || [];
            }
        } catch {
            // Parsing failed
        }

        return NextResponse.json({ feedback });
    } catch (error) {
        console.error('Error fetching feedback:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

export async function POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const body = await request.json();
        const { projectId, rating, comment, type } = body;

        if (!projectId) {
            return NextResponse.json({ error: 'projectId required' }, { status: 400 });
        }

        if (!comment || !comment.trim()) {
            return NextResponse.json({ error: 'comment required' }, { status: 400 });
        }

        const db = createDbClient(projectId);
        const taskId = (await params).id;

        const task = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();

        if (!task) {
            return NextResponse.json({ error: 'Task not found' }, { status: 404 });
        }

        // Parse existing agentReports
        let agentReports: AgentReportsWithFeedback = {};
        try {
            if (task.agentReports) {
                agentReports = JSON.parse(task.agentReports);
            }
        } catch {
            agentReports = {};
        }

        // Initialize feedback array if not exists
        if (!agentReports.feedback) {
            agentReports.feedback = [];
        }

        // Add new feedback entry
        const newEntry: FeedbackEntry = {
            id: crypto.randomBytes(8).toString('hex'),
            rating,
            comment: comment.trim(),
            createdAt: new Date().toISOString(),
            type: type || 'neutral'
        };

        agentReports.feedback.unshift(newEntry); // Add to beginning

        // Update task with new agentReports
        await db.update(tasksTable)
            .set({ agentReports: JSON.stringify(agentReports) })
            .where(eq(tasksTable.id, taskId))
            .run();

        return NextResponse.json({ success: true, feedback: newEntry });
    } catch (error) {
        console.error('Error saving feedback:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
