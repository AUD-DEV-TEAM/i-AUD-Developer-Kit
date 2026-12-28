#!/usr/bin/env node
/**
 * AUD 표준 준수 자동 검사
 * - Hook 모드(기본): Claude Code PostToolUse hook. stdin으로 tool 이벤트 JSON을 받아
 *   수정된 파일을 검사하고, 위반 발견 시 exit 2 + stderr로 Claude에게 피드백.
 * - Scan 모드: node check-aud-standards.js --scan <폴더> : 폴더 전체 검사 (리뷰어용)
 *
 * 특정 라인 예외 처리: 해당 라인에 `aud-allow: 사유` 주석을 달면 검사를 건너뜀.
 */
"use strict";
const fs = require("fs");
const path = require("path");

// ── 검사 규칙 ────────────────────────────────────────────────
const CLIENT_RULES = [
  { re: /document\s*\.\s*(createElement|getElementById|querySelector|querySelectorAll|write|createTextNode)\b/, sev: "BLOCKER",
    msg: "DOM 직접 조작 금지 — AUD 컨트롤 API를 사용하세요. 커스텀 UI가 꼭 필요하면 BaseControl/GridHtmlView의 addHTML()/addCSS()를 사용 (/iaud-base-control, /iaud-grid-html-view 참조)" },
  { re: /\bappendChild\s*\(|\bremoveChild\s*\(/, sev: "MAJOR",
    msg: "DOM 노드 직접 조작 지양 — AUD 컨트롤 API 또는 BaseControl 사용" },
  { re: /\bas\s+any\b/, sev: "MAJOR",
    msg: "`as any` 금지 — types/aud/control/의 구체적 타입으로 캐스트 (예: as DataGrid, as Button)" },
  { re: /\.Element\s*\.\s*style\s*\./, sev: "MAJOR",
    msg: "Control.Element.style 직접 접근 금지 — Style API 사용 (예: ctrl.Style.Background.Color.SetColor() + ctrl.Update()). API 부재 시에만 `// aud-allow: 사유` 주석으로 예외 처리" },
  { re: /\blet\s+matrix\s*:|\bvar\s+matrix\s*:/, sev: "MAJOR",
    msg: "소문자 matrix 금지 — 반드시 `let Matrix: Matrix;` (대문자, 런타임 자동 주입 변수)" },
  { re: /\bfetch\s*\(|new\s+XMLHttpRequest\b|\$\.ajax\s*\(/, sev: "BLOCKER",
    msg: "fetch/XHR 직접 호출 금지 — 데이터 조회는 DataSource SQL 또는 Matrix.RunScriptEx()로 서버 서비스 호출" },
  { re: /^\s*document\s*\.\s*addEventListener\s*\(\s*['"](mousemove|mouseup|mousedown)/, sev: "MINOR",
    msg: "클라이언트 스크립트는 iframe에서 실행됨 — 전역 마우스 이벤트는 parent.document에 등록" },
];

// HTML 을 직접 쓰거나 글자를 코드로 실행하는 낱말. AUD AI Studio 도 같은 표(aud-script-rules.json)를 읽는다.
(function addDangerRules() {
  let danger = [];
  try {
    danger = JSON.parse(fs.readFileSync(path.join(__dirname, "aud-script-rules.json"), "utf8")).danger || [];
  } catch {
    danger = [{ re: "\\.(innerHTML|outerHTML)\\s*=|insertAdjacentHTML\\s*\\(", what: "innerHTML·outerHTML" }]; // 표가 없을 때의 최소 규칙
  }
  for (const rule of danger) {
    CLIENT_RULES.push({ re: new RegExp(rule.re, "i"), sev: "BLOCKER",
      msg: `${rule.what} 금지 — HTML 은 BaseControl/GridHtmlView 템플릿으로, 동작은 AUD 컨트롤 API 로 만드세요` });
  }
})();

const SERVER_RULES = [
  { re: /\bArray\s*\.\s*(from|of)\s*\(|\bObject\s*\.\s*(assign|entries|values|keys)\s*\(|new\s+(Map|Set|WeakMap|WeakSet|Promise)\b|\bSymbol\s*\(/, sev: "MAJOR",
    msg: "Rhino(ES5) 미지원 문법 — ES5 방식으로 재작성 필요 (CLAUDE.md 'Rhino 제약사항' 참조)" },
  { re: /\bas\s+any\b/, sev: "MAJOR",
    msg: "`as any` 금지 — types/com/matrix/script/의 구체적 타입 사용" },
  { re: /\blet\s+matrix\s*:|\bvar\s+matrix\s*:/, sev: "MAJOR",
    msg: "소문자 matrix 금지 — 반드시 `let Matrix: Matrix;`" },
];

const SQL_RULES = [
  { re: /Connect\s*\(\s*["'](MTXRPTY|DBMS Code|DBMS_CODE)["']\s*\)/, sev: "MINOR",
    msg: "샘플/신규 코드의 DB 연결은 \"AUD_SAMPLE_DB\" 사용" },
];

// ── 파일 분류 ────────────────────────────────────────────────
function classify(fp) {
  const p = fp.replace(/\\/g, "/");
  if (!/\/src\/reports\//.test(p) && !/^src\/reports\//.test(p)) return null; // 보고서 소스만 검사
  if (/\/extcomponent\//i.test(p)) return null;      // ExternalComponent 소스는 raw HTML 허용
  if (/\.script\.(ts|js)$/.test(p)) return "client";
  if (/\/ServerScript\/[^/]+\.(ts|js)$/.test(p)) return "server";
  if (/\.(sql)$/.test(p) || /\/ServerScript\//.test(p)) return "sql";
  return null;
}

/** 주석을 공백으로 바꾼 코드. 문자열 안의 // 와 /* 는 주석이 아니다. */
function withoutComments(src) {
  let out = "";
  for (let at = 0; at < src.length; ) {
    const two = src.slice(at, at + 2);
    const one = src[at];
    if (two === "//") {
      const end = src.indexOf("\n", at);
      at = end < 0 ? src.length : end;
    } else if (two === "/*") {
      const end = src.indexOf("*/", at + 2);
      const comment = src.slice(at, end < 0 ? src.length : end + 2);
      out += comment.replace(/[^\n]/g, " ");
      at += comment.length;
    } else if (one === '"' || one === "'" || one === "`") {
      let end = at + 1;
      while (end < src.length && src[end] !== one) end += src[end] === "\\" ? 2 : 1;
      out += src.slice(at, end + 1);
      at = end + 1;
    } else {
      out += one;
      at += 1;
    }
  }
  return out;
}

function checkFile(fp) {
  let src;
  try { src = fs.readFileSync(fp, "utf8"); } catch { return []; }
  const kind = classify(fp);
  if (!kind) return [];
  const rules = kind === "client" ? CLIENT_RULES : kind === "server" ? SERVER_RULES.concat(SQL_RULES) : SQL_RULES;
  const out = [];
  const lines = src.split(/\r?\n/);
  // 주석은 지우고 문자열은 둔다(줄 번호는 그대로). 주석 속 낱말은 규칙에 걸리지 않는다.
  const code = (kind === "sql" ? src : withoutComments(src)).split(/\r?\n/);
  lines.forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith("--")) return; // SQL 주석
    if (/aud-allow/i.test(line)) return; // 명시적 예외
    for (const r of rules) {
      if (r.re.test(code[i] || "")) out.push({ file: fp, line: i + 1, sev: r.sev, msg: r.msg, code: t.slice(0, 120) });
    }
  });
  return out;
}

function walk(dir, acc) {
  let items;
  try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const it of items) {
    if (it.name === "node_modules" || it.name === "out" || it.name.startsWith(".")) continue;
    const fp = path.join(dir, it.name);
    if (it.isDirectory()) walk(fp, acc);
    else if (/\.(ts|js|sql)$/.test(it.name)) acc.push(...checkFile(fp));
  }
  return acc;
}

function report(violations) {
  if (!violations.length) return 0;
  const lines = violations.map(v => `[${v.sev}] ${v.file}:${v.line}\n    ${v.msg}\n    > ${v.code}`);
  const blockers = violations.filter(v => v.sev !== "MINOR").length;
  const head = `AUD 표준 위반 ${violations.length}건 발견 (BLOCKER/MAJOR ${blockers}건)\n` +
    `일반 HTML/DOM 방식이 아니라 AUD 컨트롤과 API로 구현해야 합니다. CLAUDE.md의 "AUD 표준 우선 원칙" 매핑 테이블과 해당 Skill을 참조하여 수정하세요.\n\n`;
  process.stderr.write(head + lines.join("\n\n") + "\n");
  return blockers > 0 ? 2 : 0;
}

// ── 실행 ────────────────────────────────────────────────────
const args = process.argv.slice(2);
if (args[0] === "--scan") {
  const target = args[1] || ".";
  const violations = fs.statSync(target).isDirectory() ? walk(target, []) : checkFile(target);
  const code = report(violations);
  if (!violations.length) console.log("AUD 표준 검사 통과 — 위반 없음: " + target);
  process.exit(code === 2 ? 1 : 0); // scan 모드는 발견 시 1
} else {
  // Hook 모드: stdin에서 PostToolUse 이벤트 수신
  let input = "";
  process.stdin.on("data", d => (input += d));
  process.stdin.on("end", () => {
    let evt = {};
    try { evt = JSON.parse(input); } catch { process.exit(0); }
    const ti = evt.tool_input || {};
    const fp = ti.file_path || ti.filePath || "";
    if (!fp) process.exit(0);
    process.exit(report(checkFile(fp)));
  });
}
