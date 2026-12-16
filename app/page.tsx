import { LessonList } from "@/components/course/LessonList";
import { getLessonMetas } from "@/lib/lessons";

export default function Home() {
  return <LessonList lessons={getLessonMetas()} />;
}
