import { parse as parseYaml } from "yaml";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
// 한국어 조사가 바로 붙은 **굵게**(예: **설치(Install)**를)도 굵게로 읽는다.
import remarkCjkFriendly from "remark-cjk-friendly";
import { SHEET_PLACEHOLDER } from "./lesson-blocks";
import type { BlockOption, LessonIssue, LessonMeta, LessonStep, LessonView, MdNode } from "./lesson-types";

/** 교안에서 쓸 수 있는 블록. 이름과 화면에 보이는 기본 제목 */
export const CONTAINER_DIRECTIVES: Record<string, string> = {
  try: "직접 해보기",
  ask: "AI에게 이렇게 요청해 보기",
  concept: "핵심 개념",
  tip: "도움말",
  warning: "주의",
  check: "오늘의 기록",
  teacher: "교사 메모",
  choose: "카드 고르기",
  tags: "태그 카드",
  prompt: "AI에게 보낼 요청 만들기",
  sheet: "활동지",
  request: "AI에게 보낼 요청",
  palette: "분위기 예시",
};
export const LEAF_DIRECTIVES = ["agents", "prompt-list", "example"];

/** 프롬프트 틀에서 학생 입력으로 바뀌는 자리 */
export const PROMPT_PLACEHOLDERS = ["{덩어리}", "{내용}", "{태그}"];

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

type RawNode = MdNode & { data?: { directiveLabel?: boolean }; position?: { start?: { line?: number } } };

export type ParsedLesson = { meta: LessonMeta | null; steps: LessonStep[]; issues: LessonIssue[]; usesAgents: boolean };

function textOf(node: MdNode): string {
  if (node.value !== undefined) return node.value;
  return (node.children ?? []).map(textOf).join("");
}

/** 프롬프트 틀용 글자. `코드`는 백틱을 살리고 문단은 줄로 나눈다. */
function templateText(node: MdNode): string {
  if (node.type === "inlineCode") return `\`${node.value ?? ""}\``;
  if (node.type === "break") return "\n";
  if (node.value !== undefined) return node.value;
  const inner = (node.children ?? []).map(templateText);
  return node.type === "root" ? inner.join("\n") : inner.join("");
}

/** `- 이름 | 설명 | #배경 #글자 #포인트 | 글꼴 이름 | font-family | 메모(선택)` 목록을 분위기 카드로 읽는다. */
function parsePalette(body: MdNode[], issues: LessonIssue[], line?: number): BlockOption[] {
  const items = body.filter((child) => child.type === "list").flatMap((list) => list.children ?? []);
  if (!items.length) issues.push({ level: "error", message: ':::palette에는 "- 이름 | 설명 | #배경 #글자 #포인트 | 글꼴 이름 | font-family" 목록이 필요해요.', line });
  return items.map((item) => {
    const [name = "", description = "", colors = "", fontName = "", fontFamily = "", note = ""] = textOf(item).split("|").map((part) => part.trim());
    const [background = "", text = "", point = ""] = colors.split(/\s+/);
    if (![background, text, point].every((color) => HEX_COLOR.test(color))) issues.push({ level: "error", message: `:::palette "${name}"의 색은 #배경 #글자 #포인트처럼 6자리 색 코드 세 개로 적어요.`, line });
    if (!name || !fontName || !fontFamily) issues.push({ level: "error", message: `:::palette "${name}"에 이름, 글꼴 이름, font-family가 모두 필요해요.`, line });
    return { name, description, hint: colors, palette: { background, text, point, fontName, fontFamily, note } };
  });
}

/** `- 이름 | 설명 | 힌트` 목록을 항목으로 읽는다. */
function parseOptions(body: MdNode[], name: string, issues: LessonIssue[], line?: number): BlockOption[] {
  const items = body.filter((child) => child.type === "list").flatMap((list) => list.children ?? []);
  if (!items.length) issues.push({ level: "error", message: `:::${name}에는 "- 이름 | 설명 | 힌트" 목록이 필요해요.`, line });
  const options = items.map((item) => {
    const [optionName = "", description = "", hint = ""] = textOf(item).split("|").map((part) => part.trim());
    return { name: optionName, description, hint };
  });
  if (options.some((option) => !option.name)) issues.push({ level: "error", message: `:::${name}에 이름이 빈 항목이 있어요.`, line });
  const names = options.map((option) => option.name);
  if (new Set(names).size !== names.length) issues.push({ level: "error", message: `:::${name}에 이름이 같은 항목이 있어요.`, line });
  return options;
}

