---
name: iaud-report-browser-check
description: 배포한 i-AUD 보고서를 chrome-devtools MCP 로 브라우저에서 직접 열어 점검하는 절차와 스니펫 모음. 보고서를 열고, 컨트롤 값을 읽고, 버튼·그리드·차트를 누르고, 알림창·확인창·새 창·서버 서비스·AI Chat 을 확인하고, 화면을 캡처한다. "브라우저로 확인해줘", "화면 점검", "배포한 보고서 열어서 테스트", "팝업 크기 확인", "클릭해서 확인", "스크린샷 찍어줘", "chrome-devtools" 요청에서 사용. 5.reportSources 보고서를 save_report 로 배포한 뒤 동작을 확인할 때 읽는다.
---

# i-AUD 보고서 브라우저 점검 (chrome-devtools MCP)

배포한 보고서가 실제 서버에서 의도대로 도는지 브라우저에서 확인하는 방법이다.
`tsc` 통과와 스키마 검증은 "화면이 뜬다"까지만 보장한다. 배치 넘침, 글자 잘림, 클릭 반응, 서버(Rhino) 실행 오류는 열어 봐야 보인다.

## 1. 전제

| 항목 | 내용 |
|---|---|
| 도구 | `mcp__chrome-devtools__*` (`list_pages`, `new_page`, `navigate_page`, `evaluate_script`, `take_screenshot`, `close_page` 등). 스키마가 지연 로드면 `ToolSearch` 로 `select:<도구명>` 을 먼저 부른다 |
| MCP 등록 | 저장소 `.mcp.json` 에는 없다. 사용자 설정에 `chrome-devtools` 가 없으면 사용자에게 등록을 부탁한다: `claude mcp add chrome-devtools -- npx chrome-devtools-mcp@latest` (Windows 는 `cmd /c npx chrome-devtools-mcp@latest`) |
| 서버 주소 | `5.reportSources/.vscode/settings.json` 의 `aud.config.ServiceURL`. 이 파일의 `ApiKey` 는 읽어서 출력하거나 다른 곳에 넘기지 않는다 |
| 배포 | 점검 전에 `npx tsc`(emit) → `save_report`. 빌드 없이 배포하면 스크립트가 빠진 채 올라간다 |

## 2. 지킬 것

- **로그인은 사람이 한다.** 자동화 Chrome 창에 로그인 화면이 뜨면 사용자에게 로그인을 부탁하고 기다린다. 계정·비밀번호를 받아 대신 넣지 않는다.
- **브라우저는 사용자와 같이 쓴다.** 사용자가 쓰는 탭(포털 탭)은 새로 고치거나 누르지 않는다. 점검은 `new_page` 의 `background: true` 로 연 별도 탭에서 하고, 끝나면 `close_page` 로 닫는다.
- **데이터를 바꾸는 동작은 먼저 묻는다.** 저장·삭제·승인처럼 DB 를 바꾸는 버튼은 시험용 데이터에만 누르고, 여러 화면에 영향을 주는 동작(기준 승인, 재계산 등)은 사용자에게 묻고 나서 누른다. 시험으로 만든 데이터는 지우고, 무엇이 남았는지 보고한다.
- **확인한 것과 못 한 것을 나눠 보고한다.** 자동 조작으로 누른 것은 "자동 조작"이라고 적는다. 실제 마우스 클릭, 팝업 차단, 다른 화면 폭은 따로 확인하지 않았으면 미확인이다.

## 3. 절차

1. `list_pages` 로 열린 탭을 본다. 사용자의 탭 번호를 기억해 두고 건드리지 않는다.
2. `new_page { url: "{ServiceURL}/AUD/main.jsp?id=<보고서코드>", background: true }` 로 보고서 하나만 연다.
   - 진입 값을 넘기려면 주소에 붙인다: `&VS_LOT_ID=LOT-190`.
   - "세션이 종료되었습니다" 알림이 뜨거나 로그인 화면으로 가면 사용자에게 로그인을 부탁한다.
