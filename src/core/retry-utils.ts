export interface RetryOptions {
    maxAttempts?: number;
    initialDelay?: number;
    maxDelay?: number;
    backoffFactor?: number;
    onRetry?: (error: any, attempt: number, delay: number) => void;
}

export class RetryUtils {
    /**
     * Executes a function with exponential backoff retry logic.
     * @param fn The async function to execute.
     * @param options Configuration options for retry behavior.
     */
    static async runWithRetry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
        const maxAttempts = options.maxAttempts ?? 3;
        const initialDelay = options.initialDelay ?? 1000;
        const maxDelay = options.maxDelay ?? 10000;
        const backoffFactor = options.backoffFactor ?? 2;

        let attempt = 1;
        let delay = initialDelay;

        while (true) {
            try {
                return await fn();
            } catch (error) {
                if (attempt >= maxAttempts) {
                    throw error;
                }

                if (options.onRetry) {
                    options.onRetry(error, attempt, delay);
                }

                await new Promise(resolve => setTimeout(resolve, delay));

                attempt++;
                delay = Math.min(delay * backoffFactor, maxDelay);
            }
        }
    }
}
