"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BlockOption, MdNode } from "@/lib/lesson-types";
import { chooseLimits, fillRequest, getPromptItems, inputKey, requestCheckKey, sheetKey, sheetRequestKey, type InputField } from "@/lib/lesson-blocks";
import { CopyButton } from "./CopyButton";
import { useLesson } from "./lesson-context";

/** :::choose — 카드를 골라 순서를 정한다. 직접 카드를 만들 수도 있다. */
export function ChooseBlock({ node }: { node: MdNode }) {
  const { progress, update } = useLesson();
  const id = node.attributes?.id ?? "";
  const { min, max } = chooseLimits(node);
  const selected = progress.choices[id] ?? [];
  const customs = progress.customs[id] ?? [];
  const options: BlockOption[] = [...(node.options ?? []), ...customs.map((name) => ({ name, description: "내가 만든 카드", hint: "" }))];
  const [draft, setDraft] = useState("");
  const full = selected.length >= max;

  function setSelected(next: string[]) {
    update((value) => ({ ...value, choices: { ...value.choices, [id]: next } }));
  }

  function toggle(name: string) {
    if (selected.includes(name)) setSelected(selected.filter((item) => item !== name));
    else if (!full) setSelected([...selected, name]);
  }

  function move(name: string, direction: -1 | 1) {
    const from = selected.indexOf(name);
    const to = from + direction;
    if (to < 0 || to >= selected.length) return;
    const next = [...selected];
    [next[from], next[to]] = [next[to], next[from]];
    setSelected(next);
  }

  function addCustom() {
    const name = draft.trim();
    if (!name || options.some((option) => option.name === name)) return;
    update((value) => ({
      ...value,
      customs: { ...value.customs, [id]: [...(value.customs[id] ?? []), name] },
      choices: { ...value.choices, [id]: full ? selected : [...selected, name] },
    }));
    setDraft("");
  }

  function removeCustom(name: string) {
    update((value) => ({
      ...value,
      customs: { ...value.customs, [id]: (value.customs[id] ?? []).filter((item) => item !== name) },
      choices: { ...value.choices, [id]: selected.filter((item) => item !== name) },
    }));
  }

  return (
    <section className="card choose">
      <div className="card-head">
        <p className="card-label">{node.label}</p>
        <span className={`choose-count ${selected.length >= min ? "enough" : ""}`}>
          {selected.length}개 골랐어요 · {Number.isFinite(max) ? `${min}~${max}개` : `${min}개 이상`}
        </span>
      </div>
      <div className="choice-grid">
        {options.map((option) => {
          const order = selected.indexOf(option.name);
          const isCustom = customs.includes(option.name);
          return (
            <div key={option.name} className={`choice ${order >= 0 ? "selected" : ""}`}>
              <button type="button" className="choice-main" onClick={() => toggle(option.name)} disabled={order < 0 && full} aria-pressed={order >= 0}>
                <span className="choice-order" aria-hidden>{order >= 0 ? order + 1 : ""}</span>
                <span className="choice-name">{option.name}</span>
                {option.description && <span className="choice-description">{option.description}</span>}
                {option.hint && <span className="choice-hint">보통 {option.hint}</span>}
              </button>
              {isCustom && <button type="button" className="choice-remove" onClick={() => removeCustom(option.name)} aria-label={`${option.name} 카드 지우기`}>×</button>}
            </div>
          );
        })}
      </div>
      <form className="choice-add" onSubmit={(event) => { event.preventDefault(); addCustom(); }}>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="넣고 싶은 내용이 없으면 직접 만들어요" maxLength={20} />
        <button type="submit" className="button button-secondary" disabled={!draft.trim()}>카드 추가</button>
      </form>
      {selected.length > 0 && (
        <div className="choice-plan">
          <p className="card-label">내가 정한 순서 (위에서 아래로)</p>
          <ol>
            {selected.map((name, index) => (
              <li key={name}>
                <span>{name}</span>
                <span className="choice-move">
                  <button type="button" onClick={() => move(name, -1)} disabled={index === 0} aria-label={`${name} 위로`}>↑</button>
                  <button type="button" onClick={() => move(name, 1)} disabled={index === selected.length - 1} aria-label={`${name} 아래로`}>↓</button>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

/** :::tags — 이번 회차에 쓰는 태그 카드 */
export function TagCards({ node }: { node: MdNode }) {
  return (
    <section className="card">
      <p className="card-label">{node.label}</p>
      <div className="tag-grid">
        {(node.options ?? []).map((option) => (
          <div key={option.name} className="tag-card">
            <code className="tag-name">{option.name}</code>
            <span className="tag-description">{option.description}</span>
            {option.hint && <code className="tag-example">{option.hint}</code>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** :::prompt — 고른 덩어리마다 내용과 태그를 적으면 요청 문장이 바뀐다. */
export function PromptBuilder({ node }: { node: MdNode }) {
  const { progress, update } = useLesson();
  const chooseId = node.attributes?.from ?? "";
  const items = getPromptItems(node, progress);

  function setInput(item: string, field: InputField, value: string) {
    update((current) => ({ ...current, inputs: { ...current.inputs, [inputKey(chooseId, item, field)]: value } }));
  }

  if (!items.length) return <aside className="callout"><p className="card-label">{node.label}</p><p>{node.sourceStep ?? "앞 단계"}에서 카드를 먼저 골라요.</p></aside>;

  return (
    <section className="prompt-builder">
      {items.map((item, index) => {
        const value = (field: InputField) => progress.inputs[inputKey(chooseId, item.name, field)] ?? "";
        return (
          <div key={item.name} className="card prompt-item">
            <p className="prompt-item-title"><span className="choice-order">{index + 1}</span>{item.name}</p>
            {item.option?.description && <p className="card-note">{item.option.description}</p>}
            <label className="field">
              <span>화면에 보일 문장</span>
              <textarea value={value("content")} onChange={(event) => setInput(item.name, "content", event.target.value)} placeholder="화면에 보일 문장 그대로 써요. 예: 요즘 저는 ○○에 푹 빠져 있어요." maxLength={200} rows={2} />
            </label>
            <label className="field">
              <span>이 문장은 어떤 태그로 쓸까요?</span>
              <input className="tag-input" value={value("tag")} onChange={(event) => setInput(item.name, "tag", event.target.value)} placeholder="예: p" maxLength={30} {...tagInputProps} />
            </label>
            <div className="field-row">
              <label className="field">
                <span>소제목 (선택)</span>
                <input value={value("title")} onChange={(event) => setInput(item.name, "title", event.target.value)} placeholder={`예: ${item.name}`} maxLength={40} />
              </label>
              <label className="field">
                <span>소제목 태그</span>
                <input className="tag-input" value={value("titleTag")} onChange={(event) => setInput(item.name, "titleTag", event.target.value)} placeholder="예: h2" maxLength={30} disabled={!item.title} {...tagInputProps} />
              </label>
            </div>
            <p className="card-label prompt-preview-label">AI에게 보낼 요청</p>
            <div className="ask-body prompt-preview">{item.prompt}</div>
          </div>
        );
      })}
    </section>
  );
}

const tagInputProps = { autoCapitalize: "off", autoCorrect: "off", spellCheck: false } as const;

/** ::prompt-list — 덩어리별 요청을 복사하고, 확인·커밋했으면 체크한다.
 * 카드를 새로 고르고 아직 채우지 않았으면 엉터리 요청을 복사하지 않도록 막는다. */
export function PromptList({ node }: { node: MdNode }) {
  const { progress, update } = useLesson();
  const chooseId = node.attributes?.from ?? "";
  const items = getPromptItems(node, progress);

  if (!items.length) return <aside className="callout"><p>{node.sourceStep ?? "앞 단계"}에서 만든 요청이 여기에 나와요.</p></aside>;

  return (
    <section className="prompt-list">
      {items.map((item, index) => {
        const key = requestCheckKey(chooseId, item.name);
        const { ready } = item;
        return (
          <div key={item.name} className="card">
            <div className="card-head">
              <p className="prompt-item-title"><span className="choice-order">{index + 1}</span>{item.name} {ready && <code className="inline-code">{item.tag}</code>}</p>
              {ready && <CopyButton text={item.prompt} />}
            </div>
            {ready ? (
              <>
                <div className="ask-body">{item.prompt}</div>
                <label className="check-row">
                  <input type="checkbox" checked={progress.checks[key] ?? false} onChange={() => update((value) => ({ ...value, checks: { ...value.checks, [key]: !value.checks[key] } }))} />
                  <span>화면에서 확인하고 커밋했어요.</span>
                </label>
              </>
            ) : (
              <p className="tag-feedback">{node.sourceStep ?? "앞 단계"}에서 이 덩어리의 문장과 태그를 먼저 채워요.</p>
            )}
          </div>
        );
      })}
    </section>
  );
}

// 테두리는 모든 요소에, 태그 이름표는 마우스를 올린 요소와 고른 요소에만 붙인다(겹치지 않게).
// 고른 요소의 부모들은 진한 테두리로 표시한다.
// 예시 페이지(iframe)는 교안의 CSS 토큰을 못 읽으므로, 넣는 순간 교안 토큰 값을 읽어 채운다.
const HEX = /^#[0-9a-fA-F]{6}$/;

/** :::sheet — 활동지. 예시가 #색 코드인 칸은 색상 선택기로 고른다. */
export function SheetBlock({ node }: { node: MdNode }) {
  const { progress, update } = useLesson();
  const sheetId = node.attributes?.id ?? "";

  function setValue(field: string, value: string) {
    update((current) => ({ ...current, inputs: { ...current.inputs, [sheetKey(sheetId, field)]: value } }));
  }

  return (
    <section className="card sheet">
      <p className="card-label">{node.label}</p>
      {(node.options ?? []).map((field) => {
        const value = progress.inputs[sheetKey(sheetId, field.name)] ?? "";
        const isColor = field.hint.startsWith("#");
        return (
          <label key={field.name} className="field">
            <span>{field.name}{field.description && <em className="field-help">{field.description}</em>}</span>
            {isColor ? (
              <span className="color-field">
                {/* 비어 있을 때는 예시 색 대신 빗금을 보여 줘서 채운 것처럼 보이지 않게 한다. */}
                <span className={`color-swatch${HEX.test(value) ? "" : " is-empty"}`} style={HEX.test(value) ? { background: value } : undefined}>
                  <input type="color" value={HEX.test(value) ? value : field.hint} onChange={(event) => setValue(field.name, event.target.value)} aria-label={`${field.name} 고르기`} />
                </span>
                <input className="tag-input" value={value} onChange={(event) => setValue(field.name, event.target.value)} placeholder={`예: ${field.hint}`} maxLength={30} {...tagInputProps} />
              </span>
            ) : (
              <input value={value} onChange={(event) => setValue(field.name, event.target.value)} placeholder={field.hint ? `예: ${field.hint}` : undefined} maxLength={80} />
            )}
          </label>
        );
      })}
    </section>
  );
}

/** :::request — 활동지 값으로 채운 요청. 다 채워야 복사하고 체크할 수 있다. */
export function RequestBlock({ node }: { node: MdNode }) {
  const { progress, update } = useLesson();
  const { prompt, missing } = fillRequest(node, progress);
  const key = sheetRequestKey(node.attributes?.from ?? "", node.label ?? "");
  const ready = !missing.length;
  return (
    <section className="card request">
      <div className="card-head">
        <p className="card-label">{node.label}</p>
        {ready && <CopyButton text={prompt} />}
      </div>
      <div className="ask-body prompt-preview">{prompt}</div>
      {ready ? (
        <label className="check-row">
          <input type="checkbox" checked={progress.checks[key] ?? false} onChange={() => update((value) => ({ ...value, checks: { ...value.checks, [key]: !value.checks[key] } }))} />
          <span>화면에서 확인하고 커밋했어요.</span>
        </label>
      ) : (
        <p className="tag-feedback">{node.sourceStep ?? "앞 단계"} 활동지의 {missing.map((name) => `"${name}"`).join(", ")} 칸을 먼저 채워요.</p>
      )}
    </section>
  );
}

/** :::palette — 색과 글꼴을 실제로 입힌 분위기 카드. 색 코드와 글꼴 이름을 눌러 복사한다. */
export function PaletteCards({ node }: { node: MdNode }) {
  const css = node.attributes?.css;
  useEffect(() => {
    if (!css || document.querySelector(`link[data-palette="${css}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = css;
    link.dataset.palette = css;
    document.head.append(link);
  }, [css]);

  return (
    <section className="card">
      <p className="card-label">{node.label}</p>
      <div className="palette-grid">
        {(node.options ?? []).map(({ name, description, palette }) => palette && (
          <div key={name} className="palette-card">
            <div className="palette-preview" style={{ background: palette.background, color: palette.text, fontFamily: `'${palette.fontFamily}', sans-serif` }}>
              <p className="palette-preview-title" style={{ color: palette.point }}>좋아하는 것</p>
              <p className="palette-preview-text">요즘 저는 ○○에 푹 빠져 있어요.</p>
            </div>
            <p className="palette-name">{name}<span>{description}</span></p>
            <div className="palette-chips">
              {([["배경", palette.background], ["글자", palette.text], ["포인트", palette.point]] as const).map(([role, color]) => (
                <CopyButton key={role} text={color} label={color} className="palette-chip">
                  <span className="palette-swatch" style={{ background: color }} />
                  <span className="palette-role">{role}</span>
                </CopyButton>
              ))}
              <CopyButton text={palette.fontFamily} label={palette.fontFamily} className="palette-chip">
                <span className="palette-role">글꼴 · {palette.fontName}</span>
              </CopyButton>
            </div>
            {palette.note && <p className="palette-note">{palette.note}</p>}
          </div>
        ))}
      </div>
      <p className="card-note">색 코드나 글꼴 이름을 누르면 복사돼요.</p>
    </section>
  );
}

function structureCss() {
  const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const accent = token("--accent");
  const ink = token("--ink");
  const canvas = token("--canvas");
  return `
[data-dlab-structure] body * { outline: 1.5px dashed color-mix(in srgb, ${accent} 60%, transparent); outline-offset: 2px; position: relative; cursor: pointer; }
[data-dlab-structure] body [data-dlab-hover]::before, [data-dlab-structure] body [data-dlab-picked]::before { content: attr(data-dlab-tag); position: absolute; top: -11px; left: -3px; z-index: 10; padding: 1px 6px; border-radius: 4px; background: ${accent}; color: ${canvas}; font: 700 11px/1.4 ${token("--mono")}; pointer-events: none; }
[data-dlab-structure] body [data-dlab-hover] { outline: 2px solid ${accent}; }
[data-dlab-structure] body [data-dlab-chain] { outline: 2px solid color-mix(in srgb, ${ink} 55%, transparent); }
[data-dlab-structure] body [data-dlab-picked] { outline: 3px solid ${ink}; }
[data-dlab-structure] body [data-dlab-picked]::before { background: ${ink}; }
`;
}

function clearPicked(doc: Document) {
  doc.querySelectorAll("[data-dlab-picked], [data-dlab-chain]").forEach((element) => {
    element.removeAttribute("data-dlab-picked");
    element.removeAttribute("data-dlab-chain");
  });
}

/** ::example — 예시 페이지를 보여 주고, [구조 보기]로 태그와 부모-자식 관계를 표시한다. tools=open이면 [새 창]만 둔다. */
export function ExampleViewer({ node }: { node: MdNode }) {
  const src = node.attributes?.src ?? "";
  const title = node.attributes?.title ?? "예시 페이지";
  const height = Number(node.attributes?.height ?? 460);
  const openOnly = node.attributes?.tools === "open";
  const frame = useRef<HTMLIFrameElement>(null);
  const structureOn = useRef(false);
  const [structure, setStructure] = useState(false);
  const [path, setPath] = useState<string[]>([]);
  const [code, setCode] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);

  const apply = useCallback(() => {
    const doc = frame.current?.contentDocument;
    if (!doc?.body) return;
    if (!doc.getElementById("dlab-structure-style")) {
      const style = doc.createElement("style");
      style.id = "dlab-structure-style";
      style.textContent = structureCss();
      doc.head.append(style);
      doc.body.querySelectorAll("*").forEach((element) => element.setAttribute("data-dlab-tag", element.tagName.toLowerCase()));
      doc.addEventListener("mouseover", (event) => {
        doc.querySelectorAll("[data-dlab-hover]").forEach((element) => element.removeAttribute("data-dlab-hover"));
        if (structureOn.current && event.target !== doc.body) (event.target as Element).setAttribute("data-dlab-hover", "");
      });
      doc.addEventListener("click", (event) => {
        if (!structureOn.current) return;
        event.preventDefault();
        clearPicked(doc);
        const target = event.target as Element;
        target.setAttribute("data-dlab-picked", "");
        const chain: string[] = [];
        for (let element: Element | null = target; element && element !== doc.documentElement; element = element.parentElement) {
          chain.unshift(element.tagName.toLowerCase());
          if (element !== target && element !== doc.body) element.setAttribute("data-dlab-chain", "");
        }
        setPath(chain);
      });
    }
    doc.documentElement.toggleAttribute("data-dlab-structure", structureOn.current);
    if (!structureOn.current) clearPicked(doc);
  }, []);

  useEffect(() => {
    structureOn.current = structure;
    apply();
  }, [structure, apply]);

  async function toggleCode() {
    if (code === null) {
      try {
        setCode(await fetch(src).then((response) => response.text()));
      } catch {
        setCode("코드를 불러오지 못했어요.");
      }
    }
    setShowCode((open) => !open);
  }

  return (
    <section className="card example">
      <div className="card-head">
        <p className="card-label">{title}</p>
        <div className="example-actions">
          {!openOnly && (
            <>
              <button type="button" className={`button ${structure ? "button-dark" : "button-secondary"}`} onClick={() => { setStructure((on) => !on); setPath([]); }} aria-pressed={structure}>구조 보기</button>
              <button type="button" className={`button ${showCode ? "button-dark" : "button-secondary"}`} onClick={toggleCode} aria-pressed={showCode}>코드 보기</button>
            </>
          )}
          <a className="button button-secondary" href={src} target="_blank" rel="noreferrer">새 창</a>
        </div>
      </div>
      <iframe ref={frame} src={src} title={title} className="example-frame" style={{ height }} onLoad={apply} />
      {structure && (
        <p className="example-path">
          {path.length
            ? path.map((tag, index) => <span key={index}>{index > 0 && <span className="example-path-sep"> › </span>}<code className={index === path.length - 1 ? "picked" : ""}>{tag}</code></span>)
            : "페이지에서 아무 곳이나 눌러 보세요. 그 요소가 어떤 부모 안에 들어 있는지 보여 줘요."}
        </p>
      )}
      {showCode && code !== null && <pre className="code-block example-code">{code}</pre>}
    </section>
  );
}
