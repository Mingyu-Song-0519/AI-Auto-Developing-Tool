# 완성작 재수정 및 외부 프로젝트 인계 기능 구현 계획

본 계획서는 이미 완료된 작업을 다시 열어 수정하고, 외부에서 작성된 기존 프로젝트를 불러와 AI가 분석 및 유지보수할 수 있도록 시스템을 확장하는 방안을 기술합니다.

## 제안 사항

### 1. 전역 작업 경로 관리 (Global Path Mapping)
- 현재 모든 작업은 `tasks/[taskId]` 고정 경로에서 실행됩니다.
- 이를 개선하여 `tasks.json`에 `workingDir` 필드를 추가하고, 내부 작업일 경우 기본값, 외부 프로젝트일 경우 사용자 지정 경로를 사용하도록 합니다.

### 2. 코드 인계(Ingestion) 및 역설계(Reverse Specs)
- **외부 데이터 읽기**: `fs`와 `glob`을 활용하여 외부 폴더의 프로젝트 구조와 주요 파일 내용을 추출합니다.
- **사양서 생성**: 분석된 코드 베이스를 `PlanningAgent`에 전달하여 기존 기능을 요약한 전문 사양서(Plan)를 생성합니다.

## 변경 사항

### [Backend/Core]
#### [MODIFY] [planning-agent.ts](file:///D:/Developing%20works/AI-auto-develop-tool/src/agents/planning-agent.ts)
- `analyzeExistingProject(dir: string)` 메서드 추가: 폴더 구조 분석 및 기존 기능 요약 수행.
#### [MODIFY] [workflow-orchestrator.ts](file:///D:/Developing%20works/AI-auto-develop-tool/src/core/workflow-orchestrator.ts)
- 태스크별 작업 디렉토리를 `tasks.json`의 `workingDir` 참조하도록 로직 유연화.
#### [NEW] [import-api](file:///D:/Developing%20works/AI-auto-develop-tool/src/app/api/tasks/import/route.ts)
- 외부 프로젝트 경로를 받아 태스크를 생성하고 초기 분석을 트리거하는 전용 API.

### [Frontend/UI]
#### [MODIFY] [kanban/page.tsx](file:///D:/Developing%20works/AI-auto-develop-tool/src/app/kanban/page.tsx)
- `Finished` 컬럼에 '수정 요청' 버튼 추가.
- '외부 프로젝트 가져오기' 모달 및 입력 폼 추가.
- 외부 프로젝트 태스크에 대한 식별 UI (Badge 등) 추가.

## 검증 계획
### 자동화 테스트
- 임의의 외부 Node.js/Python 프로젝트 폴더를 대상으로 분석 명령 수행 후 `plan` 생성 여부 확인.
- `done` 상태의 가짜 태스크를 생성하고 수정 요청 시 `implementing_fix` 상태로 전환 및 실제 파일 변경 확인.

### 수동 검증
- 실제 외부 폴더 경로를 입력하여 데이터베이스(tasks.json)에 정상 등록되고 분석 모달이 뜨는지 확인.
- '최종 완성'된 태스크를 다시 열어 수정을 요청했을 때 기존 2단계 기획 프로세스가 정상 작동하는지 확인.
