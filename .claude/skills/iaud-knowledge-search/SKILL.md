---
name: iaud-knowledge-search
description: i-AUD 지식 문서 검색·API 존재 확인 가이드. MCP 도구 search_docs / read_doc / get_api_info 로 API 레퍼런스(클라·서버·SQL), 실무 패턴(howto), 컨트롤 mtsd 직렬화 모델, WorkFlow 모듈, 샘플 보고서 약 850건을 벡터 DB 없이 찾습니다. "이런 기능 어떻게 해?", "이 메서드 있어?", "비슷한 샘플 있어?", "이 컨트롤 JSON 속성이 뭐야?", "모듈 파라미터 뭐야?" 같은 요청에서, 그리고 스크립트에 API 를 쓰기 전에 사용하세요.
---

# i-AUD 지식 검색 가이드

Developer Kit 의 MCP 서버는 코파일럿 학습 원본(약 850건의 마크다운)과 스크립트 API 카탈로그(305 클래스)를
패키지에 내장하고 있습니다. 외부 검색 서버 없이 즉시 동작합니다.

## 1. 도구 3개와 역할

| 도구 | 역할 | 언제 |
|------|------|------|
| `get_api_info` | 클래스/멤버 **정확 조회** (상속 포함, 없으면 비슷한 이름 제안) | 코드에 API 를 쓰기 직전. "이 메서드 있나?" |
| `search_docs` | 키워드/문장으로 문서 **검색** (frontmatter keywords + 본문 BM25) | "어떻게 하나?", "패턴/샘플 있나?" |
| `read_doc` | 검색 결과 id 로 **본문 읽기** (offset/maxChars 분할) | 검색 결과를 자세히 볼 때 |
| `validate_script` | 작성한 스크립트의 **환각 API·문법 규칙·호출 순서 검증** | 스크립트를 파일에 쓰기 전·후 |

## 2. 작업 순서

```
1. get_api_info(className, member)   ← 쓰려는 API 가 실재하는지 먼저 확인
   - memberFound=false 면 suggestions 에서 고른다. 없는 API 를 지어내지 않는다.
   - Matrix·BoxStyle·Cell·DataRow·Style 은 클라/서버 양쪽에 있다 → category: "control" | "server"
2. search_docs(query, {docType?, module?})   ← 사용법·패턴·샘플
   - 빗나가면 영문 API 명 ↔ 한글 기능명으로 바꿔 다시 검색 (예: "AppendRow" ↔ "행 추가")
   - docType: reference(API 사용법) · howto(실무 패턴) · model(컨트롤 mtsd JSON 스펙) · module(WorkFlow 모듈) · sample(샘플/API 예제)
   - module: clientscript · serverscript · datasource · formbuilder · controlprops · processbot · mxgrid
3. read_doc(id)   ← 코드 블록·속성 표를 그대로 참고
```

## 3. 문서 유형별 쓰임

- **reference/** (584): 클라이언트·서버·SQL API 사용법, 컨트롤별 스크립트 속성, ExternalComponent, ProcessBot.
- **howto/** (31) 와 **manuals/**: 관리 화면 CRUD, 트랜잭션, FTP, 대시보드 배치 실측 수치 같은 실무 패턴.
- **controls/model/** (29, docType=model): 컨트롤이 `.design.json`/`.mtsd` 에 저장될 때의 JSON 속성·enum·기본값.
  `get_schema_info` 와 같은 정본(design.schema.json)에서 생성됐고, 설명이 더 자세하다.
- **modules/** (62): WorkFlow 모듈(AUD_xxx, SVC_xxx) 용도와 파라미터. `get_module_params` 와 함께 쓴다.
- **samples/** (117): 샘플 보고서 구조 설명, 클래스별 API 예제(@example).
- **server_config**: i-OLAP 서버 설정.

## 4. ⚑ 표시 문서 — 코파일럿 기준 문장 읽는 법

일부 문서(약 135건)는 웹 디자이너 코파일럿용으로 쓰여서 적용 채널 문장이 다릅니다.
검색 결과에 `note` 와 `copilotNote` 가 붙으면 아래 표로 바꿔 읽습니다. **속성 표·수치·코드는 그대로 유효**합니다.

| 문서의 표현 | Developer Kit 에서는 |
|---|---|
| `designAction createControl / updateControl {name, properties}` | `.design.json` 의 Element 를 직접 추가·수정 → `validate_part`(format=design) 로 검증 |
| `getControlModel` 로 조회 | `.design.json` 파일을 읽는다 |
| `applyModelPatch` (merge patch) | 파일 편집 → `validate_part` |
| `workflowAction {trigger, module:{code, params}}` | `build_mtsd` 의 `addWorkFlowModuleNode` / `.design.json` WorkFlow 노드 |
| `generateScript` 로 적용 | `.script.ts` / 서버 스크립트 파일 편집 → `npx tsc --noEmit` |
| `buildForm` / `proposeUiDesign` | `build_mtsd` + `generate_element` |
| "큐잉", "카드 적용" | 해당 없음 (파일 저장 후 `save_report`) |

## 5. 하지 말 것

- `search_docs` 결과 snippet 만 보고 API 시그니처를 추측하지 않는다 → `get_api_info` 로 확인.
- 컨트롤 JSON 속성명을 `reference/control/*`(스크립트 런타임 속성) 에서 가져오지 않는다 → `model` 문서 또는 `get_schema_info`.
  예: 버튼 텍스트는 스크립트에선 `Text`, 저장 파일에선 `Value`.
- 한 번 빗나갔다고 포기하지 않는다. 단어를 바꿔 2~3회 재검색 후에도 없으면 "문서 없음" 이라고 답한다.
