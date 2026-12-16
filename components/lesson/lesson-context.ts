"use client";

import { createContext, useContext } from "react";
import type { Progress } from "@/lib/lesson-types";

type LessonContextValue = {
  session: number;
  agentsGuide: string | null;
  progress: Progress;
  update: (change: (current: Progress) => Progress) => void;
};

export const LessonContext = createContext<LessonContextValue>({
  session: 0,
  agentsGuide: null,
  progress: { done: [], checks: {}, choices: {}, customs: {}, inputs: {} },
  update: () => {},
});

export const useLesson = () => useContext(LessonContext);
