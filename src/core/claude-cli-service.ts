import { spawn, exec, ChildProcess } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';

import { RetryUtils } from './retry-utils';
import { workflowEvents, LogEntry } from './workflow-orchestrator';

const execPromise = promisify(exec);

// Helper to strip ANSI escape codes from strings
const stripAnsi = (str: string) => str.replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, '');

export class ClaudeCLIService {
    // Registry to track active processes by taskId
    private static activeProcesses = new Map<string, ChildProcess>();

    /**
     * Aborts the active process for a given task ID.
     * @param taskId The task ID to abort.
     * @returns True if a process was found and aborted, false otherwise.
     */
    public abort(taskId: string): boolean {
        const child = ClaudeCLIService.activeProcesses.get(taskId);
        if (child) {
            console.log(`[ClaudeCLIService] Aborting process for task ${taskId}`);
            child.kill(); // Send SIGTERM
            ClaudeCLIService.activeProcesses.delete(taskId);
            return true;
        }
        return false;
    }

    /**
     * Executes a prompt using the local Claude CLI with real-time streaming to the console.
     * @param prompt The prompt to send to Claude.
     * @param options Execution options.
     */
    async execute(prompt: string, options: { printOnly?: boolean; cwd?: string; taskId?: string } = { printOnly: true }): Promise<string> {
        const taskId = options.taskId;

        // Helper to emit log for web UI
        const emitLog = (level: LogEntry['level'], message: string) => {
            if (taskId) {
                // Keep the original indentation/spacing but trim only at level filter
                const entry: LogEntry = {
                    timestamp: new Date().toISOString(),
                    level,
                    message,
                    taskId
                };
                workflowEvents.emit('log', entry); // Emit to global stream
                workflowEvents.emit(`log:${taskId}`, entry); // Emit to task-specific stream
            }
        };

        return RetryUtils.runWithRetry<string>(async () => {
            return new Promise(async (resolve, reject) => {
                // Resolve the claude command path to avoid shell/path issues on Windows
                let command = 'claude';
                if (process.platform === 'win32') {
                    try {
                        const { stdout } = await execPromise('where claude');
                        const paths = stdout.trim().split('\r\n');
                        if (paths.length > 0) {
                            command = paths[0]; // Use the absolute path
                        }
                    } catch {
                        // Fallback
                    }
                }

                // Base arguments - always use -p for skipping trust dialogs
                const args = ['-p', prompt];

                // If implementation mode, explicitly enable tools and bypass permissions
                if (!options.printOnly) {
                    args.push('--tools', 'default');
                    args.push('--permission-mode', 'bypassPermissions');
                    // Add dangerously-skip-permissions for fully unattended execution (especially for external paths)
                    args.push('--dangerously-skip-permissions');
                }

                // If a specific working directory is provided, add it as a primary directory for Claude
                if (options.cwd) {
                    args.push('--add-dir', options.cwd);
                }

                console.log('\n[ClaudeCLI] >>> EXEC: ' + command + ' [prompt length: ' + prompt.length + ']');
                emitLog('info', `Claude CLI 실행을 시작합니다... (커맨드: ${path.basename(command)})`);

                // Use shell: false with the absolute path for maximum character integrity.
                const child = spawn(command, args, {
                    shell: false,
                    stdio: ['pipe', 'pipe', 'pipe'],
                    cwd: options.cwd || process.cwd()
                });

                // Register process if taskId is provided
                if (taskId) {
                    ClaudeCLIService.activeProcesses.set(taskId, child);
                }

                child.stdin.end();

                let stdoutData = '';
                let stderrData = '';

                // Handle data buffers for line-by-line processing
                let stdoutBuffer = '';
                let stderrBuffer = '';

                const processBuffer = (buffer: string, level: LogEntry['level']) => {
                    // Split by both \n and \r to handle progress bars and shell line resets
                    const lines = buffer.split(/\r?\n|\r/);
                    // The last part might be an incomplete line, return it to be buffered
                    const incompleteLine = lines.pop() || '';

                    lines.forEach(line => {
                        const cleanLine = stripAnsi(line).trim();
                        // Only ignore truly empty lines, preserve some special symbols
                        if (cleanLine || line.includes('│') || line.includes('├') || line.includes('└')) {
                            emitLog(level, cleanLine || line);
                        }
                    });

                    return incompleteLine;
                };

                child.stdout.on('data', (data) => {
                    const chunk = data.toString();
                    stdoutData += chunk;
                    process.stdout.write(chunk);

                    stdoutBuffer = processBuffer(stdoutBuffer + chunk, 'info');
                });

                child.stderr.on('data', (data) => {
                    const chunk = data.toString();
                    stderrData += chunk;
                    process.stderr.write(chunk);

                    stderrBuffer = processBuffer(stderrBuffer + chunk, 'warn');
                });

                child.on('close', (code) => {
                    // Remove from registry
                    if (taskId) {
                        ClaudeCLIService.activeProcesses.delete(taskId);
                    }

                    // Emit any remaining buffered data
                    if (stdoutBuffer) emitLog('info', stripAnsi(stdoutBuffer).trim());
                    if (stderrBuffer) emitLog('warn', stripAnsi(stderrBuffer).trim());

                    if (code === 0) {
                        console.log('\n[ClaudeCLI] <<< SUCCESS\n');
                        emitLog('info', 'Claude CLI 작업이 성공적으로 완료되었습니다.');

                        // Filter out the CLI greeting banner and common interactive menus
                        let filtered = stdoutData
                            .replace(/I'm ready to help![\s\S]*?What task can I help you with today\?/gi, '')
                            .replace(/I'm ready to help you with your software engineering tasks![\s\S]*?What would you like me to work on today\?/gi, '')
                            .replace(/I'm ready to help you with your software engineering tasks![\s\S]*?How can I assist you today\?/gi, '')
                            .replace(/What would you like me to work on today\?/gi, '')
                            .replace(/How can I assist you today\?/gi, '')
                            .replace(/What task can I help you with today\?/gi, '')
                            .replace(/You can ask me to:[\s\S]*?And much more!/gi, '')
                            .trim();

                        resolve(filtered);
                    } else {
                        console.error('\n[ClaudeCLI] <<< FAILED (Code: ' + code + ')\n');
                        emitLog('error', `Claude CLI 작업 중 오류가 발생했습니다. (종료 코드: ${code})`);
                        reject(new Error(stderrData || stdoutData || 'Claude CLI exited with code ' + code));
                    }
                });

                child.on('error', (err) => {
                    // Remove from registry
                    if (taskId) {
                        ClaudeCLIService.activeProcesses.delete(taskId);
                    }

                    console.error('[ClaudeCLI] Process error: ' + err.message);
                    emitLog('error', `프로세스 오류: ${err.message}`);
                    reject(err);
                });
            });
        }, {
            maxAttempts: 3,
            initialDelay: 2000,
            backoffFactor: 2,
            onRetry: (error, attempt, delay) => {
                console.warn(`[ClaudeCLI] Execution attempt ${attempt} failed: ${error.message}. Retrying in ${delay}ms...`);
                emitLog('warn', `실행 시도 ${attempt} 실패. ${delay}ms 후 재시도합니다...`);
            }
        });
    }
}