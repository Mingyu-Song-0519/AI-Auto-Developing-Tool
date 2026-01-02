import { NextRequest, NextResponse } from 'next/server';
import { createDbClient } from '@/db/client';
import { tasks } from '@/db/schema';
import { eq } from 'drizzle-orm';
import type { AgentReports } from '@/types/agent-reports';

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId') || 'default';

    try {
        const db = createDbClient(projectId);

        // Fetch all tasks for this project
        const allTasks = await db.select()
            .from(tasks)
            .where(eq(tasks.projectId, projectId));

        // Aggregate statistics
        const summary = {
            totalTasks: allTasks.length,
            completedTasks: allTasks.filter(t => t.status === 'success' || t.status === 'completed').length,
            failedTasks: allTasks.filter(t => t.status === 'failure' || t.status === 'failed').length,
            averageCoverage: 0,
            totalVulnerabilities: 0,
            highSeverityCount: 0,
            mediumSeverityCount: 0,
            lowSeverityCount: 0,
            averageDesignScore: 0,
            timestamp: new Date().toISOString()
        };

        let totalCoverage = 0;
        let coverageCount = 0;
        let totalDesignScore = 0;
        let designCount = 0;

        const tasksWithReports = allTasks.map(task => {
            let reports: AgentReports = {};
            if (task.agentReports) {
                try {
                    reports = JSON.parse(task.agentReports);

                    // Security
                    if (reports.security) {
                        summary.totalVulnerabilities += reports.security.vulnerabilities.length;
                        if (reports.security.severity === 'CRITICAL' || reports.security.severity === 'HIGH') summary.highSeverityCount++;
                        else if (reports.security.severity === 'MEDIUM') summary.mediumSeverityCount++;
                        else summary.lowSeverityCount++;
                    }

                    // Testing
                    if (reports.testing) {
                        totalCoverage += reports.testing.coverage;
                        coverageCount++;
                    }

                    // Design
                    if (reports.design) {
                        totalDesignScore += reports.design.score;
                        designCount++;
                    }
                } catch (e) {
                    console.error(`Failed to parse reports for task ${task.id}:`, e);
                }
            }

            return {
                id: task.id,
                title: task.title,
                status: task.status,
                updatedAt: task.updatedAt,
                reports
            };
        });

        if (coverageCount > 0) summary.averageCoverage = Math.round(totalCoverage / coverageCount);
        if (designCount > 0) summary.averageDesignScore = Math.round(totalDesignScore / designCount);

        return NextResponse.json({
            summary,
            projects: [{ id: projectId, name: projectId }], // Minimal for now
            tasks: tasksWithReports
        });
    } catch (error: any) {
        console.error('Error in /api/reports:', error);

        // Handle case where tables are not yet created (newly created project)
        if (error.message?.includes('no such table')) {
            return NextResponse.json({
                summary: {
                    totalTasks: 0,
                    completedTasks: 0,
                    failedTasks: 0,
                    averageCoverage: 0,
                    totalVulnerabilities: 0,
                    highSeverityCount: 0,
                    mediumSeverityCount: 0,
                    lowSeverityCount: 0,
                    averageDesignScore: 0,
                    timestamp: new Date().toISOString()
                },
                projects: [{ id: projectId, name: projectId }],
                tasks: []
            });
        }

        return NextResponse.json({ error: 'Failed to aggregate reports' }, { status: 500 });
    }
}