function parseMeta(raw: string, issues: LessonIssue[]): { meta: LessonMeta | null; body: string; bodyLineOffset: number } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (!match) {
    issues.push({ level: "error", message: "맨 위에 --- 로 감싼 머리말(session, title, summary)이 필요해요." });
    return { meta: null, body: raw, bodyLineOffset: 0 };
  }
  const data = (parseYaml(match[1]) ?? {}) as Record<string, unknown>;
  const session = Number(data.session);
  const title = typeof data.title === "string" ? data.title.trim() : "";
  const summary = typeof data.summary === "string" ? data.summary.trim() : "";
  const duration = data.duration === undefined ? 100 : Number(data.duration);
  const status = data.status === undefined ? "draft" : data.status;
  if (!Number.isInteger(session) || session < 1) issues.push({ level: "error", message: "머리말 session은 1 이상의 정수여야 해요." });
  if (!title) issues.push({ level: "error", message: "머리말 title이 비어 있어요." });
  if (!summary) issues.push({ level: "error", message: "머리말 summary가 비어 있어요." });
  if (!Number.isFinite(duration) || duration <= 0) issues.push({ level: "error", message: "머리말 duration은 분 단위 숫자여야 해요." });
  if (status !== "draft" && status !== "ready") issues.push({ level: "error", message: "머리말 status는 draft 또는 ready여야 해요." });
  return {
    meta: { session, title, summary, duration, status: status === "ready" ? "ready" : "draft" },
    body: raw.slice(match[0].length),
    bodyLineOffset: match[0].split("\n").length - 1,
  };
}

/** `## 라벨 | 제목 | 10분` → 단계 정보 */
function parseStepHeading(text: string) {
  const parts = text.split("|").map((part) => part.trim());
  const minutesPart = parts.length >= 3 ? parts[2] : "";
  const minutes = /^(\d+)\s*분$/.exec(minutesPart);
  return { label: parts[0] ?? "", title: parts[1] ?? "", minutes: minutes ? Number(minutes[1]) : null, hasMinutesPart: parts.length >= 3, partCount: parts.length };
}

