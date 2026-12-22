#!/bin/sh
# 교안이나 AI 지침을 고친 직후 형식 검사를 실행한다. 오류가 있으면 Claude에게 결과를 돌려준다(exit 2).
file=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(JSON.parse(s).tool_input?.file_path??"")}catch{}})')

case "$file" in
  */lessons/*.md | */ai-guides/*.md) ;;
  *) exit 0 ;;
esac

cd "$CLAUDE_PROJECT_DIR" || exit 0
if ! out=$(npm run -s check:lessons 2>&1); then
  printf '교안 형식 검사 실패 (%s 수정 후):\n%s\n' "$file" "$out" >&2
  exit 2
fi
