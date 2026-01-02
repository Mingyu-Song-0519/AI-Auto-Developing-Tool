# AI Auto Developing Tool

**AI Auto Developing Tool**은 AI 에이전트를 활용하여 소프트웨어 개발 프로세스를 자동화하고 효율화하는 지능형 개발 보조 도구입니다. Next.js 기반의 직관적인 Kanban 인터페이스를 통해 작업을 관리하고, Claude CLI와 연동하여 실제 코딩 작업을 AI가 수행합니다.

## 🚀 주요 기능 (Key Features)

- **AI 주도 개발 (Agent-Driven Development)**: 기획(Planning), 구현(Implementation), 검증(Verification) 등 개발의 각 단계를 AI 에이전트가 수행합니다.
- **Kanban 보드 인터페이스**: 작업의 상태(할 일, 진행 중, 테스트, 완료 등)를 Kanban 보드 형태로 시각화하여 관리할 수 있습니다.
- **인터랙티브 피드백 루프**: AI가 구현 중 모호한 요구사항을 발견하면 사용자에게 질문(`NEED_CLARIFICATION`)을 던지고, 사용자의 답변을 통해 즉각적으로 계획을 수정합니다.
- **작업 요약 (Walkthrough)**: 복잡한 터미널 로그 대신, AI가 수행한 작업 내역을 요약된 마크다운(Markdown) 형태로 제공하여 쉽게 파악할 수 있습니다.
- **안전한 로컬 파일 제어**: 로컬 파일 시스템에 직접 접근하여 코드를 읽고 수정하며, Git을 통한 버전 관리를 지원합니다.

## 🛠 기술 스택 (Tech Stack)

| 구분 | 기술 |
|------|------|
| **Framework** | Next.js 15 (App Router) |
| **Language** | TypeScript |
| **UI Library** | React 19, Tailwind CSS, Lucide React |
| **Database** | SQLite (Better-SQLite3), Drizzle ORM |
| **AI Integration** | Claude CLI, Model Context Protocol (MCP) |
| **Testing** | Playwright, Jest |

## 📦 시작하기 (Getting Started)

### 사전 요구사항 (Prerequisites)
- **Node.js**: v18.0.0 이상
- **Claude CLI**: 사전에 설치 및 인증 필요

### 설치 및 실행 (Installation)

1. **저장소 클론**
   ```bash
   git clone https://github.com/Mingyu-Song-0519/AI-Auto-Developing-Tool.git
   cd AI-Auto-Developing-Tool
   ```

2. **의존성 설치**
   ```bash
   npm install
   ```

3. **데이터베이스 마이그레이션**
   SQLite 데이터베이스를 초기화합니다.
   ```bash
   npm run migrate
   ```

4. **개발 서버 실행**
   ```bash
   npm run dev
   ```

5. **애플리케이션 접속**
   웹 브라우저에서 `http://localhost:3000`으로 접속하여 AI Auto Developing Tool을 사용해 보세요.

## 📝 라이선스 (License)

이 프로젝트는 현재 별도의 라이선스가 명시되어 있지 않습니다. (ISC License 기준 `package.json` 참고)
