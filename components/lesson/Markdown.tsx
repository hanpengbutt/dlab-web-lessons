"use client";

import type { ReactNode } from "react";
import type { MdNode } from "@/lib/lesson-types";
import { ChooseBlock, ExampleViewer, PaletteCards, PromptBuilder, PromptList, RequestBlock, SheetBlock, TagCards } from "./blocks";
import { CopyButton } from "./CopyButton";
import { useLesson } from "./lesson-context";

function plainText(node: MdNode): string {
  if (node.value !== undefined) return node.value;
  const inner = (node.children ?? []).map(plainText);
  if (node.type === "listItem") return `- ${inner.join("")}`;
  if (["root", "list", "containerDirective"].includes(node.type)) return inner.join("\n");
  return inner.join("");
}

const pad = (session: number) => String(session).padStart(2, "0");

export function Markdown({ nodes }: { nodes: MdNode[] }) {
  return <>{nodes.map((node, index) => <Node key={index} node={node} />)}</>;
}

function Children({ node }: { node: MdNode }) {
  return <Markdown nodes={node.children ?? []} />;
}

function Node({ node }: { node: MdNode }): ReactNode {
  switch (node.type) {
    case "paragraph":
      return <p><Children node={node} /></p>;
    case "text":
      return node.value;
    case "strong":
      return <strong><Children node={node} /></strong>;
    case "emphasis":
      return <em><Children node={node} /></em>;
    case "delete":
      return <s><Children node={node} /></s>;
    case "inlineCode":
      return <code className="inline-code">{node.value}</code>;
    case "break":
      return <br />;
    case "link":
      return <a href={node.url} target="_blank" rel="noreferrer"><Children node={node} /></a>;
    case "image":
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={node.url} alt={node.alt ?? ""} className="lesson-image" />;
    case "heading": {
      const Tag = node.depth === 3 ? "h3" : "h4";
      return <Tag><Children node={node} /></Tag>;
    }
    case "blockquote":
      return <blockquote><Children node={node} /></blockquote>;
    case "thematicBreak":
      return <hr />;
    case "code":
      return (
        <div className="code-wrap">
          <pre className="code-block"><code>{node.value}</code></pre>
          <CopyButton text={node.value ?? ""} className="button button-secondary code-copy" />
        </div>
      );
    case "list":
      return <List node={node} />;
    case "listItem":
      return <li><Children node={node} /></li>;
    case "table":
      return <Table node={node} />;
    case "containerDirective":
      return <Directive node={node} />;
    case "leafDirective":
      if (node.name === "agents") return <AgentsCard />;
      if (node.name === "prompt-list") return <PromptList node={node} />;
      if (node.name === "example") return <ExampleViewer node={node} />;
      return null;
    default:
      return null;
  }
}

function List({ node }: { node: MdNode }) {
  const items = node.children ?? [];
  if (items.some((item) => typeof item.checked === "boolean")) {
    return <ul className="checklist">{items.map((item, index) => <CheckItem key={index} item={item} />)}</ul>;
  }
  const Tag = node.ordered ? "ol" : "ul";
  return <Tag start={node.ordered && node.start && node.start !== 1 ? node.start : undefined}><Markdown nodes={items} /></Tag>;
}

function CheckItem({ item }: { item: MdNode }) {
  const { progress, update } = useLesson();
  if (!item.checkId) return <li><Children node={item} /></li>;
  const id = item.checkId;
  const checked = progress.checks[id] ?? false;
  // 체크 항목은 한 줄 문장이므로 문단을 풀어서 보여 준다.
  const content = (item.children ?? []).flatMap((child) => (child.type === "paragraph" ? child.children ?? [] : [child]));
  return (
    <li>
      <label className="check-row">
        <input type="checkbox" checked={checked} onChange={() => update((value) => ({ ...value, checks: { ...value.checks, [id]: !value.checks[id] } }))} />
        <span><Markdown nodes={content} /></span>
      </label>
    </li>
  );
}

