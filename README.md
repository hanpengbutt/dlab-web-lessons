# D·LAB 웹 수업 교안

중학생 대상 "AI와 함께 가족이 쓰는 웹 서비스 만들기" 15회차 수업의 교안 사이트입니다. 교안은 `lessons/NN.md` Markdown 파일로 쓰고, Next.js 앱이 같은 구조와 화면으로 보여 줍니다.

## 실행

```bash
npm install
npm run dev            # http://localhost:3000
```

| 주소 | 화면 |
| --- | --- |
| `/`, `/lessons/01` | 학생용 회차 목록과 교안 (활동을 완료해야 다음 단계가 열림) |
| `/teacher`, `/teacher/01` | 교사용 (모든 단계 이동, 단계별 시간, 교사 메모) |

## 폴더

- `lessons/`: 회차별 교안. 형식은 [`docs/교안-형식.md`](docs/교안-형식.md)
- `ai-guides/`: 학생 저장소의 `AGENTS.md`로 들어갈 AI 지침 (공통 + 회차)
- `docs/수업-운영-방식.md`: 수업 운영 규칙
- `public/`: 예시 페이지와 그림

학생 시작 저장소는 별도 저장소 [dlab-web-template](https://github.com/hanpengbutt/dlab-web-template)으로 관리합니다.

## 확인

```bash
npm run check:lessons  # 교안 형식 검사
npm run agents -- 1    # 1회차 AGENTS.md 출력
npm run typecheck && npm run lint && npm run build
```
