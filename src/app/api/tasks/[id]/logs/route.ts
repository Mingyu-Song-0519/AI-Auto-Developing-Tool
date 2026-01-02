import { NextRequest } from 'next/server';
import { workflowEvents, LogEntry } from '@/core/workflow-orchestrator';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { id: taskId } = await context.params;

    // Create a readable stream for SSE
    const encoder = new TextEncoder();

    let isConnected = true;

    const stream = new ReadableStream({
        start(controller) {
            // Send initial connection message
            const initMessage = JSON.stringify({
                timestamp: new Date().toISOString(),
                level: 'info',
                message: `Connected to log stream for task ${taskId}`,
                taskId
            });
            controller.enqueue(encoder.encode(`data: ${initMessage}\n\n`));

            // Handler for log events
            const logHandler = (entry: LogEntry) => {
                if (!isConnected) return;

                try {
                    const data = JSON.stringify(entry);
                    controller.enqueue(encoder.encode(`data: ${data}\n\n`));
                } catch (error) {
                    console.error('Error sending SSE data:', error);
                }
            };

            // Listen for task-specific logs
            workflowEvents.on(`log:${taskId}`, logHandler);

            // Send heartbeat every 30 seconds to keep connection alive
            const heartbeatInterval = setInterval(() => {
                if (!isConnected) {
                    clearInterval(heartbeatInterval);
                    return;
                }
                try {
                    controller.enqueue(encoder.encode(`: heartbeat\n\n`));
                } catch (error) {
                    clearInterval(heartbeatInterval);
                    isConnected = false;
                }
            }, 30000);

            // Cleanup on close
            request.signal.addEventListener('abort', () => {
                isConnected = false;
                clearInterval(heartbeatInterval);
                workflowEvents.off(`log:${taskId}`, logHandler);
            });
        },
        cancel() {
            isConnected = false;
        }
    });

    return new Response(stream, {
        headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no', // Disable nginx buffering
        },
    });
}