/** 지시 블록을 검사하고 정리한다. 학생 화면이면 교사 메모(:::teacher)는 검사만 하고 화면용 데이터에서 뺀다. */
function normalize(nodes: RawNode[], view: LessonView, issues: LessonIssue[], lineOffset: number, insideTeacher = false): { nodes: MdNode[]; usesAgents: boolean } {
  const result: MdNode[] = [];
  let usesAgents = false;
  for (const node of nodes) {
    const line = node.position?.start?.line !== undefined ? node.position.start.line + lineOffset : undefined;

    // `예시:문장` 같은 평범한 글이 인라인 지시어로 읽히지 않도록 글자로 되돌린다.
    if (node.type === "textDirective") {
      result.push({ type: "text", value: `:${node.name ?? ""}` });
      if (node.children?.length) result.push({ type: "text", value: `[${textOf(node)}]` });
      continue;
    }

    if (node.type === "leafDirective") {
      if (!LEAF_DIRECTIVES.includes(node.name ?? "")) {
        issues.push({ level: "error", message: `알 수 없는 블록 ::${node.name} 이에요.`, line });
        continue;
      }
      if (node.name === "agents") usesAgents = true;
      const attributes = node.attributes ?? {};
      if (node.name === "prompt-list" && !attributes.from) issues.push({ level: "error", message: "::prompt-list에는 {from=카드 고르기 id}가 필요해요.", line });
      if (node.name === "example" && !attributes.src?.startsWith("/")) issues.push({ level: "error", message: '::example에는 {src="/examples/..."} 처럼 / 로 시작하는 주소가 필요해요.', line });
      if (node.name === "example" && attributes.tools !== undefined && attributes.tools !== "open") issues.push({ level: "error", message: '::example의 tools는 "open"(새 창 버튼만)만 쓸 수 있어요. 생략하면 버튼 세 개가 모두 보여요.', line });
      result.push({ type: "leafDirective", name: node.name, attributes });
      continue;
    }

    if (node.type === "containerDirective") {
      const name = node.name ?? "";
      if (!(name in CONTAINER_DIRECTIVES)) {
        issues.push({ level: "error", message: `알 수 없는 블록 :::${name} 이에요. 쓸 수 있는 블록: ${Object.keys(CONTAINER_DIRECTIVES).join(", ")}`, line });
        continue;
      }
      if (name === "teacher" && insideTeacher) issues.push({ level: "error", message: ":::teacher 안에 :::teacher를 넣을 수 없어요.", line });
      const children = (node.children ?? []) as RawNode[];
      const labelNode = children.find((child) => child.data?.directiveLabel);
      const body = children.filter((child) => child !== labelNode);
      if (!body.length) issues.push({ level: "error", message: `:::${name} 블록이 비어 있어요.`, line });
      const label = labelNode ? textOf(labelNode).trim() : CONTAINER_DIRECTIVES[name];
      const attributes = node.attributes ?? {};

      // 입력을 받는 블록은 본문을 데이터로 바꿔 둔다.
      if (name === "choose" || name === "tags" || name === "sheet") {
        if (!attributes.id) issues.push({ level: "error", message: `:::${name}에는 {id=이름}이 필요해요.`, line });
        const options = parseOptions(body, name, issues, line);
        if (name === "choose") {
          const min = Number(attributes.min ?? 1);
          const max = attributes.max === undefined ? options.length : Number(attributes.max);
          if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || min > max || max > options.length + 10) {
            issues.push({ level: "error", message: ":::choose의 min, max가 올바르지 않아요.", line });
          } else if (min > options.length) {
            issues.push({ level: "error", message: `:::choose의 카드(${options.length}개)가 min(${min})보다 적어요.`, line });
          }
        }
        if (name === "sheet") {
          for (const option of options) {
            if (option.hint.startsWith("#") && !HEX_COLOR.test(option.hint)) issues.push({ level: "error", message: `:::sheet "${option.name}"의 색 예시는 #ff8800처럼 6자리 색 코드로 적어요.`, line });
          }
        }
        result.push({ type: "containerDirective", name, label, attributes, options, children: [] });
        continue;
      }
      if (name === "palette") {
        if (attributes.css && !attributes.css.startsWith("/")) issues.push({ level: "error", message: ':::palette의 {css="/..."}는 / 로 시작하는 주소여야 해요.', line });
        result.push({ type: "containerDirective", name, label, attributes, options: parsePalette(body, issues, line), children: [] });
        continue;
      }
      if (name === "request") {
        if (!attributes.from) issues.push({ level: "error", message: ":::request에는 {from=활동지 id}가 필요해요.", line });
        if (!labelNode) issues.push({ level: "error", message: ":::request[요청 이름]처럼 이름이 필요해요.", line });
        const template = templateText({ type: "root", children: body }).trim();
        result.push({ type: "containerDirective", name, label, attributes, template, children: [] });
        continue;
      }
      if (name === "prompt") {
        if (!attributes.from) issues.push({ level: "error", message: ":::prompt에는 {from=카드 고르기 id}가 필요해요.", line });
        const template = templateText({ type: "root", children: body }).trim();
        const missing = PROMPT_PLACEHOLDERS.filter((placeholder) => !template.includes(placeholder));
        if (missing.length) issues.push({ level: "warning", message: `:::prompt 틀에 ${missing.join(", ")}가 없어요.`, line });
        result.push({ type: "containerDirective", name, label, attributes, template, children: [] });
        continue;
      }

      const inner = normalize(body, view, issues, lineOffset, insideTeacher || name === "teacher");
      if (name === "teacher" && view === "student") continue;
      usesAgents ||= inner.usesAgents;
      result.push({ type: "containerDirective", name, label, children: inner.nodes });
      continue;
    }

    if (node.type === "heading" && (node.depth === 1 || node.depth === 2)) {
      issues.push({ level: "error", message: `블록 안에는 #, ## 제목을 쓸 수 없어요. ### 이하를 쓰세요.`, line });
    }

    const { position: _position, data: _data, ...rest } = node;
    void _position;
    void _data;
    const copy: MdNode = { ...rest };
    if (node.children) {
      const inner = normalize(node.children as RawNode[], view, issues, lineOffset, insideTeacher);
      usesAgents ||= inner.usesAgents;
      copy.children = inner.nodes;
    }
    result.push(copy);
  }
  return { nodes: result, usesAgents };
}