3. `evaluate_script` 로 스크립트 프레임을 찾고(4장), 조회가 끝날 때까지 기다린 뒤 값을 읽는다.
4. 조작한다(5장). 조작마다 "무엇이 바뀌어야 하는가"를 정해 두고 그 값이 바뀔 때까지 기다린다.
5. `take_screenshot` 으로 배치·잘림을 눈으로 본다(6장).
6. 서버 로그에서 예외를 확인한다(8장).
7. 고칠 것이 있으면 소스 수정 → `npx tsc` → `save_report` → 같은 탭을 `navigate_page` 로 다시 연다.
8. 시험 탭을 닫는다.

## 4. 화면 구조

| 여는 방식 | 구조 |
|---|---|
| 주소로 직접 (`/AUD/main.jsp?id=…`) | 컨트롤 DOM 은 최상위 문서에, 클라이언트 스크립트는 자식 프레임에 있다 |
| 포털 (`/portal/Content.jsp`) | `window.frames[5]`(FRAME_VIEW) 안에 보고서마다 `iframe#FRAME_STUDIO_<보고서코드>`. 탭은 `li.sheet_bgbar > span.sheet_text` |
| `Matrix.ShowReportDialog` 로 연 보고서 | iframe 이 아니라 같은 문서의 `.dvDialogRoot`. 닫기 버튼은 `.btnHDClose`. 겹쳐 열면 같은 문서에 쌓인다 |
| `Matrix.Alert` | 브라우저 기본 `alert()`. `evaluate_script` 중에는 자동으로 닫혀 문구가 남지 않는다 → 5.7 |
| `Matrix.Confirm` | DOM 요소 `.dvMsgBox`, 버튼 글자 "예" / "아니오" → 5.8 |

**스크립트 프레임**은 자식 프레임 중 `Matrix.getObject` 가 있는 것이다. 프레임 번호는 화면마다 다르므로, 그 보고서에만 있는 컨트롤 이름으로 찾는다.

## 5. 스니펫

`evaluate_script` 의 `function` 에 넣는 코드다. 아래 공통 머리를 맨 앞에 두고 필요한 부분을 이어 쓴다.

### 5.1 공통 머리

```js
async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // 그 이름의 컨트롤을 가진 Matrix 가 있는 프레임 = 그 보고서의 스크립트 프레임
  const findBy = (w, name) => {
    try { if (w.Matrix && w.Matrix.getObject && w.Matrix.getObject(name)) return w; } catch (e) {}
    for (let i = 0; i < w.frames.length; i++) { try { const r = findBy(w.frames[i], name); if (r) return r; } catch (e) {} }
    return null;
  };
  let w = null;
  for (let i = 0; i < 40 && !w; i++) { w = findBy(window, 'btnSearch'); if (!w) await sleep(500); }
  if (!w) return { err: 'no script window', url: location.href, body: (document.body.innerText || '').slice(0, 200) };
  const g = n => w.Matrix.getObject(n);
  // 값이 바뀔 때까지 기다린다. 고정 sleep 만 쓰면 느린 조회에서 옛 값을 읽는다
  const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(300); } return false; };
  const press = n => { const b = g(n); (b.Element.querySelector('button,input') || b.Element).click(); };
  // AddIn / ExternalComponent 의 Shadow DOM (읽기 전용 확인용)
  const shadow = n => { let s = null; g(n).Element.querySelectorAll('*').forEach(x => { if (x.shadowRoot && !s) s = x.shadowRoot; }); return s; };

  // … 여기에 점검 코드 …
  return {};
}
```

`findBy` 에 넘기는 이름은 그 보고서에 있는 컨트롤 아무거나면 된다. 화면이 겹쳐 열려 있으면(대화창 등) 그 화면에만 있는 이름을 쓴다.

### 5.2 값 읽기와 조회

```js
const prev = g('lblApplied').Text;
press('btnSearch');
await until(() => g('lblApplied').Text !== prev, 12000);
return {
  label: g('lblApplied').Text,                 // Label, TextBox: .Text
  combo: g('cboItem').Value,                   // ComboBox: .Value ([전체] 는 '<@ALL@>')
  multi: g('mcbItem').Value,                   // MultiComboBox: 배열
  rows: g('grdMain').GetRowCount(),            // DataGrid
  cell: g('grdMain').GetRow(0).GetValue('ITEM_CD'),
  enabled: g('btnSave').IsEnabled,
  rect: (() => { const r = g('cardMain').Element.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); })()
};
```

