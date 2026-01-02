/**
 * AI 응답에서 DECISION 태그와 질문을 추출하는 유틸리티 함수들
 * @module question-extractor
 */

/**
 * DECISION 태그 타입 정의
 */
export type DecisionType = 'PROCEED' | 'REQUIRE_FEEDBACK' | 'NEED_CLARIFICATION' | 'COMPLEX' | 'SIMPLE' | 'NONE';

/**
 * parseDecisionTag 함수의 반환 타입
 */
export interface ParsedDecision {
    decision: DecisionType;
    content: string;
}

/**
 * 메타 패턴 목록 - 일반적인 인사말이나 형식적인 질문 (제외 대상)
 */
const META_PATTERNS: RegExp[] = [
    /어떤 도움/i,
    /도와드릴까요/i,
    /진행할까요/i,
    /시작할까요/i,
    /준비되었습니다/i,
    /what would you like/i,
    /how can I help/i,
    /shall we proceed/i,
    /ready to help/i,
];

/**
 * DECISION 태그를 파싱하는 정규식
 */
const DECISION_TAG_REGEX = /\[DECISION:\s*(PROCEED|REQUIRE_FEEDBACK|NEED_CLARIFICATION|COMPLEX|SIMPLE)\]/;

/**
 * 질문 추출을 위한 최소 문자 길이
 */
const MIN_QUESTION_LENGTH = 5;

/**
 * AI 응답에서 DECISION 태그를 파싱합니다.
 * 
 * @param response - AI 응답 문자열
 * @returns decision 타입과 태그가 제거된 내용
 * 
 * @example
 * ```typescript
 * const result = parseDecisionTag('[DECISION: PROCEED]\n# 기획서');
 * // { decision: 'PROCEED', content: '# 기획서' }
 * ```
 */
export function parseDecisionTag(response: string): ParsedDecision {
    if (!response) {
        return { decision: 'NONE', content: '' };
    }

    const match = response.match(DECISION_TAG_REGEX);

    if (!match) {
        return { decision: 'NONE', content: response };
    }

    const decision = match[1] as DecisionType;
    const content = response.replace(DECISION_TAG_REGEX, '').trim();

    return { decision, content };
}

/**
 * AI 응답에서 질문 목록을 추출합니다.
 * 
 * @param content - DECISION 태그가 제거된 내용
 * @returns 질문 문자열 배열
 * 
 * @example
 * ```typescript
 * const questions = extractQuestionsFromResponse('- 어떤 색상을 원하시나요?\n- 버튼 위치는?');
 * // ['어떤 색상을 원하시나요?', '버튼 위치는?']
 * ```
 */
export function extractQuestionsFromResponse(content: string): string[] {
    if (!content) {
        return [];
    }

    const questions: string[] = [];
    const lines = content.split('\n');

    for (const line of lines) {
        const trimmed = line.trim();
        let question = '';

        // 질문 마커 감지: ? 또는 리스트 형식
        // 리스트 마커 패턴: -, *, +, •, 숫자. (예: 1., 2.)
        const listMarkerRegex = /^(?:[-*+•]|\d+\.)\s+/;

        if (trimmed.endsWith('?') && trimmed.length > MIN_QUESTION_LENGTH) {
            // 리스트 마커 제거
            question = trimmed.replace(listMarkerRegex, '').trim();
        } else if (listMarkerRegex.test(trimmed)) {
            // 리스트 형식이지만 ?로 끝나지 않는 경우도 추출
            question = trimmed.replace(listMarkerRegex, '').trim();
        }

        // 메타 패턴 필터링 및 최소 길이 체크
        if (question && question.length >= MIN_QUESTION_LENGTH) {
            const isMetaPattern = META_PATTERNS.some(p => p.test(question));
            if (!isMetaPattern) {
                questions.push(question);
            }
        }
    }

    return questions;
}

/**
 * AI 응답이 피드백이 필요한 상태인지 확인합니다.
 * 
 * @param decision - 파싱된 DECISION 타입
 * @returns 피드백 필요 여부
 */
export function requiresFeedback(decision: DecisionType): boolean {
    return decision === 'REQUIRE_FEEDBACK' || decision === 'NEED_CLARIFICATION';
}
