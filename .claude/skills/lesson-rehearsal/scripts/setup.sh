#!/bin/sh
# 리허설용 학생 저장소를 만든다. N회차를 시작하기 직전 상태(N-1회차가 끝난 상태)를 재현한다.
# 사용법: sh setup.sh <회차> <출력 폴더>   예: sh setup.sh 2 _workspace/02/rehearsal/repo
set -e

session=$1
out=$2
root=$(cd "$(dirname "$0")/../../../.." && pwd)

if [ -z "$session" ] || [ -z "$out" ]; then
  echo "사용법: sh setup.sh <회차> <출력 폴더>" >&2
  exit 1
fi
if [ -e "$out" ]; then
  echo "이미 있는 폴더입니다: $out (다른 폴더를 지정하거나 직접 지우세요)" >&2
  exit 1
fi

mkdir -p "$out"
# 학생 템플릿을 Git 기록 없이 복사한다 (학생이 Use this template으로 받는 상태)
(cd "$root/student-template" && tar --exclude=.git -cf - .) | (cd "$out" && tar -xf -)

prev=$((session - 1))
if [ "$prev" -ge 1 ]; then
  ref=$(printf '%s/reference/after-%02d' "$root" "$prev")
  if [ ! -d "$ref" ]; then
    echo "기준 결과물이 없습니다: $ref (먼저 ${prev}회차 기준 결과물을 만드세요)" >&2
    exit 2
  fi
  cp -R "$ref/." "$out/"
  # 지난 회차에 적용했던 AI 지침이 남아 있는 상태
  (cd "$root" && npm run -s agents -- "$prev") > "$out/AGENTS.md"
fi

cd "$out"
git init -q -b main
git add -A
git -c user.name=rehearsal -c user.email=rehearsal@example.com commit -q -m "리허설 시작 상태 (${prev}회차 끝)"
echo "준비 완료: $out"