배치 넘침은 눈으로만 보지 말고 숫자로 잡는다: 안쪽 요소의 `scrollWidth > clientWidth`, 자식의 `getBoundingClientRect().right` 가 부모보다 큰지.

### 5.3 값 넣기

```js
g('cboLotFrom').Value = 'LOT-150';            // API 로 넣기
g('mcbItem').Value = ['A', 'B'];              // MultiComboBox 는 배열
// 사용자가 고른 것처럼 OnValueChanged 까지 태우려면 내부 select 에 change 를 보낸다
const sel = g('cboModel').Element.querySelector('select');
sel.value = 'XGB'; sel.dispatchEvent(new Event('change', { bubbles: true }));
// 텍스트 입력란
const inp = g('txtName').Element.querySelector('input,textarea');
inp.value = '시험'; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
```

값이 바뀌면 바로 조회하는 콤보가 있다. API 로 `.Value` 를 넣었을 때도 `OnValueChanged` 가 불려 조회가 돈 경우가 있었다. 값을 넣은 직후에 조회 버튼을 또 누르면 조회가 두 번 돌아 결과가 섞인다. 화면 스크립트에서 `OnValueChanged` 가 조회를 부르는지 먼저 보고, 이벤트가 불렸는지는 결과 값이 바뀌었는지로 판단한다.

### 5.4 좌표로 누르기 (그리드 행, 카드, 차트 점)

컨트롤이 속한 문서를 기준으로 좌표를 잡고, Shadow DOM 안쪽 요소까지 내려가 이벤트를 보낸다.

```js
const deepAt = (doc, x, y) => { let el = doc.elementFromPoint(x, y); while (el && el.shadowRoot) { const inner = el.shadowRoot.elementFromPoint(x, y); if (!inner || inner === el) break; el = inner; } return el; };
const fire = (doc, x, y, types) => { const t = deepAt(doc, x, y); types.forEach(tp => t.dispatchEvent(new MouseEvent(tp, { bubbles: true, cancelable: true, composed: true, view: doc.defaultView, clientX: x, clientY: y, button: 0, detail: tp === 'dblclick' ? 2 : 1 }))); return t; };

const el = g('grdMain').Element, doc = el.ownerDocument, r = el.getBoundingClientRect();
fire(doc, r.left + 120, r.top + 28 + 24 + 12, ['mousemove', 'mousedown', 'mouseup', 'click']);   // 머리글 28 + 둘째 행 가운데
```

- ECharts 같은 캔버스 차트는 `mousemove` 를 먼저 보내야 점이 잡힌다.
- 포털 안에서는 좌표가 그 보고서 iframe 기준이다. 캡처에서 읽은 좌표를 쓰려면 iframe 의 위치를 빼야 한다.
- 캡처 좌표는 화면 배율이 곱해져 있다. `devicePixelRatio` 로 나눠 CSS 좌표로 바꾼다(배율 1.25 면 캡처 px ÷ 1.25).

### 5.5 그리드 칸 편집

```js
const editor = () => Array.from(doc.querySelectorAll('input.istudio-grid-text')).find(i => i.getBoundingClientRect().width > 20);
const key = (el, k, code) => ['keydown', 'keypress', 'keyup'].forEach(tp => el.dispatchEvent(new KeyboardEvent(tp, { bubbles: true, cancelable: true, key: k, code: k, keyCode: code, which: code })));
fire(doc, x, y, ['mousedown', 'mouseup', 'click', 'mousedown', 'mouseup', 'click', 'dblclick']); await sleep(500);
const ed = editor();                           // 읽기 전용 칸이면 undefined
if (ed) { ed.focus(); ed.value = '92.6'; ed.dispatchEvent(new Event('input', { bubbles: true })); key(ed, 'Enter', 13); await sleep(500); }
```

체크박스 열은 칸 가운데에 `['mousedown', 'mouseup', 'click']` 한 번이면 값이 바뀐다.

### 5.6 GridHtmlView / ExternalComponent

```js
const sr = shadow('adiList');
const rows = Array.from(sr.querySelectorAll('[data-aud-row-index]'));       // AUD-FOR="ROWS" 가 만든 줄
rows[2].dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
const model = g('ecChart').getModel();        // ExternalComponent 의 브리지 객체. 로딩 전에는 null
```

Shadow DOM 을 직접 뒤지는 것은 **점검 스크립트에서만** 한다. 보고서 스크립트에서는 금지다(`5.reportSources/CLAUDE.md`).

