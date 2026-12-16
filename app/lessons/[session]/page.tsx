import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonView } from "@/components/lesson/LessonView";
import { getLesson, getLessonFiles } from "@/lib/lessons";

export const dynamicParams = false;

export function generateStaticParams() {
  return getLessonFiles().map(({ session }) => ({ session: String(session).padStart(2, "0") }));
}

export async function generateMetadata({ params }: PageProps<"/lessons/[session]">): Promise<Metadata> {
  const { session } = await params;
  const lesson = getLesson(Number(session));
  return { title: lesson ? `${lesson.meta.session}회차 ${lesson.meta.title}` : "교안을 찾을 수 없음" };
}

export default async function StudentLesson({ params }: PageProps<"/lessons/[session]">) {
  const { session } = await params;
  const lesson = getLesson(Number(session));
  if (!lesson) notFound();
  return <LessonView lesson={lesson} />;
}
