import { formatIssue, inspectLessons } from "../lib/lessons";

const results = inspectLessons();
let errorCount = 0;

for (const { file, issues } of results) {
  errorCount += issues.filter((issue) => issue.level === "error").length;
  console.log(issues.length ? `✗ ${file}` : `✓ ${file}`);
  for (const issue of issues) console.log(formatIssue(issue));
}

console.log(`\n교안 ${results.length}개 검사, 오류 ${errorCount}개`);
process.exit(errorCount ? 1 : 0);