### 5.7 알림창(Matrix.Alert) 문구 잡기

```js
const alerts = [], seen = new Set();
const hook = x => { try { if (seen.has(x)) return; seen.add(x); x.alert = m => { alerts.push(String(m)); }; for (let i = 0; i < x.frames.length; i++) hook(x.frames[i]); } catch (e) {} };
hook(window);
press('btnSave'); await sleep(1500);
return { alerts };                              // 입력 검증 문구가 여기에 쌓인다
```

가로채기는 그 `evaluate_script` 호출 뒤에도 페이지에 남는다. 다음 호출에서 실제 알림을 보려면 탭을 다시 연다.

### 5.8 확인창(Matrix.Confirm) 답하기

```js
// position: fixed 라 offsetParent 가 null 이다. 보이는지는 getClientRects 로 본다
const boxes = () => Array.from(document.querySelectorAll('.dvMsgBox')).filter(m => m.getClientRects().length > 0 && getComputedStyle(m).display !== 'none');
press('btnDelete'); await sleep(900);
const m = boxes().pop();
const text = m ? (m.innerText || '').replace(/\s+/g, ' ').slice(0, 200) : 'no box';
// 문구가 기대한 것일 때만 답한다
if (m && text.indexOf('삭제') >= 0) Array.from(m.querySelectorAll('button')).find(x => (x.innerText || '').trim() === '예').click();
```

### 5.9 새 창(window.open)으로 가는 이동 확인

창을 실제로 띄우지 않고, 어느 주소를 어떤 값으로 여는지만 기록한다.

```js
const urls = [], seen = new Set();
const hook = x => { try { if (seen.has(x)) return; seen.add(x); x.open = function (u, n) { urls.push(String(u) + ' @' + n); return { closed: false, focus() {}, close() { this.closed = true; }, document: { title: '' } }; }; for (let i = 0; i < x.frames.length; i++) hook(x.frames[i]); } catch (e) {} };
hook(window);
press('btnGoDetail'); await sleep(500);
return { urls };
```

이 방식은 "새 창이 실제로 뜬다"를 확인하지 않는다. 보고에 그렇게 적는다.

### 5.10 서버 서비스만 부르기

```js
const call = params => new Promise(res => w.Matrix.RunScriptEx([], '서비스이름', params, p => {
  if (p.Success == false) return res({ err: p.Message });
  const t = p.DataSet.GetTable('T_RESULT');
  res({ rows: t.GetRowCount(), first: t.GetRowCount() ? t.getData(0, 'ITEM_CD') : null });
}));
return { all: await call({ VS_ITEM_CD: '' }), one: await call({ VS_ITEM_CD: 'A' }) };
```

화면을 거치지 않고 조건 조합·경계값·잘못된 입력을 빠르게 돌릴 때 쓴다. 데이터를 바꾸는 서비스는 2장의 규칙을 따른다.

### 5.11 AI Chat 컴포넌트

```js
let chat = null; for (let i = 0; i < 30 && !chat; i++) { chat = g('ecChat').getModel(); if (!chat) await sleep(500); }
const before = chat.getMessages().length;
chat.sendMessage('질문');
let last = -1, stable = 0, msgs = [];
for (let i = 0; i < 100; i++) {                 // 답 길이가 6초 동안 그대로면 끝난 것으로 본다
  await sleep(1000); msgs = chat.getMessages();
  const m = msgs[msgs.length - 1];
  const len = (m && m.role === 'assistant' && msgs.length > before) ? String(m.content || '').length : 0;
  if (len > 0 && len === last) stable++; else stable = 0;
  last = len; if (stable >= 6) break;
}
return { answer: String(msgs[msgs.length - 1].content || '') };
```

답의 숫자는 화면의 컨트롤 값과 대조한다. 도구가 화면을 바꾸는 경우 그 컨트롤 값도 같이 돌려받는다.

## 6. 캡처