function assignCheckIds(nodes: MdNode[], stepId: string, counter = { value: 0 }) {
  for (const node of nodes) {
    if (node.type === "listItem" && typeof node.checked === "boolean") node.checkId = `${stepId}-c${counter.value++}`;
    if (node.children) assignCheckIds(node.children, stepId, counter);
  }
}

function allNodes(nodes: MdNode[]): MdNode[] {
  return nodes.flatMap((node) => [node, ...allNodes(node.children ?? [])]);
}

/** :::prompt, ::prompt-list에 연결된 :::choose 카드와 프롬프트 틀, 연결된 블록이 있는 단계 라벨을 붙인다. */
function linkBlocks(steps: LessonStep[], issues: LessonIssue[]) {
  const stepOf = new Map<MdNode, string>();
  for (const step of steps) for (const node of allNodes(step.nodes)) stepOf.set(node, step.label);
  const flat = [...stepOf.keys()];
  const byName = (name: string) => flat.filter((node) => node.name === name && node.type !== "text");
  const indexById = (name: string) => {
    const map = new Map<string, MdNode>();
    for (const node of byName(name)) {
      const id = node.attributes?.id;
      if (!id) continue;
      if (map.has(id)) issues.push({ level: "error", message: `:::${name}의 id "${id}"가 두 번 쓰였어요.` });
      map.set(id, node);
    }
    return map;
  };
  const chooses = indexById("choose");
  const sheets = indexById("sheet");
  indexById("tags");

  const requestLabels = new Set<string>();
  for (const request of byName("request")) {
    const from = request.attributes?.from ?? "";
    const sheet = sheets.get(from);
    if (!sheet) issues.push({ level: "error", message: `:::request의 from="${from}"에 해당하는 :::sheet가 없어요.` });
    const key = `${from}:${request.label}`;
    if (requestLabels.has(key)) issues.push({ level: "error", message: `from="${from}"인 :::request의 이름 "${request.label}"이 두 번 쓰였어요.` });
    requestLabels.add(key);
    const fields = new Set((sheet?.options ?? []).map((option) => option.name));
    const unknown = [...(request.template ?? "").matchAll(SHEET_PLACEHOLDER)].map((match) => match[1]).filter((field) => sheet && !fields.has(field));
    if (unknown.length) issues.push({ level: "error", message: `:::request "${request.label}"의 {${unknown.join("}, {")}}가 활동지 "${from}"에 없어요.` });
    request.options = sheet?.options;
    request.sourceStep = sheet ? stepOf.get(sheet) : undefined;
  }
  const prompts = new Map<string, MdNode>();

  for (const prompt of byName("prompt")) {
    const from = prompt.attributes?.from ?? "";
    const choose = chooses.get(from);
    if (!choose) issues.push({ level: "error", message: `:::prompt의 from="${from}"에 해당하는 :::choose가 없어요.` });
    if (prompts.has(from)) issues.push({ level: "error", message: `from="${from}"인 :::prompt가 두 개예요.` });
    prompt.options = choose?.options;
    prompt.sourceStep = choose ? stepOf.get(choose) : undefined;
    prompts.set(from, prompt);
  }

  for (const list of byName("prompt-list")) {
    const from = list.attributes?.from ?? "";
    const prompt = prompts.get(from);
    if (!prompt) issues.push({ level: "error", message: `::prompt-list의 from="${from}"에 해당하는 :::prompt가 없어요.` });
    list.options = prompt?.options;
    list.template = prompt?.template;
    list.sourceStep = prompt ? stepOf.get(prompt) : undefined;
  }
}

