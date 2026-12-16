"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { Progress } from "@/lib/lesson-types";

export type { Progress };

const listeners = new Set<() => void>();
const memory = new Map<string, string>();
const notify = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("hashchange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("hashchange", listener);
  };
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** 단계 완료, 체크 항목, 고른 카드, 입력값을 브라우저에 저장한다. 저장소를 쓸 수 없으면 새로고침 전까지만 유지된다. */
export function useProgress(key: string) {
  const raw = useSyncExternalStore(subscribe, () => readStorage(key) ?? memory.get(key) ?? null, () => null);
  const progress = useMemo<Progress>(() => {
    try {
      const parsed = raw ? (JSON.parse(raw) as Partial<Progress>) : {};
      return { done: parsed.done ?? [], checks: parsed.checks ?? {}, choices: parsed.choices ?? {}, customs: parsed.customs ?? {}, inputs: parsed.inputs ?? {} };
    } catch {
      return { done: [], checks: {}, choices: {}, customs: {}, inputs: {} };
    }
  }, [raw]);

  const update = useCallback((change: (current: Progress) => Progress) => {
    const value = JSON.stringify(change(progress));
    memory.set(key, value);
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // 비공개 창 등에서는 메모리에만 남긴다.
    }
    notify();
  }, [key, progress]);

  return { progress, update };
}

/** 주소의 #s3 같은 단계 표시를 읽는다. 단계가 없으면 빈 문자열이다. */
export function useStepHash() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const go = useCallback((id: string) => {
    window.history.pushState(null, "", `#${id}`);
    window.scrollTo({ top: 0 });
    notify();
  }, []);
  return { hash, go };
}

const noop = () => () => {};

/** 브라우저에서 저장된 진행을 읽을 수 있게 된 뒤에만 true. 첫 화면(서버 기준)에서는 false다. */
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}
