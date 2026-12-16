import Link from "next/link";

export default function NotFound() {
  return (
    <main className="home-main">
      <h1>교안을 찾을 수 없어요</h1>
      <p><Link href="/">회차 목록으로 돌아가기</Link></p>
    </main>
  );
}
