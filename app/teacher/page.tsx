import type { Metadata } from "next";
import { LessonList } from "@/components/course/LessonList";
import { getLessonMetas } from "@/lib/lessons";

export const metadata: Metadata = { title: "교사용", robots: { index: false } };

export default function TeacherHome() {
  return <LessonList lessons={getLessonMetas()} view="teacher" />;
}