function Table({ node }: { node: MdNode }) {
  const [head, ...rows] = node.children ?? [];
  return (
    <div className="table-wrap">
      <table>
        {head && <thead><tr>{(head.children ?? []).map((cell, index) => <th key={index}><Children node={cell} /></th>)}</tr></thead>}
        <tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{(row.children ?? []).map((cell, index) => <td key={index}><Children node={cell} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Directive({ node }: { node: MdNode }) {
  const { session } = useLesson();
  const label = node.label ?? "";
  switch (node.name) {
    case "try":
      return <section className="card"><p className="card-label">{label}</p><Children node={node} /></section>;
    case "concept":
      return (
        <section className="concept">
          <p className="card-label accent">핵심 개념</p>
          {label !== "핵심 개념" && <p className="concept-title">{label}</p>}
          <Children node={node} />
        </section>
      );
    case "ask": {
      const text = (node.children ?? []).map(plainText).join("\n\n");
      return (
        <section className="card ask">
          <div className="card-head">
            <p className="card-label">{label}</p>
            <CopyButton text={text} />
          </div>
          <div className="ask-body"><Children node={node} /></div>
          <p className="card-note">그대로 쓰지 말고 내 상황에 맞게 바꿔서 보내요.</p>
        </section>
      );
    }
    case "tip":
      return <aside className="callout"><p className="card-label">{label}</p><Children node={node} /></aside>;
    case "warning":
      return <aside className="callout warning"><p className="card-label">{label}</p><Children node={node} /></aside>;
    case "check": {
      const file = `기록/${pad(session)}.md`;
      const questions = (node.children ?? []).flatMap((child) => (child.type === "list" ? child.children ?? [] : []));
      const template = [`# ${session}회차 기록`, "", ...questions.map((item) => `${plainText(item).split(":")[0]}: `), ""].join("\n");
      return (
        <section className="card record">
          <div className="card-head">
            <p className="card-label">{label}</p>
            <CopyButton text={template} label="기록 양식 복사" />
          </div>
          <p><code className="inline-code">{file}</code> 파일을 만들어 아래 질문에 한 줄씩 답하고, 오늘 작업과 함께 커밋해요. AI에게 대신 써 달라고 하지 않아요.</p>
          <Children node={node} />
        </section>
      );
    }
    case "teacher":
      return <aside className="teacher"><p className="card-label">{label}</p><Children node={node} /></aside>;
    case "choose":
      return <ChooseBlock node={node} />;
    case "tags":
      return <TagCards node={node} />;
    case "prompt":
      return <PromptBuilder node={node} />;
    case "sheet":
      return <SheetBlock node={node} />;
    case "request":
      return <RequestBlock node={node} />;
    case "palette":
      return <PaletteCards node={node} />;
    default:
      return null;
  }
}

function AgentsCard() {
  const { session, agentsGuide } = useLesson();
  if (!agentsGuide) return null;
  return (
    <section className="card agents">
      <div className="card-head">
        <p className="card-label">AI 지침 적용하기 · {session}회차</p>
        <CopyButton text={agentsGuide} label="지침 전체 복사" className="button button-primary" />
      </div>
      <ol>
        <li><strong>지침 전체 복사</strong>를 눌러요.</li>
        <li>VS Code에서 프로젝트의 <code className="inline-code">AGENTS.md</code>를 열고, 원래 내용을 모두 선택(<code className="inline-code">Ctrl+A</code> / <code className="inline-code">Cmd+A</code>)한 뒤 붙여 넣어 저장해요.</li>
        {session > 1 && <li>Codex 패널 위쪽의 <strong>새 대화(+)</strong>를 눌러요. 지난 대화는 지난 회차 지침을 기억하고 있어서, 지침을 바꾼 뒤에는 새 대화로 시작해요.</li>}
        <li>Codex에 <strong>&ldquo;이번 회차 지침을 한 줄로 요약해 줘&rdquo;</strong>라고 보내서, {session}회차 내용이 나오는지 확인해요.</li>
        <li>소스 제어에서 <code className="inline-code">{session}회차 AI 지침 적용</code>이라고 적고 커밋해요.</li>
      </ol>
      <details className="agents-preview">
        <summary>지침 내용 미리 보기</summary>
        <pre className="code-block">{agentsGuide}</pre>
      </details>
    </section>
  );
}
