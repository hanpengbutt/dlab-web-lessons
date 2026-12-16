import Link from "next/link";
import type { LessonMeta } from "@/lib/lesson-types";
import { DlabLogo } from "@/components/DlabLogo";

const pad = (session: number) => String(session).padStart(2, "0");

export function LessonList({ lessons, view = "student" }: { lessons: LessonMeta[]; view?: "student" | "teacher" }) {
  const base = view === "teacher" ? "/teacher" : "/lessons";
  return (
    <div className="home">
      <header className="home-header">
        <DlabLogo />
        <span className="brand-name">웹 수업</span>
        {view === "teacher" && <span className="badge badge-teacher">교사용</span>}
      </header>
      <main className="home-main">
        <h1>우리 가족 웹 서비스 만들기</h1>
        <p className="home-summary">AI와 함께 가족이 쓰는 웹 서비스를 만들어요. 오늘 수업의 회차를 골라 시작해요.</p>
        <ol className="lesson-cards">
          {lessons.map((lesson) => (
            <li key={lesson.session}>
              <Link href={`${base}/${pad(lesson.session)}`} className="lesson-card">
                <span className="lesson-card-session">{lesson.session}회차</span>
                <span className="lesson-card-title">{lesson.title}</span>
                <span className="lesson-card-summary">{lesson.summary}</span>
                {view === "teacher" && <span className={`badge ${lesson.status === "ready" ? "badge-ready" : ""}`}>{lesson.status === "ready" ? "완성" : "작성 중"}</span>}
              </Link>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
