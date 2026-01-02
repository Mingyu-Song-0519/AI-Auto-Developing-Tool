'use client';

import React, { useState } from 'react';
import { Send, CheckCircle2, AlertCircle, RefreshCcw } from 'lucide-react';

/**
 * FeedbackTab Props
 * @param taskId - 작업 ID
 * @param projectId - 프로젝트 ID
 * @param taskStatus - 작업 상태 (testing일 때 수정 요청 가능)
 * @param onSubmitRefinement - 수정 요청 제출 콜백 (testing 상태에서 사용)
 */
interface FeedbackTabProps {
    taskId: string;
    projectId: string;
    taskStatus: string;
    onSubmitRefinement?: (feedback: string) => Promise<void>;
}

export function FeedbackTab({ taskId, projectId, taskStatus, onSubmitRefinement }: FeedbackTabProps) {
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [comment, setComment] = useState('');

    // testing 상태인지 확인 (수정 요청 제출 가능 여부)
    const isTestingPhase = taskStatus === 'testing';
    const canSubmitRefinement = isTestingPhase && onSubmitRefinement;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!comment.trim()) return;

        setSubmitting(true);
        setError(null);

        try {
            if (canSubmitRefinement) {
                // testing 상태: 수정 요청 제출
                await onSubmitRefinement(comment.trim());
            } else {
                // 다른 상태: 일반 피드백 저장 (사용하지 않음 - 계획안에 따라 제거)
                throw new Error('피드백 제출은 testing 상태에서만 가능합니다');
            }

            setComment('');
            setSuccess(true);
            setTimeout(() => setSuccess(false), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Submit failed');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="feedback-tab">
            <div className="feedback-form-section">
                <h3>{isTestingPhase ? '수정 요청' : '피드백'}</h3>

                {isTestingPhase && (
                    <div className="info-banner">
                        <RefreshCcw size={16} />
                        <span>AI가 생성한 결과물에 수정이 필요하시면 아래에 수정 사항을 입력해 주세요.</span>
                    </div>
                )}

                {!isTestingPhase && (
                    <div className="disabled-banner">
                        <AlertCircle size={16} />
                        <span>수정 요청은 Testing 단계에서만 가능합니다.</span>
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    {/* Comment */}
                    <div className="comment-section">
                        <label>{isTestingPhase ? '수정 사항' : '의견'}</label>
                        <textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder={isTestingPhase
                                ? '수정이 필요한 부분과 원하는 변경 사항을 구체적으로 입력해 주세요...'
                                : '피드백을 입력해 주세요...'
                            }
                            rows={6}
                            disabled={!isTestingPhase}
                        />
                    </div>

                    {/* Submit */}
                    <div className="submit-section">
                        {error && <span className="error"><AlertCircle size={14} /> {error}</span>}
                        {success && <span className="success"><CheckCircle2 size={14} /> 수정 요청이 제출되었습니다</span>}
                        <button
                            type="submit"
                            disabled={submitting || !comment.trim() || !isTestingPhase}
                            className={isTestingPhase ? 'refine-btn' : ''}
                        >
                            {isTestingPhase ? <RefreshCcw size={16} /> : <Send size={16} />}
                            {submitting
                                ? '제출 중...'
                                : (isTestingPhase ? '수정 요청 제출' : '피드백 제출')
                            }
                        </button>
                    </div>
                </form>
            </div>

            <style jsx>{`
                .feedback-tab {
                    display: flex;
                    flex-direction: column;
                    gap: 24px;
                }

                .feedback-form-section {
                    background: #f8f9fa;
                    border-radius: 8px;
                    padding: 20px;
                }

                h3 {
                    font-size: 16px;
                    font-weight: 600;
                    color: #172b4d;
                    margin: 0 0 16px 0;
                }

                .info-banner {
                    display: flex;
                    align-items: flex-start;
                    gap: 10px;
                    padding: 14px 16px;
                    background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
                    border-radius: 8px;
                    color: #1e40af;
                    font-size: 13px;
                    line-height: 1.5;
                    margin-bottom: 20px;
                }

                .disabled-banner {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 14px 16px;
                    background: #f3f4f6;
                    border-radius: 8px;
                    color: #6b7280;
                    font-size: 13px;
                    margin-bottom: 20px;
                }

                form {
                    display: flex;
                    flex-direction: column;
                    gap: 20px;
                }

                label {
                    display: block;
                    font-size: 12px;
                    font-weight: 600;
                    color: #6b778c;
                    margin-bottom: 8px;
                    text-transform: uppercase;
                }

                textarea {
                    width: 100%;
                    padding: 14px;
                    border: 1px solid #e1e4e8;
                    border-radius: 8px;
                    font-size: 14px;
                    font-family: inherit;
                    resize: vertical;
                    min-height: 120px;
                    line-height: 1.6;
                }

                textarea:focus {
                    outline: none;
                    border-color: #0052cc;
                    box-shadow: 0 0 0 3px rgba(0, 82, 204, 0.15);
                }

                textarea:disabled {
                    background: #f3f4f6;
                    cursor: not-allowed;
                    color: #9ca3af;
                }

                .submit-section {
                    display: flex;
                    align-items: center;
                    justify-content: flex-end;
                    gap: 12px;
                }

                .submit-section button {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 12px 24px;
                    background: #0052cc;
                    color: white;
                    border: none;
                    border-radius: 6px;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.15s;
                }

                .submit-section button.refine-btn {
                    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
                }

                .submit-section button:hover:not(:disabled) {
                    background: #0747a6;
                    transform: translateY(-1px);
                    box-shadow: 0 4px 12px rgba(0, 82, 204, 0.25);
                }

                .submit-section button.refine-btn:hover:not(:disabled) {
                    background: linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%);
                }

                .submit-section button:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                    transform: none;
                    box-shadow: none;
                }

                .error, .success {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    font-size: 13px;
                    font-weight: 500;
                }

                .error { color: #de350b; }
                .success { color: #00875a; }
            `}</style>
        </div>
    );
}

export default FeedbackTab;
