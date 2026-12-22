# D·LAB 웹 수업 교안

중학생 대상 "AI 웹 프로젝트" 15회차 수업의 교안 사이트(Next.js)와 학생용 AI 지침을 관리하는 저장소다.

## 구조

- `lessons/NN.md`: 회차 교안. 형식은 `docs/교안-형식.md`를 따른다. 새 교안은 `lessons/_template.md`에서 시작한다.
- `ai-guides/common.md`, `ai-guides/sessions/NN.md`: 학생 저장소의 AGENTS.md로 들어갈 지침. 교안의 `::agents` 블록이 둘을 합친다.
- `docs/수업-운영-방식.md`: 수업 운영 규칙 (지침 전달, 기록, 교사 개입, Git 규칙)
- `student-template/`: 학생 시작 저장소의 원본. GitHub의 공개 템플릿 저장소 `dlab-web-template`과 연결된다. 학생은 1회차에 이 템플릿으로 자기 계정에 `dlab-web`을 만들어 클론한다. **교안 저장소에서는 .gitignore로 제외하고, 이 폴더 안에서 별도 Git 저장소로 관리한다.** 교안에서 `index.html`, `AGENTS.md`, `기록/`을 언급하면 이 폴더 내용과 맞는지 확인한다.
- `reference/after-NN/`: N회차를 마친 학생 저장소의 기준 결과물(템플릿과 달라진 파일만). 다음 회차 교안과 리허설의 출발점이다.
- `docs/교안-체크리스트.md`: 교안 검수 기준. 수업 준비·리허설에서 나온 피드백을 원리 형태로 쌓는다.
- `lib/parse-lesson.ts`: 교안 분석기. 블록 종류를 추가하면 `CONTAINER_DIRECTIVES`, `components/lesson/Markdown.tsx`, `docs/교안-형식.md`를 함께 고친다.

## 교안 작성 원칙

- 학생은 파이썬 기초 경험이 있는 중학생이고 웹·Git·AI 에이전트는 처음이다.
- 학생이 결정할 것은 교안에서 정해 주지 않는다. 예시와 선택지를 주고 학생이 고르게 한다.
- 초반 회차일수록 예시·카드·활동지를 많이 주고, 회차가 진행될수록 줄인다.
- 정답이나 지도 메모는 `:::teacher` 안에 둔다.
- 교안을 고친 뒤 `npm run check:lessons`로 형식을 검사한다.

## 확인 명령

```bash
npm run check:lessons
npm run typecheck
npm run lint
npm run build
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
