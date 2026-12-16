import { getAgentsGuide } from "../lib/lessons";

// 사용법: npm run agents -- 1  → 1회차 AGENTS.md 전체를 출력한다.
const session = Number(process.argv[2]);
const guide = Number.isInteger(session) ? getAgentsGuide(session) : null;

if (!guide) {
  console.error("회차 번호를 확인하세요. 예: npm run agents -- 1");
  process.exit(1);
}
process.stdout.write(guide);
