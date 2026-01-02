/**
 * 대시보드 통계 계산 유틸리티
 */

// 진행 중인 태스크 상태 목록
const ACTIVE_STATUSES = [
    'todo',
    'planning',
    'in-progress',
    'implementing_fix',
    'testing',
    'waiting_for_approval'
] as const;

/**
 * 진행 중인 태스크 수를 계산합니다.
 * @param tasks - 태스크 배열
 * @returns 진행 중인 태스크 수
 */
export function calculateActiveTasks(tasks: any[]): number {
    if (!Array.isArray(tasks)) return 0;
    return tasks.filter(t => ACTIVE_STATUSES.includes(t.status as any)).length;
}

/**
 * 시스템 상태를 판단합니다.
 * @param failedTasks - 실패한 태스크 수
 * @param highSeverityCount - 높은 심각도의 보안 취약점 수
 * @returns 시스템 상태 ('Optimal' | 'Warning' | 'Critical')
 */
export function calculateSystemHealth(
    failedTasks: number,
    highSeverityCount: number
): 'Optimal' | 'Warning' | 'Critical' {
    if (failedTasks > 0 && highSeverityCount > 0) return 'Critical';
    if (failedTasks > 0 || highSeverityCount > 0) return 'Warning';
    return 'Optimal';
}

/**
 * 워크플로우 성공률을 계산합니다.
 * @param completedTasks - 완료된 태스크 수
 * @param totalTasks - 전체 태스크 수
 * @returns 포맷팅된 성공률 문자열 (예: "95.5%")
 */
export function calculateWorkflowSuccess(
    completedTasks: number,
    totalTasks: number
): string {
    if (!totalTasks || totalTasks === 0) return '0%';
    const rate = (completedTasks / totalTasks) * 100;
    return `${rate.toFixed(1)}%`;
}
