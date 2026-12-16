import fs from "node:fs";
import path from "node:path";
import { parseLesson } from "./parse-lesson";
import type { Lesson, LessonIssue, LessonMeta, LessonView } from "./lesson-types";

const lessonsRoot = path.join(process.cwd(), "lessons");
const guidesRoot = path.join(process.cwd(), "ai-guides");

const pad = (session: number) => String(session).padStart(2, "0");

/** `lessons/01.md` 형식의 교안 파일 목록 (`_`로 시작하는 파일은 제외) */
export function getLessonFiles(): { session: number; file: string }[] {
  if (!fs.existsSync(lessonsRoot)) return [];
  return fs.readdirSync(lessonsRoot)
    .map((file) => ({ file, match: /^(\d{2})\.md$/.exec(file) }))
    .filter((entry): entry is { file: string; match: RegExpExecArray } => entry.match !== null)
    .map(({ file, match }) => ({ session: Number(match[1]), file: path.join(lessonsRoot, file) }))
    .sort((a, b) => a.session - b.session);
}

/** 학생 저장소의 AGENTS.md에 그대로 붙여 넣을 지침 (공통 지침 + 회차 지침) */
export function getAgentsGuide(session: number): string | null {
  const commonPath = path.join(guidesRoot, "common.md");
  const sessionPath = path.join(guidesRoot, "sessions", `${pad(session)}.md`);
  if (!fs.existsSync(commonPath) || !fs.existsSync(sessionPath)) return null;
  const common = fs.readFileSync(commonPath, "utf8").trim();
  const sessionGuide = fs.readFileSync(sessionPath, "utf8").trim();
  return [
    `<!-- ${session}회차 AI 지침. 교안 사이트에서 복사한 내용이에요. 직접 고치지 마세요. -->`,
    common,
    "---",
    sessionGuide,
    "",
  ].join("\n\n");
}

/** 교안을 읽고 검사한다. 오류가 있으면 빌드가 멈추도록 예외를 던진다. */
export function getLesson(session: number, view: LessonView = "student"): Lesson | null {
  const entry = getLessonFiles().find((item) => item.session === session);
  if (!entry) return null;
  const { meta, steps, issues, usesAgents } = parseLesson(fs.readFileSync(entry.file, "utf8"), view);
  const agentsGuide = usesAgents ? getAgentsGuide(session) : null;
  const errors = [...issues, ...checkAgents(session, usesAgents)].filter((issue) => issue.level === "error");
  if (errors.length || !meta) {
    throw new Error(`${path.basename(entry.file)} 교안 형식 오류\n${errors.map(formatIssue).join("\n")}`);
  }
  return { meta, steps, agentsGuide };
}

export function getLessonMetas(): LessonMeta[] {
  return getLessonFiles()
    .map(({ session }) => getLesson(session)?.meta)
    .filter((meta): meta is LessonMeta => Boolean(meta));
}

/** 교안 분석기: 모든 교안의 형식 문제를 모은다 */
export function inspectLessons(): { file: string; issues: LessonIssue[] }[] {
  return getLessonFiles().map(({ session, file }) => {
    const { meta, issues, usesAgents } = parseLesson(fs.readFileSync(file, "utf8"));
    const all = [...issues, ...checkAgents(session, usesAgents)];
    if (meta && meta.session !== session) all.push({ level: "error", message: `파일 번호(${pad(session)})와 머리말 session(${meta.session})이 달라요.` });
    return { file: path.relative(process.cwd(), file), issues: all };
  });
}

function checkAgents(session: number, usesAgents: boolean): LessonIssue[] {
  if (!usesAgents || getAgentsGuide(session)) return [];
  return [{ level: "error", message: `::agents를 쓰려면 ai-guides/common.md와 ai-guides/sessions/${pad(session)}.md가 필요해요.` }];
}

export function formatIssue(issue: LessonIssue) {
  const where = issue.line ? `${issue.line}행: ` : "";
  return `  [${issue.level === "error" ? "오류" : "확인"}] ${where}${issue.message}`;
}
