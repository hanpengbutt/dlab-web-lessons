export type MdNode = {
  type: string;
  children?: MdNode[];
  value?: string;
  depth?: number;
  url?: string;
  alt?: string | null;
  lang?: string | null;
  ordered?: boolean;
  start?: number | null;
  checked?: boolean | null;
  align?: (string | null)[] | null;
  name?: string;
  attributes?: Record<string, string | null | undefined> | null;
  /** 지시 블록(:::try[제목])의 제목 */
  label?: string;
  /** 체크 항목(- [ ])의 진행 상태 저장용 고유 키 */
  checkId?: string;
  /** :::choose, :::tags의 항목. :::prompt, ::prompt-list에는 연결된 :::choose의 항목이 붙는다 */
  options?: BlockOption[];
  /** :::prompt에는 연결된 :::choose가, ::prompt-list에는 연결된 :::prompt가 있는 단계의 라벨 (예: "3단계") */
  sourceStep?: string;
  /** :::prompt, ::prompt-list에 붙는 프롬프트 틀. {덩어리} {내용} {태그}가 바뀐다 */
  template?: string;
};

/** `- 이름 | 설명 | 힌트` 한 줄 */
export type BlockOption = { name: string; description: string; hint: string; palette?: PaletteInfo };

/** :::palette 카드 한 장의 색과 글꼴 */
export type PaletteInfo = { background: string; text: string; point: string; fontName: string; fontFamily: string; note: string };

/** 브라우저에 저장하는 학생 진행 */
export type Progress = {
  done: string[];
  checks: Record<string, boolean>;
  /** :::choose id → 고른 카드 이름(고른 순서) */
  choices: Record<string, string[]>;
  /** :::choose id → 학생이 직접 만든 카드 이름 */
  customs: Record<string, string[]>;
  /** 입력창 값. 키는 `{choose id}:{카드 이름}:content|tag` */
  inputs: Record<string, string>;
};

export type LessonView = "student" | "teacher";

export type LessonMeta = {
  session: number;
  title: string;
  summary: string;
  duration: number;
  status: "draft" | "ready";
};

export type LessonStep = {
  id: string;
  label: string;
  title: string;
  minutes: number | null;
  nodes: MdNode[];
};

export type Lesson = {
  meta: LessonMeta;
  steps: LessonStep[];
  /** 학생 저장소의 AGENTS.md에 붙여 넣을 전체 지침 (공통 + 회차) */
  agentsGuide: string | null;
};

export type LessonIssue = { level: "error" | "warning"; message: string; line?: number };