- `take_screenshot { pageId, filePath }` 로 스크래치패드에 저장한 뒤 `Read` 로 본다. 문서에 넣을 그림만 프로젝트 폴더로 복사한다.
- 백그라운드 탭의 캡처는 시간 초과가 날 수 있다. 그때는 `select_page` 로 그 탭을 앞으로 가져온 뒤 다시 찍는다(사용자가 브라우저를 쓰는 중이면 먼저 알린다).
- 화면 폭은 `resize_page` 로 바꾼다. 어느 폭에서 봤는지 보고에 적는다. 배치는 폭에 따라 달라지므로 좁은 폭(예: 1366)도 필요하면 따로 본다.
- 캡처에서 봐야 할 것: 글자 잘림(…), 겹침, 스크롤바가 생긴 곳, 빈 영역, 숨겨져 있어야 할 원본 그리드가 비쳐 보이는지.

## 7. 다시 배포한 뒤

- 주소로 연 탭은 `navigate_page` 로 같은 주소를 다시 연다.
- 포털 안의 보고서는 그 프레임만 다시 읽는다: `window.frames[5].document.getElementById('FRAME_STUDIO_<코드>').contentWindow.location.reload()`. 사용자의 포털 탭에서는 하지 않는다.
- ExternalComponent 의 js/css 는 manifest 의 `version` 으로 `?v=` 가 붙는다. 버전을 올려도 manifest 가 브라우저에 캐시돼 있으면 옛 파일이 불린다. manifest 를 `fetch(url, { cache: 'reload' })` 로 한 번 받은 뒤 다시 연다(사용자에게는 강력 새로고침을 안내한다).

## 8. 서버 로그

브라우저에서 "무응답"으로 보이는 것은 대개 서버 스크립트 예외다. 조작 뒤에 로그를 본다.

- 위치: `{서버 설치 폴더}\logs\matrix\logs\` 의 `AUD.log`(실행한 SQL·서비스), `AUD_Exception.log`(예외). 로컬 개발 서버 기본 설치는 `C:\BIMATRIXServer\logs\matrix\logs\`.
- `AUD_Exception.log` 의 수정 시각이 조작 시각 이후인지 먼저 보고, 바뀌었으면 끝부분을 읽는다.
- 입력 검증으로 일부러 던진 예외(`Matrix.ThrowException`)도 여기에 남는다. 의도한 거부와 실제 오류를 구분해 보고한다.

## 9. 자주 걸리는 것

| 증상 | 원인과 대처 |
|---|---|
| `new_page` 가 "browser is already running" 으로 실패 | 예전 자동화 Chrome 이 프로필을 잡고 있다. 사용자가 로그인해 둔 창일 수 있으니 임의로 닫지 말고 물어본다 |
| 열자마자 알림창, 로그인 화면으로 이동 | 세션 만료. 사용자에게 로그인을 부탁한다 |
| 스크립트 프레임을 못 찾음 | 보고서 로딩 중이거나 컨트롤 이름이 틀렸다. 공통 머리처럼 20초까지 기다리고, 실패하면 `body` 글자를 돌려받아 오류 화면인지 본다 |
| 값을 읽었는데 옛 값 | 조회가 끝나기 전에 읽었다. `until` 로 바뀐 것을 확인하고 읽는다 |
| 예상과 다른 화면 상태 | 사용자가 같은 브라우저에서 조작 중일 수 있다. 캡처로 먼저 확인한다 |
| 버튼을 눌렀는데 반응 없음 | 잠긴 버튼(`IsEnabled` false)이거나, 확인창이 떠서 기다리는 중이다(5.8) |
| AddIn 의 줄 수가 0 | GridHtmlView 는 그리드 데이터가 바뀔 때마다 Shadow DOM 을 다시 만든다. 조회가 끝난 뒤 `shadow()` 를 다시 구한다 |
| 차트 점을 눌러도 반응 없음 | `mousemove` 를 먼저 보내지 않았거나, 화면 스크립트가 조건이 맞을 때만 반응한다. 컴포넌트 모델의 이벤트 함수를 직접 부르는 방법도 있다(`model.OnPointClick({...})`) |

## 10. 보고

- 화면별로 무엇을 눌러 무엇을 봤는지, 값은 얼마였는지 적는다.
- 고친 것과 다시 확인한 것을 나눈다.
- 확인하지 않은 것을 따로 적는다(실제 마우스 클릭, 새 창이 뜨는 것, 다른 화면 폭, 권한이 다른 계정 등).
- 시험이 남긴 흔적(저장한 데이터, 쌓인 이력, 열어 둔 창)을 적는다.
