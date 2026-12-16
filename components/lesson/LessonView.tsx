"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Lesson, LessonView as View } from "@/lib/lesson-types";
import { unmetRequirements } from "@/lib/lesson-blocks";
import { DlabLogo } from "@/components/DlabLogo";
import { Markdown } from "./Markdown";
import { LessonContext } from "./lesson-context";
import { useHydrated, useProgress, useStepHash } from "./use-progress";

export function LessonView({ lesson, view = "student" }: { lesson: Lesson; view?: View }) {
  const { meta, steps, agentsGuide } = lesson;
  const { progress, update } = useProgress(`dlab-web:${view}:${meta.session}`);
  const [menuOpen, setMenuOpen] = useState(false);

  const isTeacher = view === "teacher";
  const done = useMemo(() => new Set(progress.done), [progress.done]);
  // 학생은 앞에서부터 이어서 완료한 단계의 바로 다음 단계까지만 열린다. 교사는 모든 단계가 열려 있다.
  let reachable = isTeacher ? steps.length - 1 : 0;
  while (reachable < steps.length - 1 && done.has(steps[reachable].id)) reachable++;

  const { hash, go } = useStepHash();
  const requested = steps.findIndex((step) => step.id === hash);
  // 주소에 단계가 없으면 학생은 진행하던 단계, 교사는 첫 단계에서 시작한다.
  const index = requested < 0 ? (isTeacher ? 0 : reachable) : Math.min(requested, reachable);
  const step = steps[index];

  // 주소에 단계가 없거나 아직 열리지 않은 단계(#s5 등)면 지금 보이는 단계로 고정해 둔다.
  // 고정하지 않으면 완료를 누르는 순간 열린 단계가 바뀌면서 저절로 다음 단계로 넘어간다.
  // 저장된 진행을 읽기 전에 고정하면 첫 단계로 잘못 고정되므로 읽은 뒤에만 한다.
  const hydrated = useHydrated();
  useEffect(() => {
    if (hydrated && (requested < 0 || requested > reachable)) window.history.replaceState(null, "", `#${step.id}`);
  }, [hydrated, requested, reachable, step.id]);

  const isLast = index === steps.length - 1;
  const isDone = done.has(step.id);
  const percent = Math.round((steps.filter((item) => done.has(item.id)).length / steps.length) * 100);

  const unmet = useMemo(() => unmetRequirements(step.nodes, progress), [step.nodes, progress]);
  const canComplete = !isDone && unmet.length === 0;

  const context = useMemo(() => ({
    session: meta.session,
    agentsGuide,
    progress,
    update,
  }), [meta.session, agentsGuide, progress, update]);

  function select(id: string) {
    setMenuOpen(false);
    go(id);
  }

  // 완료는 한 번만 누를 수 있고 되돌리지 않는다.
  function complete() {
    if (!canComplete) return;
    update((value) => ({ ...value, done: value.done.includes(step.id) ? value.done : [...value.done, step.id] }));
  }

  return (
    <div className="lesson">
      <header className="lesson-header">
        <Link href={isTeacher ? "/teacher" : "/"} className="brand">
          <DlabLogo />
          <span className="brand-name">웹 수업</span>
        </Link>
        <div className="header-title">
          <span className="header-session">{meta.session}회차</span>
          <span className="header-name">{meta.title}</span>
        </div>
        {isTeacher && <span className="badge badge-teacher">교사용</span>}
        {!isTeacher && (
          <div className="progress" aria-label={`전체 진행률 ${percent}%`}>
            <div className="progress-text"><span>전체 진행률</span><strong>{percent}%</strong></div>
            <div className="progress-track"><div className="progress-bar" style={{ width: `${percent}%` }} /></div>
          </div>
        )}
      </header>

      <div className="lesson-body">
        <nav className={`steps ${menuOpen ? "open" : ""}`} aria-label="오늘의 학습 단계">
          <button type="button" className="steps-toggle" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen}>
            <span>{step.label} · {step.title}</span>
            <span aria-hidden>{menuOpen ? "닫기" : "단계 보기"}</span>
          </button>
          <div className="steps-panel">
            <p className="steps-eyebrow">학습 순서</p>
            <p className="steps-heading">오늘의 학습 단계</p>
            <ol className="step-list">
              {steps.map((item, itemIndex) => {
                const locked = itemIndex > reachable;
                const status = item.id === step.id ? "current" : !isTeacher && done.has(item.id) ? "done" : locked ? "locked" : "todo";
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`step-item ${status}`}
                      onClick={() => select(item.id)}
                      disabled={locked}
                      aria-current={status === "current" ? "step" : undefined}
                      title={locked ? "앞 단계 활동을 완료하면 열려요" : undefined}
                    >
                      <span className="step-mark" aria-hidden>{status === "done" ? "✓" : null}</span>
                      <span className="step-text">
                        <span className="step-label">
                          {item.label}
                          {isTeacher && item.minutes !== null && <span className="step-minutes"> · {item.minutes}분</span>}
                        </span>
                        <span className="step-title">{item.title}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </nav>

        <main className="step">
          <div className="step-top">
            <p className="step-eyebrow">{step.label}</p>
            <p className="step-count">{index + 1} / {steps.length}</p>
          </div>
          <h1 className="step-heading">{step.title}</h1>
          <hr className="step-divider" />
          <article className="content">
            <LessonContext.Provider value={context}>
              <Markdown nodes={step.nodes} />
            </LessonContext.Provider>
          </article>

          {!isTeacher && <div className="complete">
            <button type="button" className={`complete-toggle ${isDone ? "checked" : ""}`} onClick={complete} disabled={!canComplete} aria-pressed={isDone}>
              <span className="complete-mark" aria-hidden>{isDone ? "✓" : null}</span>
              활동을 완료했어요
            </button>
            {!isDone && unmet.length > 0 && <p className="complete-hint">남은 활동: {unmet.join(" · ")}</p>}
            {/* 완료한 단계도 고칠 수 있다. 고친 뒤 빠진 게 생기면 알려 주지만 다음 단계를 다시 잠그지는 않는다. */}
            {isDone && unmet.length > 0 && <p className="complete-hint">완료한 뒤에 바뀌어서 남은 활동이 있어요: {unmet.join(" · ")}</p>}
          </div>}

          <div className="step-nav">
            <button type="button" className="button button-secondary" onClick={() => go(steps[index - 1].id)} disabled={index === 0}>이전</button>
            {isTeacher ? (
              !isLast && <button type="button" className="button button-dark" onClick={() => go(steps[index + 1].id)}>다음 단계 →</button>
            ) : isLast ? (
              isDone
                ? <Link href="/" className="button button-dark">수업 마치기 →</Link>
                : <button type="button" className="button button-dark" disabled>수업 마치기 →</button>
            ) : (
              <button type="button" className="button button-dark" onClick={() => go(steps[index + 1].id)} disabled={!isDone}>다음 단계 →</button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
