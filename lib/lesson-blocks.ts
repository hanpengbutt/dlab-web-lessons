import type { BlockOption, MdNode, Progress } from "./lesson-types";

/** :::request 틀에서 활동지 칸 이름이 들어가는 자리. 예: {배경색}, {상자로 꾸밀 태그}. 앞뒤에 공백이 있는 `{ color: red; }`는 자리로 보지 않는다. */
export const SHEET_PLACEHOLDER = /\{([^{}\s](?:[^{}\n]*[^{}\s])?)\}/g;

export type InputField = "content" | "tag" | "title" | "titleTag";
export const inputKey = (chooseId: string, item: string, field: InputField) => `${chooseId}:${item}:${field}`;

/** 선택 칸(소제목)이 들어가는 자리. 학생이 소제목을 비워 두면 이 자리가 있는 줄을 통째로 뺀다. */
const OPTIONAL_PLACEHOLDERS = ["{소제목}", "{소제목태그}"];
export const requestCheckKey = (chooseId: string, item: string) => `request:${chooseId}:${item}`;

export type PromptItem = {
  name: string;
  option: BlockOption | undefined;
  content: string;
  /** 학생이 쓴 그대로의 태그. `ul, li`처럼 여러 개를 써도 된다. */
  tag: string;
  /** 소제목(선택)과 그 태그 */
  title: string;
  titleTag: string;
  /** 문장과 태그를 채웠고, 소제목을 썼다면 소제목 태그도 채웠는지 */
  ready: boolean;
  prompt: string;
};

/** :::prompt, ::prompt-list가 보여 줄 덩어리 목록. 학생이 고른 순서를 따른다. */
export function getPromptItems(node: MdNode, progress: Progress): PromptItem[] {
  const chooseId = node.attributes?.from ?? "";
  return (progress.choices[chooseId] ?? []).map((name) => {
    const content = (progress.inputs[inputKey(chooseId, name, "content")] ?? "").trim();
    const tag = (progress.inputs[inputKey(chooseId, name, "tag")] ?? "").trim();
    const title = (progress.inputs[inputKey(chooseId, name, "title")] ?? "").trim();
    const titleTag = (progress.inputs[inputKey(chooseId, name, "titleTag")] ?? "").trim();
    const prompt = (node.template ?? "")
      .split("\n")
      .filter((line) => title || !OPTIONAL_PLACEHOLDERS.some((placeholder) => line.includes(placeholder)))
      .join("\n")
      .replaceAll("{덩어리}", name)
      .replaceAll("{내용}", content || "(문장을 적어요)")
      .replaceAll("{태그}", tag || "(태그를 적어요)")
      .replaceAll("{소제목}", title)
      .replaceAll("{소제목태그}", titleTag || "(태그를 적어요)");
    const ready = Boolean(content && tag && (!title || titleTag));
    return { name, option: node.options?.find((option) => option.name === name), content, tag, title, titleTag, ready, prompt };
  });
}

export const sheetKey = (sheetId: string, field: string) => `sheet:${sheetId}:${field}`;
export const sheetRequestKey = (sheetId: string, label: string) => `sheet-request:${sheetId}:${label}`;

/** 활동지에서 아직 비어 있는 칸 이름 */
export function emptySheetFields(sheetId: string, fields: BlockOption[], progress: Progress): string[] {
  return fields.filter((field) => !(progress.inputs[sheetKey(sheetId, field.name)] ?? "").trim()).map((field) => field.name);
}

/** :::request 틀을 활동지 값으로 채운다. missing은 이 요청에 쓰였는데 아직 빈 칸이다. */
export function fillRequest(node: MdNode, progress: Progress): { prompt: string; missing: string[] } {
  const sheetId = node.attributes?.from ?? "";
  const missing = new Set<string>();
  const prompt = (node.template ?? "").replace(SHEET_PLACEHOLDER, (whole, field: string) => {
    if (!node.options?.some((option) => option.name === field)) return whole;
    const value = (progress.inputs[sheetKey(sheetId, field)] ?? "").trim();
    if (!value) missing.add(field);
    return value || `(${field})`;
  });
  return { prompt, missing: [...missing] };
}

const quoteAll = (names: string[]) => names.map((name) => `"${name}"`).join(", ");

export function chooseLimits(node: MdNode) {
  const min = Number(node.attributes?.min ?? 1);
  const max = Number(node.attributes?.max ?? Number.POSITIVE_INFINITY);
  return { min, max };
}

/** 단계 안에서 "활동을 완료했어요"를 누르기 전에 남은 일. 비어 있으면 누를 수 있다. */
export function unmetRequirements(nodes: MdNode[], progress: Progress): string[] {
  const messages: string[] = [];
  let uncheckedCount = 0;

  const walk = (list: MdNode[]) => {
    for (const node of list) {
      if (node.checkId && !progress.checks[node.checkId]) uncheckedCount++;
      if (node.type === "containerDirective" && node.name === "choose") {
        const { min } = chooseLimits(node);
        const count = progress.choices[node.attributes?.id ?? ""]?.length ?? 0;
        if (count < min) messages.push(`카드를 ${min}개 이상 골라요 (지금 ${count}개)`);
      }
      if (node.type === "containerDirective" && node.name === "prompt") {
        const items = getPromptItems(node, progress);
        if (!items.length) messages.push(`${node.sourceStep ?? "앞 단계"}에서 카드를 먼저 골라요`);
        const missing = items.filter((item) => !item.ready).map((item) => `"${item.name}"`);
        if (missing.length) messages.push(`${missing.join(", ")}의 문장과 태그를 채워요`);
      }
      if (node.type === "leafDirective" && node.name === "prompt-list") {
        const chooseId = node.attributes?.from ?? "";
        const items = getPromptItems(node, progress);
        const unfilled = items.filter((item) => !item.ready);
        const left = items.filter((item) => !unfilled.includes(item) && !progress.checks[requestCheckKey(chooseId, item.name)]);
        if (unfilled.length) messages.push(`${node.sourceStep ?? "앞 단계"}에서 ${unfilled.map((item) => `"${item.name}"`).join(", ")}의 문장과 태그를 채워요`);
        if (left.length) messages.push(`요청 ${left.length}개를 더 확인하고 체크해요`);
      }
      if (node.type === "containerDirective" && node.name === "sheet") {
        const empty = emptySheetFields(node.attributes?.id ?? "", node.options ?? [], progress);
        if (empty.length) messages.push(`활동지의 ${quoteAll(empty)} 칸을 채워요`);
      }
      if (node.type === "containerDirective" && node.name === "request") {
        const { missing } = fillRequest(node, progress);
        if (missing.length) messages.push(`${node.sourceStep ?? "앞 단계"} 활동지의 ${quoteAll(missing)} 칸을 채워요`);
        else if (!progress.checks[sheetRequestKey(node.attributes?.from ?? "", node.label ?? "")]) messages.push(`"${node.label}" 요청을 보내고 확인해서 체크해요`);
      }
      if (node.children) walk(node.children);
    }
  };
  walk(nodes);

  if (uncheckedCount) messages.unshift(`체크 항목 ${uncheckedCount}개를 더 확인해요`);
  return messages;
}
