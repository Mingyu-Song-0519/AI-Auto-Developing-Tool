/**
 * Task status count result interface
 */
export interface TaskCountResult {
    todo: number;
    planning: number;
    inProgress: number;
    testing: number;
    done: number;
    failed: number;
    total: number;
}

/**
 * Task interface for count calculation
 */
interface Task {
    id: string;
    status?: string;
}

/**
 * Calculates the count of tasks by their status
 * @param tasks - Array of tasks to count
 * @returns Object containing counts for each status and total
 */
export function calculateTaskCounts(tasks: Task[] | null | undefined): TaskCountResult {
    const result: TaskCountResult = {
        todo: 0,
        planning: 0,
        inProgress: 0,
        testing: 0,
        done: 0,
        failed: 0,
        total: 0
    };

    if (!tasks || !Array.isArray(tasks)) {
        return result;
    }

    for (const task of tasks) {
        result.total++;

        switch (task.status) {
            case 'todo':
                result.todo++;
                break;
            case 'planning':
            case 'waiting_for_approval':
                result.planning++;
                break;
            case 'in-progress':
            case 'implementing_fix':
                result.inProgress++;
                break;
            case 'testing':
                result.testing++;
                break;
            case 'done':
                result.done++;
                break;
            case 'failed':
                result.failed++;
                break;
            default:
                // Unknown status - still count in total
                break;
        }
    }

    return result;
}