function hasDirective(nodes: MdNode[], name: string): boolean {
  return nodes.some((node) => (node.type === "containerDirective" && node.name === name) || hasDirective(node.children ?? [], name));
}

/**
 * 교안 Markdown을 단계 목록으로 나눈다.
 * - 머리말: session, title, summary, duration(분, 기본 100), status(draft | ready)
 * - `## 라벨 | 제목` 하나가 사이드바의 한 단계가 된다. `| 10분`을 붙이면 교사 화면에 시간이 보인다.
 */
export function parseLesson(raw: string, view: LessonView = "student"): ParsedLesson {
  const issues: LessonIssue[] = [];
  const { meta, body, bodyLineOffset } = parseMeta(raw, issues);
  const tree = unified().use(remarkParse).use(remarkGfm).use(remarkCjkFriendly).use(remarkDirective).parse(body) as unknown as RawNode;
  const steps: LessonStep[] = [];
  let usesAgents = false;

  type Draft = { heading: ReturnType<typeof parseStepHeading>; line?: number; raw: RawNode[] };
  const drafts: Draft[] = [];
  for (const node of tree.children as RawNode[]) {
    const line = node.position?.start?.line !== undefined ? node.position.start.line + bodyLineOffset : undefined;
    if (node.type === "heading" && node.depth === 1) {
      issues.push({ level: "error", message: "# 제목은 쓰지 않아요. 교안 제목은 머리말 title에 적어요.", line });
      continue;
    }
    if (node.type === "heading" && node.depth === 2) {
      drafts.push({ heading: parseStepHeading(textOf(node)), line, raw: [] });
      continue;
    }
    if (!drafts.length) {
      issues.push({ level: "error", message: "첫 번째 ## 단계 앞에는 내용을 둘 수 없어요.", line });
      continue;
    }
    drafts[drafts.length - 1].raw.push(node);
  }

  if (!drafts.length) issues.push({ level: "error", message: "## 라벨 | 제목 형식의 단계가 하나 이상 필요해요." });

  drafts.forEach((draft, index) => {
    const { heading } = draft;
    if (heading.partCount < 2 || !heading.label || !heading.title) issues.push({ level: "error", message: `단계 제목은 "## 라벨 | 제목" 형식이어야 해요.`, line: draft.line });
    if (heading.hasMinutesPart && heading.minutes === null) issues.push({ level: "error", message: `단계 시간은 "10분"처럼 적어요.`, line: draft.line });
    if (!draft.raw.length) issues.push({ level: "error", message: `"${heading.title || heading.label}" 단계에 내용이 없어요.`, line: draft.line });
    const id = `s${index}`;
    const { nodes, usesAgents: stepUsesAgents } = normalize(draft.raw, view, issues, bodyLineOffset);
    usesAgents ||= stepUsesAgents;
    assignCheckIds(nodes, id);
    steps.push({ id, label: heading.label, title: heading.title, minutes: heading.minutes, nodes });
  });

  linkBlocks(steps, issues);

  if (!hasDirective(steps.flatMap((step) => step.nodes), "check")) issues.push({ level: "warning", message: ":::check(오늘의 기록) 블록이 없어요." });
  if (!usesAgents) issues.push({ level: "warning", message: "::agents(AI 지침 적용) 블록이 없어요." });
  if (meta) {
    const total = steps.reduce((sum, step) => sum + (step.minutes ?? 0), 0);
    if (total > 0 && total !== meta.duration) issues.push({ level: "warning", message: `단계 시간 합계(${total}분)가 수업 시간(${meta.duration}분)과 달라요.` });
  }

  return { meta, steps, issues, usesAgents };
}
