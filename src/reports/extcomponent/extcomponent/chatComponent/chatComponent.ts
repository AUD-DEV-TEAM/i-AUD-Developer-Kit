import { AUD } from "@AUD_CLIENT/AUD";
import { DataSet } from "@AUD_CLIENT/data/DataSet"; 
 
(function (global: any) { 
    'use strict';

    interface ChatMessage {
        role: 'user' | 'assistant' | 'system';
        content: string;
        /** 이 답변 턴에 실행된 보고서 스크립트 도구 요약 한 줄 — chatHistory 전송 시 content 앞에 붙는다(화면 렌더에는 미사용).
         *  설계: _AI_coding_guidelines/데이터_코파일럿_보고서스크립트도구_설계.md §5.6 */
        toolSummary?: string;
        /** 다음 턴 history 에서 제외 — 타 보고서 실행 승인 플랜 설명("…가져올까요?")처럼 승인 뒤 최종 답이 대신하는 메시지 (2026-10-23) */
        transient?: boolean;
    }

    /** 분석 보고서 결과 한 건 — addReportAction 핸들러 인자 (서버 REPORT_FILE 마커에서 뽑는다, 2026-10-22). */
    interface ChatReportInfo {
        /** REPORT_PATH 기준 폴더 (끝에 '/' 포함) — 서버 스크립트에 그대로 넘겨 파일을 읽는다 */
        folder: string;
        /** 파일명 (AIREPORT-….html) */
        file: string;
        /** folder + file */
        path: string;
        /** 다운로드 때 쓰는 저장 파일명 (제목.html) */
        saveName: string;
        /** 보고서 제목 */
        title: string;
        /** 템플릿 이름 (executive · detailView …) */
        template: string;
    }

    /** registerTool 로 등록되는 보고서 스크립트 도구 정의 (types/aud/extcomponent/ChatAI.ts ICopilotToolDefinition 과 동일). */
    interface ScriptToolDef {
        name: string;
        description: string;
        parameters?: any;
        kind?: 'query' | 'action';
        confirm?: boolean;
        label?: string;
        handler: (args: any) => any;
        /** 도구가 도는 동안 진행 표시에 보일 문구(선택). 없으면 「보고서 함수 실행 중: label」 (2026-10-28) */
        progressLabel?: string;
        /** 사용자가 실행 중 취소(입력창 [중단] · 대화 지우기)했을 때 호출(선택). 기다리지 않는다 — 긴 handler 를 끊는 용도 (2026-10-28) */
        onCancel?: () => void;
    }

    /** registerDataSource 파라미터 정의 (types/aud/extcomponent/ChatAI.ts ICopilotDataSourceDefinition.params 와 동일). */
    interface DataSourceToolParam {
        name: string;                       // :VS_XXX / :VN_XXX
        description: string;
        required: boolean;
        type: 'string' | 'number' | 'date';
        example: string;
        valueProvider?: () => any;          // 요청 시점 기본값 — 서버로 전송하지 않음
    }
    /** registerDataSource 로 등록되는 보고서 데이터소스 도구 정의 (서버가 실행 — handler 없음). */
    interface DataSourceToolDef {
        name: string;
        dataSource: string;
        description: string;
        params?: Array<Partial<DataSourceToolParam> & { name: string }>;
        columns?: Array<{ name: string; caption?: string; description?: string; key?: string }>;
        cacheTtlSec?: number;
        maxRows?: number;
    }

    /** CHART 마커 spec 의 컬럼 항목 — 서버(ChartSpecBuilder)가 내려보내는 형태. */
    interface ChartSpecColumn {
        name: string;
        role: string;       // 'category' | 'time' | 'measure'
        ratio?: boolean;
        format?: string;    // 동명 그리드 컬럼의 표시 포맷(C# 스타일) — 서버가 넣는다 (2026-10-27 §4-7)
        align?: string;     // 'left' | 'center' | 'right' — 그리드 명시 정렬
    }

    interface ChartDataSpec {
        columns: ChartSpecColumn[];
        rows: unknown[][];
        note?: string;
        /** 서버 payload.tok — 이 차트의 바탕 결과(전체 행·전체 컬럼)를 Excel 로 내려받는 암호화 토큰. 클라이언트는 보관·전달만 한다 (2026-10-27) */
        exportTok?: string;
    }

    /** manifest options에 대응하는 컴포넌트 설정 */
    /** open(anchor) 에 넘기는 viewport 기준 사각형 (getBoundingClientRect 결과와 호환) */
    /** 팝업 레이아웃 변화 알림 (setLayoutListener) — docked 면 width 가 도크 폭, floating/closed 면 호스트는 밀어 둔 공간을 되돌린다 */
    interface ChatLayoutInfo {
        mode: 'floating' | 'docked' | 'closed';
        width: number;
    }

    interface IAnchorRect {
        left: number;
        top: number;
        right: number;
        bottom: number;
    }

    interface ChatComponentConfig {
        LLMName: string;
        DisplayMode: 'popup' | 'inline';
        Theme: 'light' | 'dark';
        Placeholder: string;
        MaxHistory: number;
        FontSize: number;
        ServerHandler?: string;     // 서버 핸들러 (LLMToolChatStream / LLMLiteChatStream). 기본 LLMToolChatStream
        LLMConfigFile?: string;     // 커스텀 config 파일명 (비우면 핸들러 기본값)
        EnableSuggestions?: string | boolean; // 추천 질문 기능 사용 여부 (기본 true)
        Disclaimer?: string;                  // AI 답변 면책 메시지 (비우면 미출력)
        EnableReport?: string | boolean;      // R2: 분석 보고서 버튼 사용 여부 (기본 true)
        ReportTemplate?: string;              // R2: 보고서 템플릿명 (기본 executive)
        CrossReportCodes?: string;            // 가져올 데이터(실행 대상): 데이터 코드 · 보고서 코드 · 폴더 코드 · 보고서코드:데이터코드, 쉼표 구분. 항목 접미사 !execute = 승인 없이 즉시. 비면 가져오기 끔 — 접근방식_설계_2026-10-23
        FindReportScope?: string;             // 보고서 안내 범위 방식: IN(기본, FindReportCodes 의 폴더·보고서 — 비면 안내 끔) | ALL(권한 있는 전체)
        FindReportCodes?: string;             // FindReportScope=IN 의 안내 범위: 폴더 코드(그 폴더 보고서 전부) · 보고서 코드, 쉼표 구분
        CrossReportAccess?: string;           // 실행 대상(CrossReportCodes)의 기본 접근: CONFIRM(기본, 승인 카드 뒤 실행) | EXECUTE(즉시). 항목 접미사 !execute 가 우선
        SourceOpenMode?: string;              // 근거·안내 카드 [보고서 열기] 방식: Dialog(기본, 현재 화면 위 대화상자) | Popup(portal/popupView 새 창, POST). 'PortalTab' 은 Popup 의 옛 이름. 두 경로 모두 조건 + 현재 질문(VS_AI_CHAT_PROMPT)을 넘긴다 (2026-10-24)
        AccentColor?: string;                 // 색상 옵션(라이트 전용, #RRGGBB): 강조색 — 전송 버튼·활성 아이콘·채움 버튼·포커스. 비우면 시안 기본
        HeaderBackColor?: string;             // 헤더 띠 배경. 글자색은 명도로 자동
        PanelBackColor?: string;              // 창 본문 배경. 테두리·구분선·카드 머리글은 파생
        UserBubbleColor?: string;             // 보낸 말 버블 배경. 글자색은 명도로 자동
    }
    let AUD = global["AUD"];

    /** [스타일 구조 — 2026-11-03 새 디자인 토대]
     *  - DC_CSS (아래) 가 유일한 스타일 소스. 토큰(.dc-root{--dc-*}, 다크는 .dc-root.dc-dark) + 공통 클래스(.dc-*)
     *    + 크롬(.chat-popup* · .chat-inline* · .chat-bar* · 메시지 · 마크다운). ensureDcCss() 가 ShadowRoot 마다 한 번씩 넣는다:
     *      popup 패널 → document.body 직속 호스트 div(.chat-popup-host)의 ShadowRoot(2026-11-04, 그 전엔 document.head),
     *      inline 모드·보고서 위 입력바 → ExternalComponent 의 ShadowRoot. 제품 전역 CSS 는 어느 쪽에도 닿지 않는다.
     *    기본 색 4개(강조·헤더·본문·버블)는 같은 폴더의 chatComponent-theme.css 가 원천 — 스크립트가 직접 fetch 해 DC_CSS 뒤에 넣는다(2026-11-04).
     *    같은 셀렉터를 두 사본으로 유지하던 옛 POPUP_CSS / chatComponent.css 는 여기로 병합했다(css 파일은 404 방지용 스텁).
     *  - popup 에서만 다르게 보이던 규칙(가운데 정렬 system 메시지 등)은 ".chat-popup " 접두로 범위를 한정해 두었다.
     *  - 색은 토큰으로만 쓴다. 보고서 옵션 AccentColor·HeaderBackColor·PanelBackColor·UserBubbleColor 는
     *    _applyThemeTokens 가 루트 요소에 style.setProperty 로 덮는다(한 document 에 챗 인스턴스가 둘일 수 있어 <style> 재생성 금지).
     *  - ECharts 옵션처럼 JS 가 색을 알아야 하는 곳은 getComputedStyle(root).getPropertyValue('--dc-…') 로 읽는다.
     *  - 카드류(.dc-card/.dc-row/.dc-foot/.dc-chs/.dc-err/.dc-note)·표(.dc-table-wrap)·초기 화면(.dc-welcome)·입력창(.dc-bar) 은 공통 클래스로만 그린다.
     *    옛 .chat-* 클래스는 JS 훅(querySelector)으로 남겨 두고 .dc-* 를 덧붙였다. 옛 다크 클래스(.dark / .chat-theme-dark)와 그 규칙은 2026-11-03 에
     *    전부 토큰(.dc-root.dc-dark)으로 흡수해 지웠다 — 다크값은 현행 hex 그대로.
     *  - popup 은 페이지 전역 CSS 에 노출된다. 제품 common.css 의 ul,li{float:left; list-style:none} 때문에
     *    .chat-bubble-assistant 하위 목록에 float:none / list-style 복원 규칙이 있다 — 지우면 목록이 접혀 겹친다
     *  - 산출물: tsc -p tsconfig.extcomponent.json → 끝줄 export {}; 제거 → 3.ExternalFiles/extention/AUD/extcomponent/chatComponent.js */

    const DC_CSS = `
/* ═══ 디자인 토큰 — .dc-root 에만 선언(:root 금지: Shadow DOM 안에서는 호스트 문서를 가리킨다).
   라이트 = 2026-11-03 확정 시안 팔레트. 다크 = 현행 색값 그대로(사용자 결정 "다크는 현행 유지").
   보고서 옵션 AccentColor·HeaderBackColor·PanelBackColor·UserBubbleColor 는 _applyThemeTokens 가
   루트 요소 style.setProperty 로 같은 이름을 덮는다(라이트만). ═══ */
.dc-root{
  --dc-accent:#18181B;--dc-accent-ink:#3F3F46;--dc-accent-soft:#EFEFF1;--dc-accent-deep:#3F3F46;--dc-ring:#E4E4E7;
  --dc-hd-bg:transparent;--dc-hd-fg:#18181B;--dc-hd-border:#E6E6E9;--dc-hb:#71717A;--dc-hb-hover:#F4F4F5;
  --dc-panel:#F7F7F8;--dc-panel-bg:#F7F7F8;--dc-panel-border:#D9D9DE;
  --dc-card:#FFFFFF;--dc-card-border:#E1E1E5;--dc-card-h:#FAFAFB;--dc-line:#F1F1F3;
  --dc-ink:#18181B;--dc-body:#27272A;--dc-sec:#52525B;--dc-muted:#71717A;--dc-ph:#A1A1AA;
  --dc-bubble:#EFEFF1;--dc-bubble-ink:#18181B;
  --dc-pk-border:#C9C9CE;--dc-pk-bg:#FAFAFB;--dc-tg-border:#B8B8BE;--dc-tg-bg:#F4F4F5;--dc-focus:#A1A1AA;--dc-focus-ring:0 0 0 3px #E0E0E5;
  --dc-ok:#16A34A;--dc-ok-ink:#0F6B45;--dc-ok-soft:#E5F5EC;
  --dc-neg:#B42318;--dc-neg-ink:#7A1A12;--dc-neg-soft:#FEF3F2;--dc-neg-border:#F4C7C3;
  --dc-guide:#5B3DB0;--dc-guide-soft:#EDE7FB;--dc-warn:#9A4A06;--dc-warn-soft:#FFF1E6;--dc-folder:#D9A441;
  --dc-info-soft:#E3EAF6;--dc-info-ink:#1F3A66;
  --dc-input-bg:#FFFFFF;--dc-bar-border:#D4D4D8;--dc-bar-shadow:0 2px 10px rgba(0,0,0,.06);
  --dc-disc-fg:#8a6d1a;--dc-disc-bg:#fff8e6;--dc-disc-border:#f2e3b3;
  --dc-card-shadow:0 1px 2px rgba(0,0,0,.04);--dc-menu-shadow:0 12px 32px rgba(0,0,0,.12);
  --dc-scroll:rgba(48,48,49,.22);--dc-scroll-hover:rgba(48,48,49,.38);--dc-handle:#C2C2C5;--dc-code-bg:rgba(15,15,95,.05);--dc-pre-bg:#242425;--dc-pre-fg:#F3F3F7;--dc-quote:#DADADE;
  --dc-font:'IBM Plex Sans KR','Malgun Gothic',-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;
  --dc-mono:'IBM Plex Mono',Consolas,"Liberation Mono",Menlo,monospace;
}
.dc-root.dc-dark{
  --dc-accent:#66A3FF;--dc-accent-ink:#99C2FF;--dc-accent-soft:#2A3F66;--dc-accent-deep:#3385FF;--dc-ring:#3385FF;
  --dc-hd-bg:#242425;--dc-hd-fg:#AAAAAC;--dc-hd-border:#48484A;--dc-hb:#AAAAAC;--dc-hb-hover:#303031;
  --dc-panel:#242425;--dc-panel-bg:#242425;--dc-panel-border:#48484A;
  --dc-card:#272727;--dc-card-border:#48484A;--dc-card-h:#303031;--dc-line:#48484A;
  --dc-ink:#F3F3F7;--dc-body:#F3F3F7;--dc-sec:#DADADE;--dc-muted:#AAAAAC;--dc-ph:#919194;
  --dc-bubble:#303031;--dc-bubble-ink:#F3F3F7;
  --dc-pk-border:#66A3FF;--dc-pk-bg:#2A3F66;--dc-tg-border:#66A3FF;--dc-tg-bg:#2A3F66;--dc-focus:#66A3FF;--dc-focus-ring:0 0 0 3px #3385FF;
  --dc-ok:#3FB8A6;--dc-ok-ink:#3FB8A6;--dc-ok-soft:#1F3A33;
  --dc-neg:#E57368;--dc-neg-ink:#F6B3AD;--dc-neg-soft:#3A2422;--dc-neg-border:#5A3330;
  --dc-guide:#B9A7E8;--dc-guide-soft:#2E2745;--dc-warn:#F2B27A;--dc-warn-soft:#3A2A1C;--dc-folder:#D9A441;
  --dc-info-soft:#2A3348;--dc-info-ink:#C9D3E6;
  --dc-input-bg:#303031;--dc-bar-border:#48484A;--dc-bar-shadow:0 2px 6px rgba(0,0,0,.45);
  --dc-disc-fg:#f2e3b3;--dc-disc-bg:#242425;--dc-disc-border:#8a6d1a;
  --dc-card-shadow:0 1px 2px rgba(0,0,0,.4);--dc-menu-shadow:0 12px 32px rgba(0,0,0,.5);
  --dc-scroll:rgba(255,255,255,.22);--dc-scroll-hover:rgba(255,255,255,.38);--dc-handle:#606062;--dc-code-bg:rgba(255,255,255,.08);--dc-pre-bg:#181818;--dc-pre-fg:#F3F3F7;--dc-quote:#48484A;
}

/* ═══ 공통 클래스 (.dc-*) — 카드·버튼·칩·안내·표·입력창·초기 화면. 모양 규칙은 여기 한 곳.
   기존 .chat-* 클래스는 JS 훅(querySelector)으로 쓰이므로 유지하고 .dc-* 를 덧붙인다. ═══ */
.dc-card{background:var(--dc-card);border:1px solid var(--dc-card-border);border-radius:12px;overflow:hidden;box-shadow:var(--dc-card-shadow);color:var(--dc-ink);text-align:left}
.dc-card-h{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid var(--dc-line);font-weight:600;background:var(--dc-card-h);font-size:12.5px;color:var(--dc-hd-fg)}
.dc-card-h .dc-sub{font-weight:400;color:var(--dc-muted);font-size:12px}
.dc-row{display:flex;align-items:flex-start;gap:9px;padding:10px 12px;border-bottom:1px solid var(--dc-line);font-size:12.5px}
.dc-row:last-child{border-bottom:0}
.dc-row.dc-pk{background:var(--dc-accent-soft)}
.dc-row.dc-done{background:var(--dc-card-h)}
.dc-row.dc-fail{background:var(--dc-neg-soft)}
.dc-ic{width:24px;height:24px;border-radius:6px;background:var(--dc-line);color:var(--dc-body);display:grid;place-items:center;flex:none}
.dc-ic.dc-fd{color:var(--dc-folder)}
.dc-ic.dc-doc{background:var(--dc-accent-soft);color:var(--dc-accent)}
.dc-row.dc-done .dc-ic{background:var(--dc-ok-soft);color:var(--dc-ok-ink)}
.dc-row.dc-fail .dc-ic{background:var(--dc-neg-soft);color:var(--dc-neg)}
.dc-d{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.dc-d b{font-weight:500;color:var(--dc-ink);display:block}
.dc-d b em{font-style:normal;color:var(--dc-ph);font-weight:400}
.dc-d small{display:block;color:var(--dc-muted);font-size:11.5px;line-height:1.45}
.dc-d .dc-why{display:block;color:var(--dc-neg);font-size:11.5px;margin-top:3px}
.dc-d .dc-nt{font-size:11.5px;color:var(--dc-sec);margin-top:2px}
.dc-kv{display:grid;grid-template-columns:auto minmax(0,1fr);gap:1px 8px;font-size:11.5px;color:var(--dc-body);margin-top:2px}
.dc-kv span:nth-child(odd){color:var(--dc-muted);white-space:nowrap}
.dc-a{display:flex;gap:4px;align-items:center;flex:none}
.dc-foot{display:flex;gap:6px;padding:10px 12px;background:var(--dc-card-h);border-top:1px solid var(--dc-line);align-items:center;flex-wrap:wrap}
.dc-foot .dc-hint{flex:1;font-size:11.5px;color:var(--dc-muted);min-width:0}
.dc-btn{height:28px;padding:0 11px;border-radius:7px;border:1px solid var(--dc-card-border);background:var(--dc-card);color:var(--dc-body);font:inherit;font-size:12px;display:inline-flex;align-items:center;gap:5px;flex:none;cursor:pointer;box-sizing:border-box;line-height:1}
.dc-btn:hover{background:var(--dc-hb-hover)}
.dc-btn.dc-fill{background:var(--dc-accent);border-color:var(--dc-accent);color:#FFFFFF;font-weight:600}
.dc-btn.dc-fill:hover{background:var(--dc-accent-deep);border-color:var(--dc-accent-deep)}
.dc-btn.dc-danger{background:var(--dc-neg);border-color:var(--dc-neg);color:#FFFFFF;font-weight:600}
.dc-btn.dc-txt{border-color:transparent;background:transparent;color:var(--dc-accent-ink);padding:0 6px}
.dc-btn.dc-sm{height:24px;padding:0 8px;font-size:11.5px}
.dc-btn.dc-pk{border-color:var(--dc-accent);background:var(--dc-accent-soft);color:var(--dc-accent-ink)}
.dc-btn:disabled{opacity:.5;cursor:default;pointer-events:none}
.dc-btn svg{flex:none}
.dc-na{font-size:11.5px;color:var(--dc-ph);white-space:nowrap}
.dc-bd{font-size:10.5px;font-weight:600;border-radius:999px;padding:0 7px;line-height:17px;white-space:nowrap;color:var(--dc-accent-ink);background:var(--dc-accent-soft)}
.dc-bd.dc-ok{color:var(--dc-ok-ink);background:var(--dc-ok-soft)}
.dc-bd.dc-guide{color:var(--dc-guide);background:var(--dc-guide-soft)}
.dc-bd.dc-warn{color:var(--dc-warn);background:var(--dc-warn-soft)}
.dc-bd.dc-off{color:var(--dc-muted);background:var(--dc-line);font-weight:500}
.dc-card-h .dc-bd{margin-left:auto}
.dc-st{font-size:11.5px;color:var(--dc-muted);display:inline-flex;align-items:center;gap:5px}
.dc-st.dc-ok{color:var(--dc-ok-ink)}
.dc-st.dc-ok i{width:7px;height:7px;border-radius:50%;background:var(--dc-ok);display:inline-block}
.dc-cfm{margin:0 12px 12px;border:1px solid var(--dc-neg-border);background:var(--dc-neg-soft);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;font-size:12.5px;color:var(--dc-neg-ink);line-height:1.5}
.dc-cfm .dc-bs{display:flex;gap:6px}
.dc-note{background:var(--dc-info-soft);border-radius:10px;padding:9px 12px;font-size:12.5px;color:var(--dc-info-ink);line-height:1.5;display:flex;gap:8px;align-items:flex-start;text-align:left}
.dc-note svg{flex:none;color:var(--dc-sec);margin-top:2px}
.dc-err{background:var(--dc-neg-soft);border:1px solid var(--dc-neg-border);border-radius:10px;padding:9px 12px;font-size:12.5px;color:var(--dc-neg-ink);line-height:1.5;display:flex;gap:8px;align-items:flex-start;text-align:left}
.dc-err svg{flex:none;color:var(--dc-neg);margin-top:2px}
.dc-err b{font-weight:600}
.dc-fail{background:var(--dc-line);border-radius:10px;padding:9px 12px;font-size:12px;font-weight:600;color:var(--dc-body);display:flex;gap:8px;align-items:flex-start;line-height:1.5}
.dc-fail svg{flex:none;color:var(--dc-muted);margin-top:2px}
.dc-chs{display:flex;flex-direction:column;gap:6px}
.dc-chs button{text-align:left;border:1px solid var(--dc-card-border);border-radius:10px;background:var(--dc-card);padding:9px 12px;font:inherit;font-size:12.5px;color:var(--dc-body);display:flex;align-items:center;gap:8px;box-shadow:var(--dc-card-shadow);cursor:pointer}
.dc-chs button .dc-n{width:20px;height:20px;border-radius:6px;background:var(--dc-line);font-size:11px;display:grid;place-items:center;color:var(--dc-muted);flex:none}
.dc-chs button:hover{background:var(--dc-hb-hover)}
.dc-chs button.dc-pk{border-color:var(--dc-accent);background:var(--dc-accent-soft)}
.dc-chs button.dc-pk .dc-n{background:var(--dc-accent);color:#FFFFFF}
.dc-chs button:disabled{opacity:.55;cursor:default}
.dc-hint{font-size:11.5px;color:var(--dc-muted)}
.dc-sec{font-size:11px;font-weight:600;color:var(--dc-sec);letter-spacing:.04em;display:flex;align-items:center;gap:6px}
.dc-sec .dc-r{margin-left:auto;font-weight:400;letter-spacing:0;color:var(--dc-ph)}
.dc-grp{display:flex;flex-direction:column;gap:7px}
.dc-aft{display:flex;align-items:center;gap:6px;margin-top:6px}
.dc-gh{height:24px;padding:0 8px;border-radius:6px;border:1px solid var(--dc-card-border);background:var(--dc-card);font:inherit;font-size:11px;color:var(--dc-muted);display:inline-flex;align-items:center;gap:4px;cursor:pointer}
.dc-gh.on{border-color:#B8B8BE;background:#F4F4F5;color:#3F3F46}
.dc-dark .dc-gh.on{border-color:rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:inherit}
.dc-gh svg{color:var(--dc-ph)}
.dc-gh.dc-pk{border-color:var(--dc-pk-border);background:var(--dc-pk-bg);color:var(--dc-accent-ink)}
.chat-chart-card .dc-gh.dc-pk{border-color:var(--dc-tg-border);background:var(--dc-tg-bg)}
.chat-table-tools{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:2px 0 8px}
.dc-gh.dc-pk svg{color:var(--dc-accent)}
.dc-fade{color:var(--dc-ph) !important}
/* 결과표 */
.dc-table-wrap{background:var(--dc-card);border:1px solid var(--dc-card-border);border-radius:10px;overflow:hidden;box-shadow:var(--dc-card-shadow);margin:.6em 0}
.dc-table-wrap .dc-sc{overflow-x:auto}
.dc-table-wrap table{border-collapse:collapse;width:100%;font-size:12px;margin:0}
.dc-table-wrap th,.dc-table-wrap td{padding:6px 10px;border:0;border-bottom:1px solid var(--dc-line);white-space:nowrap;text-align:left;background:transparent}
.dc-table-wrap th{background:var(--dc-card-h);color:var(--dc-sec);font-weight:600;font-size:11.5px}
.dc-table-wrap td[align=right],.dc-table-wrap th[align=right]{text-align:right;font-variant-numeric:tabular-nums}
.dc-table-wrap tbody tr:last-child td{border-bottom:0}
.dc-table-wrap .dc-more{display:flex;align-items:center;justify-content:center;padding:5px 10px;border-top:1px solid var(--dc-line);font-size:11px;color:var(--dc-muted);background:var(--dc-card-h)}
/* 초기 화면 */
.dc-welcome{display:flex;flex-direction:column;gap:16px;padding:8px 6px 2px;text-align:left}   /* .chat-messages 10px + 8/6 = 시안 18/16 */
.dc-welcome h2{margin:0;font-size:13px;font-weight:700;color:var(--dc-ink)}
.dc-sugs{background:var(--dc-card);border:1px solid var(--dc-card-border);border-radius:12px;overflow:hidden;box-shadow:var(--dc-card-shadow)}
.dc-si{display:flex;align-items:center;gap:8px;width:100%;min-height:34px;text-align:left;padding:0 12px;border:0;border-bottom:1px solid var(--dc-line);background:transparent;font:inherit;font-size:12px;color:var(--dc-ink);cursor:pointer;box-sizing:border-box}
.dc-si:last-child{border-bottom:0}
.dc-si:hover{background:var(--dc-card-h)}
.dc-si svg{flex:none;color:var(--dc-ph)}
.dc-si span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dc-ctls{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;overflow:hidden}
.dc-ci{width:30px;height:30px;flex:none;border-radius:8px;display:grid;place-items:center;background:var(--dc-card);border:1px solid var(--dc-card-border);color:var(--dc-ph)}
.dc-ci.dc-on{background:var(--dc-accent);border-color:var(--dc-accent);color:#FFFFFF;box-shadow:0 0 0 3px var(--dc-ring)}
.dc-more-chip{height:26px;padding:0 8px;border-radius:8px;border:1px dashed var(--dc-bar-border);background:transparent;font:inherit;font-size:11.5px;color:var(--dc-sec);display:inline-flex;align-items:center;gap:3px;white-space:nowrap;cursor:pointer}
/* 입력창(알약) */
.dc-barw{flex:none;position:relative;margin:0 16px 14px}
.dc-jump{position:absolute;right:4px;top:-42px;width:30px;height:30px;border-radius:50%;border:1px solid var(--dc-bar-border);background:var(--dc-card);box-shadow:0 2px 8px rgba(0,0,0,.10);display:grid;place-items:center;color:var(--dc-sec);padding:0;font:inherit;cursor:pointer;z-index:3}
.dc-bar{height:44px;background:var(--dc-input-bg);border:1px solid var(--dc-bar-border);border-radius:12px;box-shadow:var(--dc-bar-shadow);display:flex;align-items:center;gap:6px;padding:0 7px;box-sizing:border-box}
.dc-bar:focus-within{border-color:var(--dc-focus);box-shadow:var(--dc-focus-ring),var(--dc-bar-shadow)}   /* 테두리색 + 3px 링 + 기본 그림자. 색은 회색(--dc-focus / --dc-focus-ring) — 보고서가 강조색을 고르면 그 색 */
.dc-bar.dc-busy{background:var(--dc-card-h)}
.dc-bar .dc-tx{flex:1;min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:12px;line-height:1.4;color:var(--dc-ink);padding:0;margin:0;resize:none;height:20px;overflow:hidden;white-space:nowrap}
.dc-bar .dc-tx::placeholder{color:var(--dc-ph)}
.dc-rb{width:30px;height:30px;flex:none;border-radius:8px;border:0;background:transparent;color:var(--dc-muted);display:grid;place-items:center;padding:0;font:inherit;cursor:pointer;box-sizing:border-box}
.dc-rb svg{display:block}
.dc-rb.dc-plus:hover,.dc-rb.dc-plus.dc-on{background:var(--dc-hb-hover);color:var(--dc-accent-ink)}
.dc-rb.dc-go{background:var(--dc-accent);color:#FFFFFF}
.dc-rb.dc-go:hover{background:var(--dc-accent-deep)}
.dc-rb.dc-go.dc-off{background:var(--dc-line);color:var(--dc-ph);cursor:default}
.dc-rb.dc-stop{border:1px solid var(--dc-card-border);background:var(--dc-card);color:var(--dc-ink)}
.dc-rb.dc-stop i{width:10px;height:10px;border-radius:2px;background:var(--dc-ink);display:block}
.dc-rb:disabled{opacity:.5;cursor:default}
.dc-menu{position:absolute;left:0;bottom:calc(100% + 6px);min-width:200px;background:var(--dc-card);border:1px solid var(--dc-bar-border);border-radius:12px;box-shadow:var(--dc-menu-shadow);padding:6px;z-index:5}
.dc-mi{display:grid;grid-template-columns:24px minmax(0,1fr);gap:8px;align-items:center;padding:7px 8px;border-radius:8px;font-size:12px;font-weight:600;color:var(--dc-ink);cursor:pointer;border:0;background:transparent;width:100%;text-align:left;font-family:inherit}
.dc-mi:hover,.dc-mi.dc-on{background:var(--dc-accent-soft)}
.dc-mi .dc-ic{background:var(--dc-line)}
.dc-mi.dc-on .dc-ic{background:var(--dc-accent);color:#FFFFFF}
.dc-mi small{display:block;font-size:11px;font-weight:400;color:var(--dc-muted);margin-top:1px}
.dc-mi:disabled{opacity:.45;cursor:default}
.dc-thumb{height:64px;width:96px;flex:none;border-radius:6px;border:1px solid var(--dc-card-border);background:var(--dc-card);position:relative;overflow:hidden}
.dc-thumb i{position:absolute;left:8px;right:8px;height:4px;border-radius:2px;background:var(--dc-accent-soft)}
.dc-thumb i:nth-child(1){top:8px;width:40px;background:var(--dc-hd-fg);height:5px}
.dc-thumb i:nth-child(2){top:20px}
.dc-thumb i:nth-child(3){top:28px;width:50px}
.dc-thumb b{position:absolute;left:8px;bottom:8px;width:14px;height:18px;background:#6480FF;border-radius:1px}
.dc-thumb b+b{left:26px;height:12px;background:#17A2B8}
.dc-thumb b+b+b{left:44px;height:22px;background:#67C2AA}
.dc-mono{font-family:var(--dc-mono);font-size:11px;color:var(--dc-body)}
.dc-via{display:block;font-size:11px;color:var(--dc-sec);margin-top:3px}
.dc-sys-nm{font-family:var(--dc-mono);font-size:11.5px;color:var(--dc-muted)}

/* ═══════════════════════════════════════════════════
   ChatComponent — 인라인 입력바 + 플로팅 대화 레이어 (popup)
                 / 고정 대화 레이아웃 (inline)
   ═══════════════════════════════════════════════════ */
/* ── inline 모드: 컨테이너 전체에 [헤더 + 메시지 + 입력바] 고정 ── */
.chat-inline {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    overflow: hidden;
    border-radius: 10px;
    border: 1px solid #DADADE;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
}
/* 헤더 — aidesigner 채팅 패널(#aidChat .aidChatHd)과 같은 모양: 회색 제목 + 하단 1px 경계 */
.chat-inline-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 36px;
    box-sizing: border-box;
    /* 아래 padding 1px: 내용 높이 36-1(테두리)-1 = 34 → 26px 버튼이 정수 좌표(4px)에 놓여 마스크 아이콘이 흐려지지 않는다 (2026-10-26) */
    padding: 0 6px 1px 12px;
    flex-shrink: 0;
    user-select: none;
    color: #737377;
    border-bottom: 1px solid #DADADE;
}
.chat-inline-title {
    font-weight: 700;
    font-size: 1em;
}
.chat-inline-btn {
    border: none;
    cursor: pointer;
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: 3px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s, color 0.15s;
}
.chat-inline-btn-clear {
    background: none;
    color: inherit;
}
.chat-inline-btn-clear:hover {
    background: #F3F3F7;
}
.chat-inline-messages {
    flex: 1 1 0%;
    min-height: 0;
}
/* 구분선 없음 — 입력 카드의 그림자가 떠 있는 느낌을 맡는다.
   오른쪽 padding 20 = 12 + 8: 전송 버튼이 음수 margin 으로 입력창 안에 들어가면 컨테이너의
   오른쪽 끝이 버튼 끝에 맞춰져 입력창이 안쪽 여백(8)만큼 밖으로 나온다. 그만큼 더 줘서 좌우를 12 로 맞춘다 */
.chat-inline-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 20px 12px 12px;
    flex-shrink: 0;
}
.chat-inline-bar .chat-bar-input {
    flex: 1;
    /* inline 모드는 최소 2줄에서 시작해 내용만큼 자란다 — 2줄(1.4em × 2) + 상하 padding 12 + 테두리 2.
       상한(5줄)·field-sizing 자동 확장은 .chat-bar-input 공통 규칙 그대로 (2026-10-26 사용자 지시) */
    min-height: calc(1.4em * 2 + 14px);
}
/* inline — light. 배경은 Copilot 패널(#copilotApp)과 같은 그라데이션 —
   위에 얹히는 헤더·메시지·입력바는 배경이 없어 끊김 없이 비친다 */
.chat-theme-light.chat-inline {
    background: linear-gradient(165deg, #FFFFFF 0%, #F1F6FE 68%, #E6F0FF 82%, #d1eeff 100%);
    color: #48484A;
}
.chat-theme-light.chat-inline .chat-bar-input {
    background: #FFFFFF;
    color: #303031;
}
/* inline — dark */
/* ── 인라인 바 (ExternalComponent 영역 안) ── */
/* 오른쪽 padding 16 = 8 + 8: 전송·토글 버튼이 입력창 안으로 들어가면서 입력창이 컨테이너 밖으로
   안쪽 여백(8)만큼 나오는 것을 상쇄한다 (.chat-inline-bar 와 같은 이유) */
.chat-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    padding: 4px 16px 4px 8px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
}
/* 입력 카드 — 테두리 대신 그림자로 떠 보이게. 테두리는 투명으로 자리만 잡아 두어
   포커스 때 색만 바뀌며 부드럽게 이어진다 (border:none 이면 보간 대상이 없다).
   오른쪽 44px 는 카드 안에 들어오는 전송 버튼 자리(안쪽 여백 8 + 버튼 28 + 여백 8).
   높이는 고정하지 않고 min/max 사이에서 내용만큼 자란다:
     min-height 32px = 한 줄(line-height 1.4 × 0.92em ≈ 18) + 상하 padding 12 + 테두리 2 → 전송 버튼(28px)보다 살짝 크다
     max-height    = 5줄 + padding + 테두리, 그 이상은 스크롤
   내용 맞춤은 field-sizing:content(Chromium) 가 하고, 미지원 브라우저는 _initAutoGrow 가 input 마다 높이를 맞춘다 */
.chat-bar-input {
    flex: 1;
    resize: none;
    border: 1px solid transparent;
    border-radius: 12px;
    padding: 6px 44px 6px 12px;
    font-size: 0.92em;
    font-family: inherit;
    line-height: 1.4;
    height: auto;
    min-height: 32px;
    max-height: calc(1.4em * 5 + 14px);
    field-sizing: content;
    outline: none;
    overflow-y: auto;
    box-sizing: border-box;
    box-shadow: 0 2px 6px rgba(35, 62, 102, .06), 0 10px 28px rgba(35, 62, 102, .10);
    transition: border-color 0.15s;
    /* 스크롤바 숨김 (스크롤은 동작) */
    scrollbar-width: none;           /* Firefox */
    -ms-overflow-style: none;        /* IE/Edge */
}
.chat-bar-input::-webkit-scrollbar {
    display: none;                   /* Chrome/Safari */
}
.chat-bar-input:focus {
    border-color: #99C2FF;
}
/* 보고서 위에 바로 그려지는 입력바(popup 모드의 .chat-bar)에서는 그림자를 두지 않는다 —
   보고서 배경 위에 떠 보이면 어색하다. 대신 1px 경계선으로 자리를 잡는다 */
.chat-bar .chat-bar-input {
    box-shadow: none;
    border-color: #DADADE;
    /* 버튼 둘(토글 + 전송)이 들어오는 자리: 8 + 28 + 8 + 28 + 8 */
    padding-right: 80px;
    /* bar 모드는 입력창이 컨트롤(ExternalComponent) 높이를 채운다: 최대 = 바 높이(상하 padding 4 제외), 최소 = 32px.
       내용 기준 확장(field-sizing)이 아니라 컨테이너 기준이므로 stretch 로 늘리고 field-sizing 은 끈다 */
    align-self: stretch;
    max-height: none;
    field-sizing: fixed;
}
.chat-bar .chat-bar-input:focus {
    border-color: #99C2FF;
}
/* 전송/토글 버튼 — aidesigner 레일의 AI 버튼(#btnAidChat)과 같은 색·모션.
   전송 버튼은 마크업상 입력창 뒤에 오는 형제라, 음수 margin 으로 입력창 오른쪽 안에 끌어들인다
   (-44 = 버튼 28 + 안쪽 여백 8 + 바 gap 8). DOM 을 바꾸지 않고 세 모드(bar / inline / popup) 공통 */
.chat-bar-send,
.chat-bar-toggle {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    min-height: 28px;
    align-self: center;
    margin-bottom: 0;
    border: none;
    border-radius: 50%;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s, transform 0.15s, box-shadow 0.15s;
}
.chat-bar-send {
    margin-left: -44px;
    z-index: 1;
    background: linear-gradient(135deg, #0066FF, #0052CC);
    color: #FFFFFF;
    /* 두 번째 칸이 hover 후광 링 자리 — 미리 투명으로 두어야 hover 때 링이 transition 으로 번진다.
       의사요소 대신 box-shadow 를 쓰면 hover 의 transform 이 만드는 쌓임 맥락에 영향받지 않는다 */
    box-shadow: 0 2px 6px rgba(30, 60, 120, .35), 0 0 0 0 transparent;
    font-size: 0;
}
/* 다크 — 어두운 바탕에서는 primary-40 알파 링이 묻히므로 hover 링을 밝은 primary-70 알파로 */
/* 아이콘은 Copilot 패널(.copilot-send)과 같은 SVG 를 mask 로 그린다.
   JS 가 innerHTML 로 넣는 <svg> 는 감추고 ::before 가 대신한다 — 전송/중단 토글은 .chat-bar-stop 클래스로 따라온다 */
.chat-bar-send svg {
    display: none;
}
.chat-bar-send::before {
    content: '';
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    background-color: currentColor;
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
    -webkit-mask-position: center;
    mask-position: center;
    -webkit-mask-size: 18px 18px;
    mask-size: 18px 18px;
    -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M440-160v-487L216-423l-56-57 320-320 320 320-56 57-224-224v487h-80Z'/%3E%3C/svg%3E");
    mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M440-160v-487L216-423l-56-57 320-320 320 320-56 57-224-224v487h-80Z'/%3E%3C/svg%3E");
}
.chat-bar-send.chat-bar-stop::before {
    -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M264-264v-432h432v432H264Z'/%3E%3C/svg%3E");
    mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M264-264v-432h432v432H264Z'/%3E%3C/svg%3E");
}
/* bar 모드 — 팝업 토글도 입력창 안으로. 마크업 순서는 [입력][전송][토글] 이지만 order 로
   [입력][토글][전송] 으로 바꿔 전송이 맨 오른쪽(Copilot 과 같은 자리)에 오게 한다.
   토글 -80 = 토글 28 + 여백 8 + 전송 28 + 여백 8 + 바 gap 8. 전송은 토글 뒤에 gap 8 로 자연히 놓인다 */
.chat-bar .chat-bar-toggle {
    order: 1;
    margin-left: -80px;
    z-index: 1;
}
.chat-bar .chat-bar-send {
    order: 2;
    margin-left: 0;
}
.chat-bar-send:hover {
    background: linear-gradient(135deg, #3385FF, #0066FF);
    transform: scale(1.06);
    box-shadow: 0 6px 20px rgba(30, 60, 120, .18), 0 0 0 4px rgba(0, 82, 204, .15);
}
.chat-bar-send.chat-bar-stop {
    background: #d0553f;
}
.chat-bar-send.chat-bar-stop:hover {
    background: #b8452f;
}
.chat-bar-toggle {
    background: #F3F3F7;
    color: #737377;
    font-size: 0;
}
/* 팝업 열기 아이콘(open_in_new) — 전송 버튼과 같은 방식: JS 의 <svg> 는 감추고 ::before 마스크.
   도형이 960 박스의 70% 라 20px 마스크로 14px 로 보인다 */
.chat-bar-toggle svg {
    display: none;
}
.chat-bar-toggle::before {
    content: '';
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    background-color: currentColor;
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
    -webkit-mask-position: center;
    mask-position: center;
    -webkit-mask-size: 20px 20px;
    mask-size: 20px 20px;
    -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M216-144q-29.7 0-50.85-21.15Q144-186.3 144-216v-528q0-29.7 21.15-50.85Q186.3-816 216-816h264v72H216v528h528v-264h72v264q0 29.7-21.15 50.85Q773.7-144 744-144H216Zm171-192-51-51 357-357H576v-72h240v240h-72v-117L387-336Z'/%3E%3C/svg%3E");
    mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M216-144q-29.7 0-50.85-21.15Q144-186.3 144-216v-528q0-29.7 21.15-50.85Q186.3-816 216-816h264v72H216v528h528v-264h72v264q0 29.7-21.15 50.85Q773.7-144 744-144H216Zm171-192-51-51 357-357H576v-72h240v240h-72v-117L387-336Z'/%3E%3C/svg%3E");
}
.chat-bar-toggle:hover {
    background: #DADADE;
}
.chat-bar-toggle-active {
    background: linear-gradient(135deg, #0066FF, #0052CC);
    color: #FFFFFF;
}
.chat-bar-toggle-active:hover {
    background: linear-gradient(135deg, #3385FF, #0066FF);
}
/* ── 팝업 레이어 (호스트 div 의 Shadow DOM 안, position:fixed) ── */
@keyframes chat-pop-in {
    from { opacity: 0; transform: translateY(10px) scale(0.97); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
}
/* ── 레이어 헤더 (드래그) — #aidChat .aidChatHd 와 같은 모양 ── */
/* 헤더 버튼 아이콘 — aidesigner 채팅 헤더(#aidChat .aidChatHd .x)와 같은 SVG 를 mask 로 그린다.
   JS 가 innerHTML 로 넣는 <svg> 는 감추고 ::before 가 대신한다. 12px 박스에 초기화 아이콘만 20px 마스크 —
   아트워크 자체 여백(도형이 960 박스의 60%)을 상쇄해 X 와 시각 크기(12px)를 맞춘 값 */
.chat-inline-btn svg,
.chat-popup-btn svg {
    display: none;
}
.chat-inline-btn::before,
.chat-popup-btn::before {
    content: '';
    width: 12px;
    height: 12px;
    flex-shrink: 0;
    background-color: currentColor;
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
    -webkit-mask-position: center;
    mask-position: center;
    -webkit-mask-size: 12px 12px;
    mask-size: 12px 12px;
}
/* 새 채팅 — Material add_comment(말풍선 + 더하기), aidesigner 코파일럿 패널(#aidChatClearBtn)과 같은 아이콘·16px 출력 (2026-10-26 사용자 지시).
   아트워크가 viewBox(864) 를 꽉 채우므로 ::before 박스와 마스크를 둘 다 16px 로 */
.chat-inline-btn-clear::before,
.chat-popup-btn-clear::before {
    width: 16px;
    height: 16px;
    -webkit-mask-size: 16px 16px;
    mask-size: 16px 16px;
    -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='48 -912 864 864'%3E%3Cpath d='m48-96 81-276q-16-36-24.5-75T96-528q0-80 30-149.5t82.5-122Q261-852 330.96-882t149.5-30q79.54 0 149.04 30 69.5 30 122 82.5T834-677.28q30 69.73 30 149Q864-449 834-379t-82.5 122.5Q699-204 629.5-174T480-144q-42 0-81-8.5T324-177L48-96Zm107-107 174-51q11 5 51 21.5T480-216q130 0 221-91t91-221q0-130-91-221t-221-91q-130 0-221 91t-91 221q0 60 16 99.5t22 51.5l-51 174Zm289-181h72v-108h108v-72H516v-108h-72v108H336v72h108v108Zm30-138Z'/%3E%3C/svg%3E");
    mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='48 -912 864 864'%3E%3Cpath d='m48-96 81-276q-16-36-24.5-75T96-528q0-80 30-149.5t82.5-122Q261-852 330.96-882t149.5-30q79.54 0 149.04 30 69.5 30 122 82.5T834-677.28q30 69.73 30 149Q864-449 834-379t-82.5 122.5Q699-204 629.5-174T480-144q-42 0-81-8.5T324-177L48-96Zm107-107 174-51q11 5 51 21.5T480-216q130 0 221-91t91-221q0-130-91-221t-221-91q-130 0-221 91t-91 221q0 60 16 99.5t22 51.5l-51 174Zm289-181h72v-108h108v-72H516v-108h-72v108H336v72h108v108Zm30-138Z'/%3E%3C/svg%3E");
}
/* 새 채팅 버튼 — aidesigner 코파일럿 패널(#aidChatClearBtn)과 같은 파란색 + hover 스프링 확대 (2026-10-26 사용자 지시).
   기본 .chat-*-btn-clear 색·hover 배경 규칙보다 뒤에 있어 덮어쓴다. 어두운 테마는 밝은 파랑 */
.chat-inline-btn-clear,
.chat-popup-btn-clear {
    color: #0066FF;
}
.chat-inline-btn-clear:hover,
.chat-popup-btn-clear:hover {
    background: #E6F0FF;
    color: #0066FF;
}
/* hover: 외곽선(::before) → 같은 자리의 채운 아이콘(::after) 크로스페이드. 버튼은 position:relative 로 겹칠 자리를 만든다 */
.chat-inline-btn-clear,
.chat-popup-btn-clear {
    position: relative;
}
.chat-inline-btn-clear::before,
.chat-popup-btn-clear::before {
    transition: opacity .18s ease;
}
.chat-inline-btn-clear::after,
.chat-popup-btn-clear::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: 16px;
    height: 16px;
    margin: -8px 0 0 -8px;
    background-color: currentColor;
    -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='48 -912 864 864'%3E%3Cpath d='m48-96 81-276q-16-36-24.5-75T96-528q0-80 30-149.5t82.5-122Q261-852 331-882t149.5-30q79.5 0 149 30t122 82.5Q804-747 834-677.5t30 149q0 79.5-30 149.5t-82.5 122.5Q699-204 629.5-174T480-144q-42 0-81-8.5T324-177L48-96Zm396-288h72v-108h108v-72H516v-108h-72v108H336v72h108v108Z'/%3E%3C/svg%3E") center / 16px 16px no-repeat;
    mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='48 -912 864 864'%3E%3Cpath d='m48-96 81-276q-16-36-24.5-75T96-528q0-80 30-149.5t82.5-122Q261-852 331-882t149.5-30q79.5 0 149 30t122 82.5Q804-747 834-677.5t30 149q0 79.5-30 149.5t-82.5 122.5Q699-204 629.5-174T480-144q-42 0-81-8.5T324-177L48-96Zm396-288h72v-108h108v-72H516v-108h-72v108H336v72h108v108Z'/%3E%3C/svg%3E") center / 16px 16px no-repeat;
    opacity: 0;
    pointer-events: none;
    transition: opacity .18s ease;
}
.chat-inline-btn-clear:hover::before,
.chat-popup-btn-clear:hover::before {
    opacity: 0;
}
.chat-inline-btn-clear:hover::after,
.chat-popup-btn-clear:hover::after {
    opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
    .chat-inline-btn-clear::before,
    .chat-popup-btn-clear::before,
    .chat-inline-btn-clear::after,
    .chat-popup-btn-clear::after { transition: none; }
}
/* 선(stroke) 도형이라 stroke 색을 반드시 지정해야 한다(기본값 none). 알파만 쓰이므로 색값 자체는 무관 */
/* ── 메시지 영역 ── */
.chat-messages {
    flex: 1 1 0%;
    overflow-y: auto;
    /* 가로 스크롤 금지 — overflow-y 만 주면 overflow-x 가 auto 로 계산돼 폭이 넘치는 자식(차트 캔버스·넓은 표) 하나로 영역 전체에 가로 스크롤이 생겼다.
       넓은 표는 표 자신의 래퍼(.chat-table-wrap)가, 차트는 ResizeObserver 재조정이 맡는다 (2026-10-26) */
    overflow-x: hidden;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    font-size: 13px;
    /* 스크롤바 — Copilot 패널(.copilot-messages)과 동일. 표준 속성과 ::-webkit- 규칙을 둘 다 둔다 */
    scrollbar-width: thin;
    scrollbar-color: rgba(48, 48, 49, .22) transparent;
}
.chat-messages::-webkit-scrollbar {
    width: 8px;
}
.chat-messages::-webkit-scrollbar-track {
    background: transparent;
}
/* 투명 테두리 + background-clip:content-box 조합으로, 잡는 폭은 8px 그대로 두면서 보이는 막대만 4px */
.chat-messages::-webkit-scrollbar-thumb {
    background: rgba(48, 48, 49, .22);
    background-clip: content-box;
    border: 2px solid transparent;
    border-radius: 999px;
}
.chat-messages::-webkit-scrollbar-thumb:hover {
    background: rgba(48, 48, 49, .38);
    background-clip: content-box;
}
/* ── 메시지 ── */
/* min-width:0 — 플렉스 항목의 기본 min-width:auto 는 자식의 min-content 까지 늘어나므로,
   띄어쓰기 없는 긴 문자열(URL·숫자열)이 오면 max-width 를 무시하고 넘친다. 0 으로 풀어야 max-width 가 실제로 걸린다 */
.chat-msg {
    display: flex;
    flex-direction: column;
    max-width: 88%;
    min-width: 0;
}
.chat-msg-user {
    align-self: flex-end;
    align-items: flex-end;
}
/* 답변은 면이 없어 폭 제한을 두지 않는다 — 표·차트 카드가 가로를 다 쓴다 */
.chat-msg-assistant {
    align-self: flex-start;
    align-items: flex-start;
    max-width: 100%;
}
.chat-msg-system {
    align-self: center;
    align-items: center;
    max-width: 92%;
}
/* ── 버블 — Copilot 패널(copilot.css)과 같은 규칙: 내 말풍선만 옅은 알파 면, 답변은 면 없음 ── */
/* 같은 이유로 버블도 min-width:0 + max-width:100%. overflow-wrap 은 anywhere — break-word 는
   min-content 계산에 반영되지 않아 위와 같은 상황에서 줄바꿈 기회를 만들지 못한다 */
.chat-bubble {
    box-sizing: border-box;
    max-width: 100%;
    min-width: 0;
    padding: 8px 16px;
    border-radius: 16px 16px 4px 16px;   /* 오른쪽 아래만 4px — 내 말풍선 꼬리 (2026-10-26 사용자 지시) */
    line-height: 1.6;
    overflow-wrap: anywhere;
    text-align: left;
}
/* 알파 색이라 어떤 배경 위에서든 일정하게 어두워진다(흰 배경에서는 #F3F3F7) */
.chat-bubble-user {
    background: rgba(15, 15, 95, .05);
    color: #303031;
}
.chat-bubble-assistant {
    background: transparent;
    color: #303031;
    padding: 2px 4px;
    border-radius: 0;
}
.chat-bubble-system {
    background: transparent;
    color: #919194;
    font-size: 0.83em;
    padding: 4px 10px;
    white-space: pre-wrap;
    text-align: center;
}
/* ── 리사이즈 핸들 ── */
.chat-resize-handle {
    position: absolute;
    bottom: 0;
    width: 12px;
    height: 12px;
}
/* 핸들 표식은 그리지 않는다 — 잡는 영역(12px)은 그대로 두어 리사이즈는 동작한다 */
.chat-resize-handle::after {
    content: '';
    display: none;
    position: absolute;
    bottom: 4px;
    width: 7px;
    height: 7px;
    border-bottom: 2px solid #C2C2C5;
}
/* 우측 하단 */
.chat-resize-handle-se {
    right: 0;
    cursor: nwse-resize;
}
.chat-resize-handle-se::after {
    right: 4px;
    border-right: 2px solid #C2C2C5;
}
/* 좌측 하단 — 테두리 방향을 좌우 대칭으로 뒤집음 */
.chat-resize-handle-sw {
    left: 0;
    cursor: nesw-resize;
}
.chat-resize-handle-sw::after {
    left: 4px;
    border-left: 2px solid #C2C2C5;
}
/* ── 타이핑 ── */
.chat-typing {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 5px 0 2px;
}
.chat-typing span {
    display: inline-block;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #919194;
    animation: chat-dot 1.4s infinite ease-in-out both;
}
.chat-typing span:nth-child(1) { animation-delay: 0s; }
.chat-typing span:nth-child(2) { animation-delay: 0.2s; }
.chat-typing span:nth-child(3) { animation-delay: 0.4s; }
@keyframes chat-dot {
    0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
    40% { transform: scale(1); opacity: 1; }
}
/* 진행 라벨 (서버 PROGRESS 마커 도착 시 3점 자리에 표시) */
.chat-progress-label {
    font-style: normal;
    font-size: 12px;
    color: #737377;
    margin-left: 4px;
    line-height: 1.2;
}
/* ═══════════════════════════════════════════════════
   Light Theme
   ═══════════════════════════════════════════════════ */
.chat-theme-light.chat-bar {
    background: transparent;
}
.chat-theme-light.chat-bar .chat-bar-input {
    background: #FFFFFF;
    color: #303031;
}
/* ═══════════════════════════════════════════════════
   Dark Theme — neutral 15 / 20 / 30 단계
   ═══════════════════════════════════════════════════ */
/* 입력창(#303031) 안에 들어가므로 한 단계 밝은 neutral-30 으로 — 같은 톤이면 버튼이 사라진다 */
/* ═══════════════════════════════════════════════════
   Markdown in assistant bubbles
   ═══════════════════════════════════════════════════ */
.chat-bubble-assistant p { margin: 0.4em 0; }
.chat-bubble-assistant p:first-child { margin-top: 0; }
.chat-bubble-assistant p:last-child { margin-bottom: 0; }
.chat-bubble-assistant a { color: #0066FF; text-decoration: none; }
.chat-bubble-assistant a:hover { text-decoration: underline; }
.chat-bubble-assistant code {
    background: rgba(15, 15, 95, .05);   /* 내 말풍선과 같은 알파 면 — 어떤 배경 위에서든 일정 (2026-10-27) */
    border-radius: 4px;
    padding: 0.15em 0.35em;
    font-size: 0.85em;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
}
/* LLM 응답에 인라인 SVG 차트(bar/sparkline) 가 들어올 때 줄 정렬·크기 보호 */
.chat-bubble-assistant svg {
    vertical-align: middle;
    max-width: 100%;
}
.chat-bubble-assistant table svg { max-width: 120px; }
/* 코드 블록 — Copilot 패널·Monaco 에디터 배경과 같은 다크 톤 */
.chat-bubble-assistant pre {
    background: #242425;
    color: #F3F3F7;
    border-radius: 6px;
    padding: 12px;
    overflow-x: auto;
    line-height: 1.3;
    margin: 0.6em 0;
}
.chat-bubble-assistant pre code { background: transparent; padding: 0; font-size: 0.83em; }
.chat-bubble-assistant table { border-collapse: collapse; width: 100%; margin: 0.6em 0; font-size: 0.9em; }
.chat-bubble-assistant th, .chat-bubble-assistant td { border: 1px solid #DADADE; padding: 5px 10px; text-align: left; background: #FFFFFF; }
/* 서버 결과표의 정렬 표식(---: / :---:) → marked 가 align 속성으로 — 위 text-align:left 가 덮지 않게 (2026-10-27 결과표 포맷·정렬 설계 §4-6) */
.chat-bubble-assistant td[align=right] { text-align: right; font-variant-numeric: tabular-nums; }
.chat-bubble-assistant td[align=center] { text-align: center; }
/* 헤더는 항상 가운데 — 정렬 표식은 본문 셀에만 (2026-10-28 지시) */
.chat-bubble-assistant th, .chat-bubble-assistant th[align=right], .chat-bubble-assistant th[align=center] { font-weight: 600; background: #F9F9FB; text-align: center; }
/* float:none / list-style 명시 — 제품 common.css 가 ul·li 에 float:left, list-style:none 을 전역으로 걸어
   popup 이 document.body 직속이던 때 목록이 접히고 다음 문단과 겹쳤다. 2026-11-04 부터 popup 도 Shadow DOM 이라
   닿지 않지만, 명시 규칙은 그대로 둔다 */
.chat-bubble-assistant ul, .chat-bubble-assistant ol { padding-left: 1.6em; margin: 0.4em 0; float: none; }
.chat-bubble-assistant ul { list-style-type: disc; }
.chat-bubble-assistant ol { list-style-type: decimal; }
.chat-bubble-assistant li { margin: 0.2em 0; float: none; display: list-item; list-style-type: inherit; }
.chat-bubble-assistant blockquote { border-left: 3px solid #DADADE; color: #737377; padding: 0 0.8em; margin: 0.5em 0; }
.chat-bubble-assistant h1, .chat-bubble-assistant h2, .chat-bubble-assistant h3 { margin: 0.6em 0 0.3em; font-weight: 600; }
.chat-bubble-assistant h1 { font-size: 1.3em; }
.chat-bubble-assistant h2 { font-size: 1.15em; }
.chat-bubble-assistant h3 { font-size: 1.05em; }
.chat-bubble-assistant hr { border: none; border-top: 1px solid #DADADE; margin: 0.8em 0; }
.chat-bubble-assistant strong { font-weight: 700; }
.chat-bubble-assistant em { font-style: italic; }
.chat-bubble-assistant img { max-width: 100%; height: auto; border-radius: 4px; }
/* ── AI 답변 면책 메시지 footer (inline 모드 Shadow DOM) — warning 계열 ── */
.chat-disclaimer-footer { font-size: .75em; color: #8a6d1a; background: #fff8e6; border-top: 1px solid #f2e3b3; padding: 6px 12px; line-height: 1.4; flex-shrink: 0; }

/* ── popup 전용 (.chat-popup 컨텍스트 — 호스트 div 의 ShadowRoot 안) — 구 POPUP_CSS 에서 inline 과 같은 규칙을 뺀 나머지 ── */
.chat-popup{position:fixed;text-align:left;box-sizing:border-box;overflow:hidden;flex-direction:column;border-radius:10px;border:1px solid #DADADE;box-shadow:0 10px 34px rgba(20,40,90,.28);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:linear-gradient(165deg,#FFFFFF 0%,#F1F6FE 68%,#E6F0FF 82%,#d1eeff 100%);color:#48484A;animation:chat-pop-in .18s ease-out}
.chat-popup-header{display:flex;align-items:center;justify-content:space-between;height:36px;box-sizing:border-box;padding:0 6px 1px 12px;flex-shrink:0;cursor:move;user-select:none;color:#737377;border-bottom:1px solid #DADADE}
.chat-popup-title{font-weight:700;font-size:1em;pointer-events:none}
.chat-popup-btns{display:flex;align-items:center;gap:0}
.chat-popup-btn{background:none;border:none;cursor:pointer;width:26px;height:26px;padding:0;border-radius:3px;color:inherit;display:flex;align-items:center;justify-content:center;transition:background .15s}
.chat-popup-btn svg{display:none}
.chat-popup-btn:hover{background:#F3F3F7}
.chat-popup-btn::before{content:'';width:12px;height:12px;flex-shrink:0;background-color:currentColor;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;-webkit-mask-size:12px 12px;mask-size:12px 12px}
.chat-popup-btn-clear::before{width:16px;height:16px;-webkit-mask-size:16px 16px;mask-size:16px 16px;-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='48 -912 864 864'%3E%3Cpath d='m48-96 81-276q-16-36-24.5-75T96-528q0-80 30-149.5t82.5-122Q261-852 330.96-882t149.5-30q79.54 0 149.04 30 69.5 30 122 82.5T834-677.28q30 69.73 30 149Q864-449 834-379t-82.5 122.5Q699-204 629.5-174T480-144q-42 0-81-8.5T324-177L48-96Zm107-107 174-51q11 5 51 21.5T480-216q130 0 221-91t91-221q0-130-91-221t-221-91q-130 0-221 91t-91 221q0 60 16 99.5t22 51.5l-51 174Zm289-181h72v-108h108v-72H516v-108h-72v108H336v72h108v108Zm30-138Z'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='48 -912 864 864'%3E%3Cpath d='m48-96 81-276q-16-36-24.5-75T96-528q0-80 30-149.5t82.5-122Q261-852 330.96-882t149.5-30q79.54 0 149.04 30 69.5 30 122 82.5T834-677.28q30 69.73 30 149Q864-449 834-379t-82.5 122.5Q699-204 629.5-174T480-144q-42 0-81-8.5T324-177L48-96Zm107-107 174-51q11 5 51 21.5T480-216q130 0 221-91t91-221q0-130-91-221t-221-91q-130 0-221 91t-91 221q0 60 16 99.5t22 51.5l-51 174Zm289-181h72v-108h108v-72H516v-108h-72v108H336v72h108v108Zm30-138Z'/%3E%3C/svg%3E")}
.chat-popup-btn-clear{color:#0066FF}
.chat-popup-btn-clear:hover{background:#E6F0FF;color:#0066FF}
.chat-popup-btn-clear{position:relative}
.chat-popup-btn-clear::before{transition:opacity .18s ease}
.chat-popup-btn-clear::after{content:'';position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;background-color:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='48 -912 864 864'%3E%3Cpath d='m48-96 81-276q-16-36-24.5-75T96-528q0-80 30-149.5t82.5-122Q261-852 331-882t149.5-30q79.5 0 149 30t122 82.5Q804-747 834-677.5t30 149q0 79.5-30 149.5t-82.5 122.5Q699-204 629.5-174T480-144q-42 0-81-8.5T324-177L48-96Zm396-288h72v-108h108v-72H516v-108h-72v108H336v72h108v108Z'/%3E%3C/svg%3E") center/16px 16px no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='48 -912 864 864'%3E%3Cpath d='m48-96 81-276q-16-36-24.5-75T96-528q0-80 30-149.5t82.5-122Q261-852 331-882t149.5-30q79.5 0 149 30t122 82.5Q804-747 834-677.5t30 149q0 79.5-30 149.5t-82.5 122.5Q699-204 629.5-174T480-144q-42 0-81-8.5T324-177L48-96Zm396-288h72v-108h108v-72H516v-108h-72v108H336v72h108v108Z'/%3E%3C/svg%3E") center/16px 16px no-repeat;opacity:0;pointer-events:none;transition:opacity .18s ease}
.chat-popup-btn-clear:hover::before{opacity:0}
.chat-popup-btn-clear:hover::after{opacity:1}
@media (prefers-reduced-motion:reduce){.chat-popup-btn-clear::before,.chat-popup-btn-clear::after{transition:none}}
.chat-popup-btn-close::before{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%23000' stroke-width='1.2' stroke-linecap='round'%3E%3Cpath d='M1,1 11,11 M11,1 1,11'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%23000' stroke-width='1.2' stroke-linecap='round'%3E%3Cpath d='M1,1 11,11 M11,1 1,11'/%3E%3C/svg%3E")}
.chat-popup .chat-messages{overflow-y:auto;overflow-x:hidden;padding:10px;display:flex;flex-direction:column;gap:16px;font-size:13px;scrollbar-width:thin;scrollbar-color:rgba(48,48,49,.22) transparent}
.chat-popup .chat-messages::-webkit-scrollbar-thumb{background:rgba(48,48,49,.22);background-clip:content-box;border:2px solid transparent;border-radius:999px}
.chat-popup .chat-messages::-webkit-scrollbar-thumb:hover{background:rgba(48,48,49,.38);background-clip:content-box}
.chat-popup .chat-msg-system{align-self:flex-start;align-items:flex-start;max-width:92%}
.chat-popup .chat-bubble{box-sizing:border-box;max-width:100%;min-width:0;padding:8px 16px;border-radius:14px 14px 4px 14px;line-height:1.6;overflow-wrap:anywhere;text-align:left}
.chat-popup .chat-bubble-user{background:rgba(15,15,95,.05);color:#303031}
.chat-popup .chat-bubble-system{background:transparent;color:#919194;font-size:.83em;padding:4px 10px;white-space:pre-wrap;text-align:left}
.chat-popup-bar{display:flex;align-items:center;gap:8px;padding:8px 20px 12px 12px;flex-shrink:0}
.chat-popup-input{flex:1;resize:none;border:1px solid transparent;border-radius:12px;padding:8px 44px 8px 12px;font-size:.92em;font-family:inherit;line-height:1.4;outline:none;box-sizing:border-box;overflow-y:auto;background:#FFFFFF;color:#303031;box-shadow:0 2px 6px rgba(35,62,102,.06),0 10px 28px rgba(35,62,102,.10);transition:border-color .15s;scrollbar-width:none;-ms-overflow-style:none}
.chat-popup-input::-webkit-scrollbar{display:none}
.chat-popup-input:focus{border-color:#99C2FF}
.chat-popup-send{box-shadow:0 2px 6px rgba(30,60,120,.35),0 0 0 0 transparent}
.chat-popup-send:hover{transform:scale(1.06);box-shadow:0 6px 20px rgba(30,60,120,.18),0 0 0 4px rgba(0,82,204,.15)}
.chat-popup-send svg{display:none}
.chat-popup-send::before{content:'';width:18px;height:18px;flex-shrink:0;background-color:currentColor;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;-webkit-mask-size:18px 18px;mask-size:18px 18px;-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M440-160v-487L216-423l-56-57 320-320 320 320-56 57-224-224v487h-80Z'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M440-160v-487L216-423l-56-57 320-320 320 320-56 57-224-224v487h-80Z'/%3E%3C/svg%3E")}
.chat-popup-send.chat-bar-stop::before{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M264-264v-432h432v432H264Z'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960'%3E%3Cpath d='M264-264v-432h432v432H264Z'/%3E%3C/svg%3E")}
.chat-popup.chat-popup-docked{border-radius:0;border-top:0;border-right:0;border-bottom:0;box-shadow:-6px 0 24px rgba(20,40,90,.18);animation:none}
.chat-popup-docked .chat-resize-handle{display:none}
.chat-dock-handle{display:none;position:absolute;left:0;top:0;width:6px;height:100%;cursor:ew-resize;z-index:2;background:transparent;transition:background .15s}
.chat-popup-docked .chat-dock-handle{display:block}
.chat-dock-handle:hover,.chat-dock-handle.active{background:rgba(0,102,255,.28)}
.chat-popup-btn-dock::before,.chat-popup-btn-undock::before{width:14px;height:14px;-webkit-mask-size:14px 14px;mask-size:14px 14px}
.chat-popup-btn-dock::before{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='4' width='18' height='16' rx='2'/%3E%3Cpath d='M15 4v16'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='4' width='18' height='16' rx='2'/%3E%3Cpath d='M15 4v16'/%3E%3C/svg%3E")}
.chat-popup-btn-undock::before{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='9' y='9' width='11' height='11' rx='2'/%3E%3Cpath d='M15 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='9' y='9' width='11' height='11' rx='2'/%3E%3Cpath d='M15 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4'/%3E%3C/svg%3E")}
.chat-popup .chat-typing span{display:inline-block;width:6px;height:6px;border-radius:50%;background:#919194;animation:cdot 1.4s infinite ease-in-out both}
.chat-popup .chat-typing span:nth-child(2){animation-delay:.2s}
.chat-popup .chat-typing span:nth-child(3){animation-delay:.4s}
@keyframes cdot{0%,80%,100%{transform:scale(.6);opacity:.4}40%{transform:scale(1);opacity:1}}
.chat-popup .chat-bubble-assistant p{margin:.4em 0}
.chat-popup .chat-bubble-assistant code{background:rgba(15, 15, 95, .05);border-radius:4px;padding:.15em .35em;font-size:.85em;font-family:Consolas,"Liberation Mono",Menlo,monospace}
.chat-popup .chat-bubble-assistant p, .chat-popup .chat-bubble-assistant table, .chat-popup .chat-bubble-assistant ul, .chat-popup .chat-bubble-assistant ol, .chat-popup .chat-bubble-assistant blockquote, .chat-popup .chat-bubble-assistant h1, .chat-popup .chat-bubble-assistant h2, .chat-popup .chat-bubble-assistant h3, .chat-popup .chat-bubble-assistant hr, .chat-popup .chat-bubble-assistant pre{display:block;width:100%}
/* ul·ol·blockquote·pre 는 위에서 width:100% 를 받는데 좌우 padding 이 있다 — border-box 가 아니면 padding 만큼 카드 밖으로 넘친다 (2026-12-02) */
.chat-popup .chat-bubble-assistant pre{background:#242425;color:#F3F3F7;border-radius:6px;padding:12px;box-sizing:border-box;overflow-x:auto;line-height:1.3;margin:.6em 0;white-space:pre}
.chat-popup .chat-bubble-assistant pre code{background:transparent;padding:0;font-size:.83em}
.chat-popup .chat-bubble-assistant table{border-collapse:collapse;width:100%;margin:.6em 0;font-size:.9em}
.chat-popup .chat-bubble-assistant th, .chat-popup .chat-bubble-assistant th[align=right], .chat-popup .chat-bubble-assistant th[align=center]{text-align:center}
.chat-popup .chat-bubble-assistant th{font-weight:600;background:#F9F9FB}
.chat-popup .chat-bubble-assistant ul, .chat-popup .chat-bubble-assistant ol{padding-left:1.6em;box-sizing:border-box;margin:.4em 0;float:none}
.chat-popup .chat-bubble-assistant li{margin:.2em 0;float:none;display:list-item;list-style-type:inherit}
.chat-popup .chat-bubble-assistant blockquote{border-left:3px solid #DADADE;color:#737377;padding:0 .8em;box-sizing:border-box;margin:.5em 0}
.chat-popup .chat-bubble-assistant h1, .chat-popup .chat-bubble-assistant h2, .chat-popup .chat-bubble-assistant h3{margin:.6em 0 .3em;font-weight:600}
.chat-popup .chat-bubble-assistant .bar{color:#0066FF;letter-spacing:-1px}

/* ═══ 새 크롬 (2026-11-03 시안 01·02) — 위 병합 규칙을 토큰으로 덮는다. 패널·헤더·입력창 ═══ */
.chat-popup.dc-root{background:var(--dc-panel-bg);color:var(--dc-ink);border:1px solid var(--dc-panel-border);border-radius:12px;box-shadow:0 2px 6px rgba(0,0,0,.08),0 14px 32px rgba(0,0,0,.16),0 36px 72px rgba(0,0,0,.14);font-family:var(--dc-font)}
.chat-popup.dc-root.chat-popup-docked{border-radius:0;border-top:0;border-right:0;border-bottom:0}
.chat-inline.dc-root{background:var(--dc-panel-bg);color:var(--dc-ink);border:1px solid var(--dc-panel-border);border-radius:12px;font-family:var(--dc-font)}
.chat-bar.dc-root{font-family:var(--dc-font);padding:0;background:transparent}
.chat-popup-header,.chat-inline-header{height:40px;padding:2px 6px 0 14px;gap:2px;background:var(--dc-hd-bg);border-bottom:1px solid var(--dc-hd-border);color:var(--dc-hd-fg)}
.chat-popup-title,.chat-inline-title{flex:1;min-width:0;font-size:13px;font-weight:700;color:var(--dc-hd-fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chat-popup-title::before,.chat-inline-title::before{content:"✦";content:"✦" / "";color:var(--dc-accent);margin-right:6px}   /* 2026-11-11 시안 01 — 장식 마크(읽기 프로그램에는 빈 글) */
.chat-popup-btns{gap:2px}
.chat-popup-btn.dc-hb,.chat-inline-btn.dc-hb{width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:var(--dc-hb);display:grid;place-items:center;padding:0;position:static;transition:background .12s}
.chat-popup-btn.dc-hb svg,.chat-inline-btn.dc-hb svg{display:block;stroke-width:1.6}
.chat-popup-btn.dc-hb::before,.chat-popup-btn.dc-hb::after,.chat-inline-btn.dc-hb::before,.chat-inline-btn.dc-hb::after{display:none;content:none}
.chat-popup-btn.dc-hb:hover,.chat-inline-btn.dc-hb:hover{background:var(--dc-hb-hover);color:var(--dc-hd-fg)}
.chat-popup-btn.dc-hb:focus-visible,.chat-inline-btn.dc-hb:focus-visible{outline:2px solid var(--dc-accent);outline-offset:-2px}
/* 입력창 — 세 모드 공통 .dc-barw/.dc-bar (popup 패널 하단 · inline 하단 · 보고서 위 바) */
.chat-popup .dc-barw,.chat-inline .dc-barw{margin:0 16px 14px}
.chat-bar .dc-barw{margin:0;flex:1;min-width:0;align-self:center}
.chat-bar .dc-bar{height:100%;max-height:44px;min-height:36px}
.dc-bar .dc-tx{height:auto;min-height:20px}
.dc-rb.dc-tg{color:var(--dc-muted)}
.dc-rb.dc-tg:hover,.dc-rb.dc-tg.chat-bar-toggle-active{background:var(--dc-accent-soft);color:var(--dc-accent-ink)}
.dc-rb.dc-wait{cursor:pointer}
.dc-rb.dc-wait .dc-dots{display:inline-flex;gap:3px;align-items:center}
.dc-rb.dc-wait .dc-dots i{width:5px;height:5px;border-radius:50%;background:var(--dc-ph);display:inline-block;animation:chat-dot 1.4s infinite ease-in-out both}
.dc-rb.dc-wait .dc-dots i:nth-child(2){animation-delay:.2s}
.dc-rb.dc-wait .dc-dots i:nth-child(3){animation-delay:.4s}
/* 대화 (2026-11-03 시안 03) — 보낸 말·진행 점·라벨은 토큰. 답변 버블은 종전대로 면 없음 */
.dc-root .chat-bubble-user{background:var(--dc-bubble);color:var(--dc-bubble-ink);font-size:12px}
.dc-root .chat-typing span{background:var(--dc-ph)}
.dc-root .chat-progress-label{color:var(--dc-muted);font-weight:600}
/* 결과물 (시안 04) — 표 카드. 병합 규칙(.chat-bubble-assistant th/td 테두리·배경)을 덮는다 */
.dc-root .dc-table-wrap table,.dc-root .chat-bubble-assistant .dc-table-wrap table{display:table;margin:0;width:100%;border-collapse:collapse;font-size:12px}   /* display:table — 남는 폭은 컬럼이 나눠 갖고, 넘치면 .dc-sc 가 가로 스크롤 (2026-11-11) */
.dc-root .dc-table-wrap th,.dc-root .dc-table-wrap td,.dc-root .chat-bubble-assistant .dc-table-wrap th,.dc-root .chat-bubble-assistant .dc-table-wrap td{border:0;border-bottom:1px solid var(--dc-line);background:transparent;padding:6px 10px;white-space:nowrap;color:var(--dc-ink);text-align:left}
.dc-root .dc-table-wrap th,.dc-root .chat-bubble-assistant .dc-table-wrap th{background:var(--dc-card-h);color:var(--dc-sec);font-weight:600;font-size:11.5px;text-align:center}
.dc-root .dc-table-wrap td[align=right],.dc-root .chat-bubble-assistant .dc-table-wrap td[align=right]{text-align:right;font-variant-numeric:tabular-nums}
.dc-root .dc-table-wrap td[align=center],.dc-root .chat-bubble-assistant .dc-table-wrap td[align=center]{text-align:center}
.dc-root .dc-table-wrap tbody tr:last-child td{border-bottom:0}
/* 차트 카드 — .dc-card 위에 카드 고유 여백. 아래 줄은 [데이터 보기] 고스트 토글 하나 */
.dc-root .chat-chart-card.dc-card{margin-top:8px;padding:10px 12px 8px;border-radius:12px}
.dc-root .chat-chart-card .dc-gh{margin:10px 0 2px;cursor:pointer}
.dc-root .chat-chart-card .dc-hint{margin-top:6px;font-size:11px}
.dc-root .chat-chart-card .dc-table-wrap{margin-top:6px;max-height:240px;overflow:auto;border-radius:8px;box-shadow:none}
.dc-root .chat-chart-card .dc-table-wrap th{position:sticky;top:0}
.dc-root .chat-msg-assistant .dc-fail{margin-top:8px;width:100%;box-sizing:border-box}
/* 멈춘 뒤 — 받은 본문은 옅게, 아래 "중단됨 · [다시 보내기]" */
.dc-root .chat-bubble-assistant.dc-fade,.dc-root .chat-bubble-assistant.dc-fade *{color:var(--dc-ph)}
/* 카드류 (2026-11-03 시안 05~08) — 답변 래퍼 안에서 가득 채운다. .chat-* 클래스는 JS 훅으로 남기고 .dc-* 를 덧붙였다 */
.dc-root .chat-msg-assistant .dc-card,.dc-root .chat-msg-assistant .dc-chs,.dc-root .chat-msg-system .dc-cfm{align-self:stretch;width:100%;box-sizing:border-box;margin-top:8px}
.dc-root .chat-msg-assistant .dc-chs+.dc-hint{margin-top:4px}
.dc-root .dc-card .dc-cfm{margin:10px 12px 12px}
.dc-d .dc-bs{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center}
.dc-ai{font-size:10.5px;color:var(--dc-guide);background:var(--dc-guide-soft);border-radius:4px;padding:0 4px;margin-left:3px;white-space:nowrap}
.dc-need{color:var(--dc-warn)}
.dc-wb{padding:8px 12px;border-bottom:1px solid var(--dc-line);font-size:11.5px;color:var(--dc-body);display:flex;flex-direction:column;gap:6px}
.dc-wb .dc-table-wrap,.dc-cfm .dc-table-wrap{margin:0;box-shadow:none;border-radius:8px}
.dc-wb .dc-table-wrap table,.dc-cfm .dc-table-wrap table{font-size:11.5px}
.dc-wb .dc-table-wrap th,.dc-wb .dc-table-wrap td,.dc-cfm .dc-table-wrap th,.dc-cfm .dc-table-wrap td{padding:4px 8px}
.dc-cfm td.dc-fade{color:var(--dc-ph)}
.dc-cfm td.dc-neg{color:var(--dc-neg)}
.dc-cfm td.dc-b{font-weight:600}
.dc-more-link{color:var(--dc-accent-ink);cursor:pointer;text-decoration:underline;font-size:11.5px;display:inline-block}
/* 시스템 안내(08a) — 회색 작은 글, 컨트롤 이름 모노 · 오류(08c)는 빨강 띠, 서버 안내는 파랑 띠 */
.dc-root .chat-bubble-system.dc-err,.dc-root .chat-bubble-system.dc-note{white-space:pre-wrap;text-align:left;font-size:12.5px;padding:9px 12px;align-self:stretch}
.dc-root .chat-bubble-system.dc-err{color:var(--dc-neg-ink)}
.dc-root .chat-bubble-system.dc-note{color:var(--dc-info-ink)}
.dc-root .chat-msg-system.dc-wide{max-width:100%;align-self:stretch;align-items:stretch}
.dc-root .chat-bubble-assistant .dc-err{margin:4px 0}
/* 옛 .chat-theme-dark / .dark 규칙이 맡던 색 — 전부 토큰으로 (2026-11-03 5단계). 다크값은 현행 hex 그대로라 다크 화면은 변하지 않는다 */
.dc-root .chat-messages{scrollbar-color:var(--dc-scroll) transparent}
.dc-root .chat-messages::-webkit-scrollbar-thumb{background:var(--dc-scroll);background-clip:content-box}
.dc-root .chat-messages::-webkit-scrollbar-thumb:hover{background:var(--dc-scroll-hover);background-clip:content-box}
.dc-root .chat-resize-handle::after{border-color:var(--dc-handle)}
/* 답변 한 덩이 = 같은 줄에서 시작하는 영역들(글 카드 · 표 카드 · 차트 카드 · 액션 카드). 래퍼가 좌우 6px(본문 여백 10 + 6 = 시안의 16)를 갖고
   버블 자신은 여백·면이 없다 — 종전엔 버블만 16px 들여쓰여 차트·카드가 글·표보다 왼쪽에서 시작했다 (2026-11-11) */
.dc-root .chat-msg-assistant{align-self:stretch;align-items:stretch;padding:0 6px;box-sizing:border-box}
.dc-root .chat-bubble-assistant{color:var(--dc-ink);padding:0;border-radius:0;font-size:12px}
/* 글 답변 카드 — 표·차트와 같은 흰 영역. 연속된 글 블록을 _renderMarkdownInto 가 묶는다. 진행 점 3개는 카드 밖 */
.dc-ans{background:var(--dc-card);border:1px solid var(--dc-card-border);border-radius:12px;box-shadow:var(--dc-card-shadow);padding:10px 12px;margin:8px 0;box-sizing:border-box}
.dc-ans:first-child{margin-top:0}
.dc-ans:last-child{margin-bottom:0}
.dc-root .chat-bubble-system{color:var(--dc-ph)}
.dc-root .chat-bubble-assistant a,.dc-root .chat-bubble-assistant .bar{color:var(--dc-accent)}
.dc-root .chat-bubble-assistant code{background:var(--dc-code-bg)}
.dc-root .chat-bubble-assistant pre{background:var(--dc-pre-bg);color:var(--dc-pre-fg)}
.dc-root .chat-bubble-assistant pre code{background:transparent}
.dc-root .chat-bubble-assistant blockquote{border-left-color:var(--dc-quote);color:var(--dc-muted)}
.dc-root .chat-bubble-assistant hr{border-top-color:var(--dc-line)}
.chat-popup.dc-root.chat-popup-docked{box-shadow:-6px 0 24px rgba(20,40,90,.18)}
.chat-popup.dc-root.dc-dark.chat-popup-docked{box-shadow:-6px 0 24px rgba(0,0,0,.45)}
/* 면책 푸터 — 토큰 */
.chat-disclaimer-footer{color:var(--dc-disc-fg);background:var(--dc-disc-bg);border-top:1px solid var(--dc-disc-border);font-size:11px;padding:7px 14px}

`;

    /** 다국어 사전 */
    const I18N: any = {
        ko: {
            placeholder: '데이터에 대해 질문하세요...',
            send: '전송',
            stop: '응답 중단',
            toggleOpen: '대화 창 열기/닫기',
            toggleClose: '대화 창 닫기',
            title: 'Data Copilot',
            clearChat: '새 대화',
            close: '닫기',
            dock: '오른쪽에 고정',
            undock: '고정 해제',
            menuMore: '더 보기',
            menuReport: '분석 보고서 만들기',
            menuReportSub: '현재 데이터로 HTML 보고서',
            menuExport: '현재 데이터 내보내기',
            menuExportSub: '분석 대상 그리드를 Excel 로',
            preparingShort: '데이터 준비 중',
            welcomeTitle: '질문하면 데이터를 바로 분석해 드립니다',
            jumpBottom: '맨 아래로',
            secSuggest: '추천 질문',
            secControls: '연결된 컨트롤',
            ctlActive: '분석 대상',
            stopped: '중단됨',
            resend: '다시 보내기',
            actionCardTitle: '화면 변경',
            writeBackCardTitle: '데이터 변경',
            actionApply: '적용',
            actionApplyAll: '모두 적용',
            actionApplied: '적용됨',
            actionNoUndo: '되돌릴 수 없음',
            actionUndo: '되돌리기',
            actionHint: '적용 전에는 화면이 바뀌지 않습니다',
            countFmt: '{n}건',
            countAppliedFmt: '{n}건 적용됨',
            choiceHint: '선택하면 입력창에 담깁니다.',
            reportCardTitle: '분석 보고서',
            badgeDone: '완료',
            badgeRun: '실행됨',
            selected: '가 선택되었습니다.',
            dataRefreshed: ' 데이터가 변경되었습니다. 이후 답변은 변경된 데이터를 기준으로 합니다.',
            preparing: '추천 질문을 준비하고 있습니다...',
            preparingData: '데이터를 준비하고 있습니다...',
            exportCancelled: '데이터 준비가 취소되었습니다. 다시 질문하면 준비를 다시 시작합니다.',
            suggestions: '이런 질문을 해보세요:\n',
            placeholderGrid: "' 데이터에 대해 질문하세요...",
            pivot: '피벗',
            grid: '그리드',
            openMetaSetting: '항목 설정 열기',
            actionFilter: '필터 적용',
            actionSort: '정렬',
            actionClearFilter: '필터 해제',
            actionExport: '내보내기',
            actionRefresh: '다시 조회',
            actionFilterApplied: '필터가 적용되었습니다.',
            actionFieldNotFound: '필드를 찾을 수 없습니다: ',
            actionFilterOpUnsupported: '문자 컬럼에는 쓸 수 없는 연산자입니다: ',
            actionFilterOpUnknown: '지원하지 않는 연산자입니다: ',
            actionMeasureFilterLimit: '수치 컬럼 조건은 2개까지만 적용됩니다. 나머지는 건너뜁니다: ',
            actionSortApplied: '정렬이 적용되었습니다.',
            actionClearFilterApplied: '필터가 해제되었습니다.',
            actionExportStarted: '내보내기가 시작되었습니다.',
            actionRefreshStarted: '재조회를 시작합니다.',
            actionAddCalcField: '계산 필드 추가',
            actionCalcFieldAdded: '계산 필드가 추가되었습니다.',
            actionFormulaUpdated: '수식이 변경되었습니다.',
            actionCalcFieldRemoved: '계산 필드가 제거되었습니다.',
            actionUndoCalcField: '필드 제거',
            actionTopFilter: 'Top N 필터',
            actionTopFilterApplied: 'Top N 필터가 적용되었습니다.',
            actionPreFilter: '수식 필터',
            actionPreFilterApplied: '수식 필터가 적용되었습니다.',
            actionPreFilterCleared: '수식 필터가 해제되었습니다.',
            actionUndoTopFilter: 'Top N 해제',
            actionTopFilterCleared: 'Top N 필터가 해제되었습니다.',
            actionUndoPreFilter: '수식 필터 해제',
            actionSetVariation: '2차 연산',
            actionVariationApplied: '2차 연산이 적용되었습니다.',
            actionVariationCleared: '2차 연산이 해제되었습니다.',
            actionUndoVariation: '2차 연산 해제',
            actionAddCustomDim: '사용자 정의 항목 추가',
            actionCustomDimAdded: '사용자 정의 항목이 추가되었습니다.',
            actionRemoveCustomDim: '사용자 정의 항목 제거',
            actionCustomDimRemoved: '사용자 정의 항목이 제거되었습니다.',
            actionClearCustomDims: '사용자 정의 항목 전체 해제',
            actionCustomDimsCleared: '모든 사용자 정의 항목이 제거되었습니다.',
            actionUndoCustomDim: '항목 제거',
            actionCustomDimOlapOnly: '사용자 정의 항목은 OlapGrid 전용 기능입니다.',
            actionAddDimGroup: '디멘젼 그룹 추가',
            actionDimGroupAdded: '디멘젼 그룹이 추가되었습니다.',
            actionRemoveDimGroup: '디멘젼 그룹 제거',
            actionDimGroupRemoved: '디멘젼 그룹이 제거되었습니다.',
            actionClearDimGroups: '모든 디멘젼 그룹 해제',
            actionDimGroupsCleared: '모든 디멘젼 그룹이 제거되었습니다.',
            actionUndoDimGroup: '그룹 제거',
            actionDimGroupOlapOnly: '디멘젼 그룹은 OlapGrid 전용 기능입니다.',
            errorUnauthorized: '로그인 세션이 만료되었거나 접근 권한이 없습니다. 페이지를 새로고침하거나 다시 로그인한 뒤 시도해 주세요.',
            errorServer: '서버에서 응답을 받을 수 없습니다. 잠시 후 다시 시도해 주세요.',
            errorDataExpired: '분석 데이터가 만료되어 다시 조회가 필요합니다. 아래 \'다시 조회\' 버튼을 누른 뒤 같은 질문을 다시 보내 주세요.',
            reportBtn: '분석 보고서 생성',
            reportPromptDefault: '현재 데이터를 종합 분석해서 보고서를 만들어줘. 핵심 지표와 추이/구성 차트를 포함해줘.',
            reportNoData: '보고서를 만들 데이터가 없습니다. 그리드/피벗을 먼저 조회한 뒤 다시 시도해 주세요.',
            reportDownload: '보고서 다운로드',
            excelDownload: 'Excel 다운로드',
            excelPreparing: 'Excel 파일 생성 중…',
            excelWriting: '{n}행 작성 중…',
            excelDone: '{n}행 다운로드',
            excelExpired: '데이터가 바뀌어 그 시점 데이터를 다시 읽을 수 없습니다.',
            excelDenied: '다운로드 정보가 유효하지 않습니다. 다시 질문해 주세요.',
            excelFailed: 'Excel 파일을 만들지 못했습니다.',
            excelRetryAsk: '다시 질문',
            excelCancel: '취소',
            detailViewOpen: '상세 보기',
            detailViewPreparing: '상세 보기 준비 중…',
            detailViewFailed: '상세 보기를 열지 못했습니다.',
            detailViewResize: '끌어서 폭 조절',
            detailViewPopout: '새 창으로 열기',
            menuBasket: '바스켓',
            menuBasketSub: '다시 보기 · 대시보드',
            basketTitle: '바스켓',
            basketAdd: '담기',
            basketAdded: '담김',
            basketAdding: '담는 중…',
            basketAddedMsg: '바스켓에 담았습니다.',
            basketFullTitle: '바스켓이 가득 찼습니다',
            basketFullAsk: '가장 오래된 항목을 지우고 담으시겠습니까?',
            basketReplace: '지우고 담기',
            basketSelected: '{0}건 선택됨',
            basketSelectAll: '전체 선택',
            basketExportHtml: 'HTML 내보내기',
            basketExportWip: '구현 중입니다',
            basketDelete: '삭제',
            basketDeleteAsk: '{0}건을 삭제하시겠습니까?',
            basketYes: '예',
            basketNo: '아니오',
            basketCaptureFail: '화면을 담지 못했습니다: {0}',
            basketFailed: '바스켓을 처리하지 못했습니다.',
            basketEmpty: '담아 둔 상세 보기가 없습니다',
            basketEmptyHint: '표의 [상세 보기] 에서 [담기] 를 누르면 여기에 모입니다.',
            basketExpand: '전부 펼치기',
            basketCollapse: '한 줄로 접기',
            sourceTitle: '근거 (다른 보고서 데이터)',
            sourceRows: '행',
            sourceCached: '캐시',
            sourceConditions: '조건',
            sourceAll: '(전체)',
            sourceGroupBy: '집계 단위',
            sourceOpen: '보고서 열기',
            screenSourceTitle: '근거 (현재 화면 데이터)',
            screenSourceName: '현재 화면',
            screenCondCurrent: '현재',
            screenCondCompare: '비교',
            screenCondQuery: '조회 조건',
            sourceGuideTitle: '이 보고서에서 확인하세요',
            sourceGuideBadge: '보고서 안내',
            planTitle: '이 데이터를 가져올까요?',
            planLead: '답하려면 다른 보고서의 데이터가 필요합니다. 아래 조건을 확인하고 [가져오기]를 눌러 주세요.',
            planFetch: '가져오기',
            planOpenOnly: '보고서 열기',
            planWillRun: '실행 필요 · 수 초~수십 초',
            // 예상 실행 시간 — 서버가 지난 실행 기록으로 계산한 plan.estimate 를 문장으로 (2026-11-05)
            planEstLast: '실행 필요 · 지난번 {t}',
            planEstLastLike: '실행 필요 · 비슷한 조회 지난번 {t}',
            planEstTypical: '실행 필요 · 보통 {t} (최근 {n}회 {lo}~{hi})',
            planEstVaries: '실행 필요 · 보통 {t} (조건에 따라 {lo}~{hi})',
            planEstRows: ' · 약 {r}행',
            durUnder1: '1초 미만',
            durSec: '{s}초',
            durMin: '{m}분 {s}초',
            durMinOnly: '{m}분',
            planFetching: '승인됨 · 가져오는 중…',
            planApproved: '승인됨',
            planStale: '새 질문이 시작되어 이 요청은 만료되었습니다',
            compareTitle: '어느 보고서와 비교할까요?',
            compareLead: '비교할 보고서를 아래에서 골라 주세요.',
            compareMissing: '이 보고서에 없는 항목: {cols} — 이 단위로는 비교할 수 없습니다',
            compareRun: '이 보고서로 비교',
            compareKeys: '연결 키',
            compareMeasures: '가져오는 값',
            compareKeyGuess: '(AI 추정)',
            compareNeeds: '(값 필요)',
            compareGrainScreen: '현재 데이터를 {unit} 합계로 맞춰 비교합니다',
            compareGrainTarget: '가져온 데이터를 {unit} 합계로 맞춰 비교합니다',
            compareGrainUnknown: '기간 단위를 확인할 수 없어 그대로 비교합니다',
            compareRunning: '선택됨 · 가져와서 비교하는 중…',
            grainDay: '일',
            grainMonth: '월',
            grainYear: '연',
            sourceGuideReason: '근거',
            sourceGuideMatched: '일치',
            sourceRelated: '유사 보고서',
            sourceOpenCond: '열기 조건',
            sourcePortalOnly: '포탈 안에서만 열 수 있습니다',
            sourceOpenFailed: '보고서를 열 수 없습니다.'
        },
        en: {
            placeholder: 'Ask a question about the data...',
            send: 'Send',
            stop: 'Stop response',
            toggleOpen: 'Open/Close chat',
            toggleClose: 'Close chat',
            title: 'Data Copilot',
            clearChat: 'New chat',
            close: 'Close',
            dock: 'Dock to the right',
            undock: 'Undock',
            menuMore: 'More',
            menuReport: 'Create analysis report',
            menuReportSub: 'HTML report from the current data',
            menuExport: 'Export current data',
            menuExportSub: 'Analysis grid to Excel',
            preparingShort: 'Preparing data',
            welcomeTitle: 'Ask a question and get your data analyzed right away',
            jumpBottom: 'Jump to bottom',
            secSuggest: 'Suggested questions',
            secControls: 'Connected controls',
            ctlActive: 'Analysis target',
            stopped: 'Stopped',
            resend: 'Send again',
            actionCardTitle: 'Screen changes',
            writeBackCardTitle: 'Data changes',
            actionApply: 'Apply',
            actionApplyAll: 'Apply all',
            actionApplied: 'Applied',
            actionNoUndo: 'Cannot undo',
            actionUndo: 'Undo',
            actionHint: 'Nothing changes until you apply',
            countFmt: '{n}',
            countAppliedFmt: '{n} applied',
            choiceHint: 'Selecting fills the input box.',
            reportCardTitle: 'Analysis report',
            badgeDone: 'Done',
            badgeRun: 'Executed',
            selected: ' selected.',
            dataRefreshed: ' data has changed. Answers from now on are based on the updated data.',
            preparing: 'Preparing suggested questions...',
            preparingData: 'Preparing the data...',
            exportCancelled: 'Data preparation was cancelled. Ask again to restart it.',
            suggestions: 'Try asking:\n',
            placeholderGrid: "' data. Ask a question...",
            pivot: 'Pivot',
            grid: 'Grid',
            openMetaSetting: 'Open Field Settings',
            actionFilter: 'Apply Filter',
            actionSort: 'Sort',
            actionClearFilter: 'Clear Filters',
            actionExport: 'Export',
            actionRefresh: 'Refresh',
            actionFilterApplied: 'Filter has been applied.',
            actionFieldNotFound: 'Field not found: ',
            actionFilterOpUnsupported: 'Operator not supported on a text column: ',
            actionFilterOpUnknown: 'Unsupported operator: ',
            actionMeasureFilterLimit: 'A numeric column accepts at most 2 conditions. Skipped: ',
            actionSortApplied: 'Sort has been applied.',
            actionClearFilterApplied: 'Filters have been cleared.',
            actionExportStarted: 'Export has started.',
            actionRefreshStarted: 'Refreshing data...',
            actionAddCalcField: 'Add Calculated Field',
            actionCalcFieldAdded: 'Calculated field has been added.',
            actionFormulaUpdated: 'Formula has been updated.',
            actionCalcFieldRemoved: 'Calculated field has been removed.',
            actionUndoCalcField: 'Remove Field',
            actionTopFilter: 'Top N Filter',
            actionTopFilterApplied: 'Top N filter has been applied.',
            actionPreFilter: 'Formula Filter',
            actionPreFilterApplied: 'Formula filter has been applied.',
            actionPreFilterCleared: 'Formula filter has been cleared.',
            actionUndoTopFilter: 'Clear Top N',
            actionTopFilterCleared: 'Top N filter has been cleared.',
            actionUndoPreFilter: 'Clear Formula Filter',
            actionSetVariation: 'Secondary Calculation',
            actionVariationApplied: 'Secondary calculation has been applied.',
            actionVariationCleared: 'Secondary calculation has been cleared.',
            actionUndoVariation: 'Clear Calculation',
            actionAddCustomDim: 'Add Custom Dimension',
            actionCustomDimAdded: 'Custom dimension has been added.',
            actionRemoveCustomDim: 'Remove Custom Dimension',
            actionCustomDimRemoved: 'Custom dimension has been removed.',
            actionClearCustomDims: 'Clear All Custom Dimensions',
            actionCustomDimsCleared: 'All custom dimensions have been cleared.',
            actionUndoCustomDim: 'Remove Item',
            actionCustomDimOlapOnly: 'Custom dimension is available only on OlapGrid.',
            actionAddDimGroup: 'Add Dimension Group',
            actionDimGroupAdded: 'Dimension group has been added.',
            actionRemoveDimGroup: 'Remove Dimension Group',
            actionDimGroupRemoved: 'Dimension group has been removed.',
            actionClearDimGroups: 'Clear All Dimension Groups',
            actionDimGroupsCleared: 'All dimension groups have been cleared.',
            actionUndoDimGroup: 'Remove Group',
            actionDimGroupOlapOnly: 'Dimension group is available only on OlapGrid.',
            errorUnauthorized: 'Your session has expired or you don\'t have access. Please refresh the page or sign in again, then try once more.',
            errorServer: 'No response from the server. Please try again later.',
            errorDataExpired: 'The analysis data has expired and needs to be re-fetched. Click the "Refresh" button below and resend the same question.',
            reportBtn: 'Generate analysis report',
            reportPromptDefault: 'Analyze the current data into a report with key KPIs and trend/composition charts.',
            reportNoData: 'No data to build a report from. Run (refresh) the grid/pivot first, then try again.',
            reportDownload: 'Download report',
            excelDownload: 'Download Excel',
            excelPreparing: 'Creating the Excel file…',
            excelWriting: 'Writing {n} rows…',
            excelDone: '{n} rows downloaded',
            excelExpired: 'The data has changed, so the data from that moment can no longer be read.',
            excelDenied: 'The download information is no longer valid. Please ask the question again.',
            excelFailed: 'The Excel file could not be created.',
            excelRetryAsk: 'Ask again',
            excelCancel: 'Cancel',
            detailViewOpen: 'View details',
            detailViewPreparing: 'Preparing the detail view…',
            detailViewFailed: 'The detail view could not be opened.',
            detailViewResize: 'Drag to resize',
            detailViewPopout: 'Open in new window',
            menuBasket: 'Basket',
            menuBasketSub: 'Review · Dashboard',
            basketTitle: 'Basket',
            basketAdd: 'Add to basket',
            basketAdded: 'Added',
            basketAdding: 'Adding…',
            basketAddedMsg: 'Added to the basket.',
            basketFullTitle: 'The basket is full',
            basketFullAsk: 'Would you like to remove the oldest item and add this one?',
            basketReplace: 'Remove and add',
            basketSelected: '{0} selected',
            basketSelectAll: 'Select all',
            basketExportHtml: 'Export HTML',
            basketExportWip: 'This feature is under construction.',
            basketDelete: 'Delete',
            basketDeleteAsk: 'Would you like to delete {0} item(s)?',
            basketYes: 'Yes',
            basketNo: 'No',
            basketCaptureFail: 'The view could not be added: {0}',
            basketFailed: 'The basket request could not be completed.',
            basketEmpty: 'There are no saved detail views',
            basketEmptyHint: 'Click [Add to basket] in a table\'s [View details] to collect them here.',
            basketExpand: 'Show all',
            basketCollapse: 'Collapse to one row',
            sourceTitle: 'Sources (other reports)',
            sourceRows: ' rows',
            sourceCached: 'cached',
            sourceConditions: 'Conditions',
            sourceAll: '(all)',
            sourceGroupBy: 'Group by',
            sourceOpen: 'Open report',
            screenSourceTitle: 'Sources (this screen)',
            screenSourceName: 'This screen',
            screenCondCurrent: 'Current',
            screenCondCompare: 'Compared',
            screenCondQuery: 'Conditions',
            sourceGuideTitle: 'See this in the report',
            sourceGuideBadge: 'report guide',
            planTitle: 'Fetch this data?',
            planLead: 'Answering this needs data from another report. Check the conditions below and press [Fetch].',
            planFetch: 'Fetch',
            planOpenOnly: 'Open report',
            planWillRun: 'runs the source query · seconds to tens of seconds',
            planEstLast: 'runs the source query · last time {t}',
            planEstLastLike: 'runs the source query · a similar query took {t}',
            planEstTypical: 'runs the source query · usually {t} (last {n} runs {lo}–{hi})',
            planEstVaries: 'runs the source query · usually {t} ({lo}–{hi} depending on conditions)',
            planEstRows: ' · about {r} rows',
            durUnder1: 'under 1s',
            durSec: '{s}s',
            durMin: '{m}m {s}s',
            durMinOnly: '{m}m',
            planFetching: 'Approved · fetching…',
            planApproved: 'Approved',
            planStale: 'A new question started - this request expired',
            compareTitle: 'Which report should it be compared with?',
            compareLead: 'Pick the report to compare with below.',
            compareMissing: 'Not in this report: {cols} - it cannot be compared at that level',
            compareRun: 'Compare with this report',
            compareKeys: 'Join keys',
            compareMeasures: 'Values fetched',
            compareKeyGuess: '(AI guess)',
            compareNeeds: '(value needed)',
            compareGrainScreen: 'The current data is rolled up to {unit} totals before comparing',
            compareGrainTarget: 'The fetched data is rolled up to {unit} totals before comparing',
            compareGrainUnknown: 'The period unit could not be determined - compared as is',
            compareRunning: 'Selected · fetching and comparing…',
            grainDay: 'daily',
            grainMonth: 'monthly',
            grainYear: 'yearly',
            sourceGuideReason: 'Why',
            sourceGuideMatched: 'Matched',
            sourceRelated: 'similar report',
            sourceOpenCond: 'Opens with',
            sourcePortalOnly: 'Available only inside the portal',
            sourceOpenFailed: 'The report could not be opened.'
        },
        jp: {
            placeholder: 'データについて質問してください...',
            send: '送信',
            stop: '応答を停止',
            toggleOpen: 'チャットを開く/閉じる',
            toggleClose: 'チャットを閉じる',
            title: 'Data Copilot',
            clearChat: '新しい会話',
            close: '閉じる',
            dock: '右側に固定',
            undock: '固定を解除',
            menuMore: 'その他',
            menuReport: '分析レポート作成',
            menuReportSub: '現在のデータでHTMLレポート',
            menuExport: '現在のデータをエクスポート',
            menuExportSub: '分析対象グリッドをExcelへ',
            preparingShort: 'データ準備中',
            welcomeTitle: '質問するとデータをすぐに分析します',
            jumpBottom: '一番下へ',
            secSuggest: 'おすすめの質問',
            secControls: '連携コントロール',
            ctlActive: '分析対象',
            stopped: '中断',
            resend: 'もう一度送る',
            actionCardTitle: '画面変更',
            writeBackCardTitle: 'データ変更',
            actionApply: '適用',
            actionApplyAll: 'すべて適用',
            actionApplied: '適用済み',
            actionNoUndo: '元に戻せません',
            actionUndo: '元に戻す',
            actionHint: '適用するまで画面は変わりません',
            countFmt: '{n}件',
            countAppliedFmt: '{n}件適用',
            choiceHint: '選択すると入力欄に入ります。',
            reportCardTitle: '分析レポート',
            badgeDone: '完了',
            badgeRun: '実行済み',
            selected: 'が選択されました。',
            dataRefreshed: ' のデータが変更されました。以降の回答は更新後のデータに基づきます。',
            preparing: 'おすすめの質問を準備しています...',
            preparingData: 'データを準備しています...',
            exportCancelled: 'データの準備がキャンセルされました。もう一度質問すると準備を再開します。',
            suggestions: 'こんな質問をしてみてください:\n',
            placeholderGrid: "' データについて質問してください...",
            pivot: 'ピボット',
            grid: 'グリッド',
            openMetaSetting: '項目設定を開く',
            actionFilter: 'フィルター適用',
            actionSort: 'ソート',
            actionClearFilter: 'フィルター解除',
            actionExport: 'エクスポート',
            actionRefresh: '再照会',
            actionFilterApplied: 'フィルターが適用されました。',
            actionFieldNotFound: 'フィールドが見つかりません: ',
            actionFilterOpUnsupported: '文字列列では使えない演算子です: ',
            actionFilterOpUnknown: 'サポートされていない演算子です: ',
            actionMeasureFilterLimit: '数値列の条件は2つまで適用されます。残りはスキップします: ',
            actionSortApplied: 'ソートが適用されました。',
            actionClearFilterApplied: 'フィルターが解除されました。',
            actionExportStarted: 'エクスポートを開始しました。',
            actionRefreshStarted: 'データを再照会しています...',
            actionAddCalcField: '計算フィールド追加',
            actionCalcFieldAdded: '計算フィールドが追加されました。',
            actionFormulaUpdated: '数式が変更されました。',
            actionCalcFieldRemoved: '計算フィールドが削除されました。',
            actionUndoCalcField: 'フィールド削除',
            actionTopFilter: 'Top Nフィルター',
            actionTopFilterApplied: 'Top Nフィルターが適用されました。',
            actionPreFilter: '数式フィルター',
            actionPreFilterApplied: '数式フィルターが適用されました。',
            actionPreFilterCleared: '数式フィルターが解除されました。',
            actionUndoTopFilter: 'Top N解除',
            actionTopFilterCleared: 'Top Nフィルターが解除されました。',
            actionUndoPreFilter: '数式フィルター解除',
            actionSetVariation: '二次演算',
            actionVariationApplied: '二次演算が適用されました。',
            actionVariationCleared: '二次演算が解除されました。',
            actionUndoVariation: '二次演算解除',
            actionAddCustomDim: 'ユーザー定義項目追加',
            actionCustomDimAdded: 'ユーザー定義項目が追加されました。',
            actionRemoveCustomDim: 'ユーザー定義項目削除',
            actionCustomDimRemoved: 'ユーザー定義項目が削除されました。',
            actionClearCustomDims: 'ユーザー定義項目全削除',
            actionCustomDimsCleared: 'すべてのユーザー定義項目が削除されました。',
            actionUndoCustomDim: '項目削除',
            actionCustomDimOlapOnly: 'ユーザー定義項目はOlapGrid専用機能です。',
            actionAddDimGroup: 'ディメンジョングループ追加',
            actionDimGroupAdded: 'ディメンジョングループが追加されました。',
            actionRemoveDimGroup: 'ディメンジョングループ削除',
            actionDimGroupRemoved: 'ディメンジョングループが削除されました。',
            actionClearDimGroups: 'ディメンジョングループ全削除',
            actionDimGroupsCleared: 'すべてのディメンジョングループが削除されました。',
            actionUndoDimGroup: 'グループ削除',
            actionDimGroupOlapOnly: 'ディメンジョングループはOlapGrid専用機能です。',
            errorUnauthorized: 'ログインセッションが切れたか、アクセス権限がありません。ページを再読み込みするか再ログインしてからお試しください。',
            errorServer: 'サーバーから応答を受信できませんでした。しばらくしてから再度お試しください。',
            errorDataExpired: '分析データの有効期限が切れたため、再照会が必要です。下の「再照会」ボタンをクリックしてから、同じ質問を再送信してください。',
            reportBtn: '分析レポート作成',
            reportPromptDefault: '現在のデータを総合分析してレポートを作成してください。主要指標と推移・構成チャートを含めてください。',
            reportNoData: 'レポートを作成するデータがありません。グリッド/ピボットを先に照会してから再試行してください。',
            reportDownload: 'レポートをダウンロード',
            excelDownload: 'Excelダウンロード',
            excelPreparing: 'Excelファイルを作成中…',
            excelWriting: '{n}行を書き込み中…',
            excelDone: '{n}行をダウンロード',
            excelExpired: 'データが変わったため、その時点のデータを読み直せません。',
            excelDenied: 'ダウンロード情報が無効です。もう一度質問してください。',
            excelFailed: 'Excelファイルを作成できませんでした。',
            excelRetryAsk: '再質問',
            excelCancel: 'キャンセル',
            detailViewOpen: '詳細表示',
            detailViewPreparing: '詳細表示を準備中…',
            detailViewFailed: '詳細表示を開けませんでした。',
            detailViewResize: 'ドラッグして幅を調整',
            detailViewPopout: '新しいウィンドウで開く',
            menuBasket: 'バスケット',
            menuBasketSub: '再表示 · ダッシュボード',
            basketTitle: 'バスケット',
            basketAdd: '追加',
            basketAdded: '追加済み',
            basketAdding: '追加中…',
            basketAddedMsg: 'バスケットに追加しました。',
            basketFullTitle: 'バスケットがいっぱいです',
            basketFullAsk: '最も古い項目を削除して追加しますか？',
            basketReplace: '削除して追加',
            basketSelected: '{0}件選択中',
            basketSelectAll: 'すべて選択',
            basketExportHtml: 'HTMLエクスポート',
            basketExportWip: '実装中です',
            basketDelete: '削除',
            basketDeleteAsk: '{0}件を削除しますか？',
            basketYes: 'はい',
            basketNo: 'いいえ',
            basketCaptureFail: '画面を追加できませんでした: {0}',
            basketFailed: 'バスケットを処理できませんでした。',
            basketEmpty: '保存した詳細表示はありません',
            basketEmptyHint: '表の [詳細表示] で [追加] を押すと、ここに集まります。',
            basketExpand: 'すべて表示',
            basketCollapse: '1行にたたむ',
            sourceTitle: '根拠（他のレポートのデータ）',
            sourceRows: '行',
            sourceCached: 'キャッシュ',
            sourceConditions: '条件',
            sourceAll: '（全体）',
            sourceGroupBy: '集計単位',
            sourceOpen: 'レポートを開く',
            screenSourceTitle: '根拠（現在の画面データ）',
            screenSourceName: '現在の画面',
            screenCondCurrent: '現在',
            screenCondCompare: '比較',
            screenCondQuery: '照会条件',
            sourceGuideTitle: 'このレポートで確認してください',
            sourceGuideBadge: 'レポート案内',
            planTitle: 'このデータを取得しますか？',
            planLead: '回答には他のレポートのデータが必要です。下の条件を確認して[取得]を押してください。',
            planFetch: '取得',
            planOpenOnly: 'レポートを開く',
            planWillRun: '実行が必要 · 数秒〜数十秒',
            planEstLast: '実行が必要 · 前回 {t}',
            planEstLastLike: '実行が必要 · 類似の照会は前回 {t}',
            planEstTypical: '実行が必要 · 通常 {t}（直近 {n} 回 {lo}〜{hi}）',
            planEstVaries: '実行が必要 · 通常 {t}（条件により {lo}〜{hi}）',
            planEstRows: ' · 約 {r} 行',
            durUnder1: '1秒未満',
            durSec: '{s}秒',
            durMin: '{m}分{s}秒',
            durMinOnly: '{m}分',
            planFetching: '承認済み · 取得中…',
            planApproved: '承認済み',
            planStale: '新しい質問が始まったため、この要求は無効になりました',
            compareTitle: 'どのレポートと比較しますか？',
            compareLead: '比較するレポートを下から選んでください。',
            compareMissing: 'このレポートにない項目: {cols} — この単位では比較できません',
            compareRun: 'このレポートで比較',
            compareKeys: '結合キー',
            compareMeasures: '取得する値',
            compareKeyGuess: '(AI推定)',
            compareNeeds: '(値が必要)',
            compareGrainScreen: '現在のデータを{unit}合計にそろえて比較します',
            compareGrainTarget: '取得したデータを{unit}合計にそろえて比較します',
            compareGrainUnknown: '期間単位を確認できないためそのまま比較します',
            compareRunning: '選択済み · 取得して比較中…',
            grainDay: '日',
            grainMonth: '月',
            grainYear: '年',
            sourceGuideReason: '根拠',
            sourceGuideMatched: '一致',
            sourceRelated: '類似レポート',
            sourceOpenCond: '開く条件',
            sourcePortalOnly: 'ポータル内でのみ開けます',
            sourceOpenFailed: 'レポートを開けません。'
        }
    };

    // Copilot 진행 라벨 · 사용자 관점 5개 그룹으로 표시 (도구별 세부명 미노출)
    //   그룹 매핑은 아래 TOOL_GROUP 에서 서버 도구명 → 그룹 키 로 변환
    //   신규 도구 추가 시: TOOL_GROUP 에 도구명 → 기존 그룹 키 매핑 한 줄 추가 (I18N 확장 불필요)
    const PROGRESS_I18N: any = {
        ko: {
            progressLlmInitial:    "질의 내용 확인 중",
            progressLlmReflect:    "분석 결과 정리 중",
            progressAnswer:        "답변 준비 중",
            progressGroupData:     "자료 조회 중",
            progressGroupFormula:  "산출 방식 확인 중",
            progressGroupControl:  "보고서 화면 조정 중",
            progressGroupGuide:    "참고 자료 확인 중",
            progressGroupChart:    "차트 구성 중",
            progressGroupOther:    "요청 처리 중",
            progressClientCall:    "보고서 함수 실행 중"
        },
        en: {
            progressLlmInitial:    "Understanding request",
            progressLlmReflect:    "Synthesizing results",
            progressAnswer:        "Composing answer",
            progressGroupData:     "Exploring data",
            progressGroupFormula:  "Reviewing calculations",
            progressGroupControl:  "Applying to report",
            progressGroupGuide:    "Consulting references",
            progressGroupChart:    "Building chart",
            progressGroupOther:    "Working",
            progressClientCall:    "Running report function"
        },
        jp: {
            progressLlmInitial:    "リクエストを理解中",
            progressLlmReflect:    "結果を統合中",
            progressAnswer:        "回答をまとめ中",
            progressGroupData:     "データ探索中",
            progressGroupFormula:  "計算方法を検討中",
            progressGroupControl:  "レポートに反映中",
            progressGroupGuide:    "関連資料を参照中",
            progressGroupChart:    "チャート作成中",
            progressGroupOther:    "作業中",
            progressClientCall:    "レポート関数を実行中"
        }
    };

    // 서버 도구명 → 진행 그룹 키 매핑. TOOL_GROUP 에 없는 도구는 progressGroupOther 로 fallback.
    const TOOL_GROUP: { [tool: string]: string } = {
        executeSql:          'progressGroupData',
        queryUploadData:     'progressGroupData',
        findColumnValues:    'progressGroupData',
        describeColumn:      'progressGroupData',
        searchMetaField:     'progressGroupData',
        calculate:           'progressGroupData',
        validateFormula:     'progressGroupFormula',
        searchFormulaGuide:  'progressGroupFormula',
        controlFilter:       'progressGroupControl',
        controlSort:         'progressGroupControl',
        controlView:         'progressGroupControl',
        controlField:        'progressGroupControl',
        controlDimension:    'progressGroupControl',
        controlTotals:       'progressGroupControl',
        controlChart:        'progressGroupControl',
        executeClientAction: 'progressGroupControl',
        searchSkill:         'progressGroupGuide',
        loadSkill:           'progressGroupGuide',
        renderChart:         'progressGroupChart'
    };

    // ─── 인라인 차트 거부 안내 문구 (fail 마커 code → _lang 별 문구) ───
    // 서버는 code(+params)만 보낸다 — 서버는 사용자 언어를 모르므로 문구 매핑은 여기 한 곳.
    // {kind} 는 params.kind 로 치환. 모르는 코드는 failGeneric 폴백(전방 호환).
    // failTooManyPoints 의 {points} · {max} 는 params.points · params.max (서버 ChartLimits 의 종류별 점 수 한도, 2026-11-11).
    const INLINE_CHART_I18N: any = {
        ko: {
            failSingleRow:       '단일 값 결과여서 차트로 표현할 수 없습니다.',
            failNoMeasure:       '수치 컬럼이 없어 차트로 표현할 수 없습니다.',
            failKindUnsupported: "요청하신 '{kind}' 차트는 이 데이터 구성으로는 그릴 수 없습니다.",
            failTooLarge:        '결과가 너무 커서 차트로 표현할 수 없습니다.',
            failTooManyPoints:   '항목이 {points}개로 많아 차트 대신 표로 표시합니다. (이 유형의 차트는 {max}개까지 그립니다)',
            failGeneric:         '차트를 표시할 수 없습니다.',
            dataView:            '데이터 보기',
            dataHide:            '데이터 접기',
            excelDownload:       'Excel 다운로드'
        },
        en: {
            failSingleRow:       'A single-value result cannot be charted.',
            failNoMeasure:       'No numeric column to chart.',
            failKindUnsupported: 'A {kind} chart cannot be drawn from this data.',
            failTooLarge:        'The result is too large to chart.',
            failTooManyPoints:   'With {points} items the result is shown as a table instead of a chart. (This chart type draws up to {max}.)',
            failGeneric:         'The chart cannot be displayed.',
            dataView:            'View data',
            dataHide:            'Hide data',
            excelDownload:       'Download Excel'
        },
        jp: {
            failSingleRow:       '単一値の結果のためチャートで表現できません。',
            failNoMeasure:       '数値列がないためチャートで表現できません。',
            failKindUnsupported: 'ご要望の「{kind}」チャートはこのデータ構成では描画できません。',
            failTooLarge:        '結果が大きすぎるためチャートで表現できません。',
            failTooManyPoints:   '項目が{points}件と多いため、チャートの代わりに表で表示します。(この種類のチャートは{max}件まで描画します)',
            failGeneric:         'チャートを表示できません。',
            dataView:            'データ表示',
            dataHide:            'データを閉じる',
            excelDownload:       'Excelダウンロード'
        }
    };

    // ─── 인라인 차트 (CHART 마커) 표현 판단 상수 ───
    // 서버(ChartSpecBuilder)는 그릴 수 있는 모양(shape)과 데이터만 보낸다.
    // 차트 종류/가로세로/축 배정/숫자 포맷은 렌더 폭을 아는 클라이언트가 정한다 — 임계값도 여기 둔다.
    const CHART_PALETTE: string[] = ['#6480FF', '#17A2B8', '#67C2AA', '#FF9464', '#CAAAE5', '#F89A9F', '#F6D886', '#4D66D9'];  // AUD 팔레트
    const CHART_PIE_MAX_SLICES: number = 12;     // pie/donut 조각 상한 — 초과분은 렌더 시 상위 N-1 + '기타' 로 묶는다
    const CHART_DUAL_AXIS_RATIO: number = 50;    // 수치 컬럼 간 최대값 비율이 이 값을 넘으면 이중축 분리
    const CHART_MIN_COLUMN_PX: number = 26;      // 세로 막대 한 칸에 필요한 최소 폭(px)
    const CHART_CHAR_PX: number = 12;            // 축 라벨 한 글자 대략 폭(px) — 가로/세로 판정용

    // 차트 종류 8가지.
    // 이 값은 이 파일 혼자 쓰는 게 아니다 — config 의 kindHint enum → LLM 출력 → 서버
    // ChartSpecBuilder.KIND_HINTS 검증 → spec JSON → 여기까지 그대로 전달되는 약속된 문자열이다.
    // 한 곳이라도 다르게 적으면 그 구간에서 조용히 무시된다 — 바꿀 때는 세 곳을 같이 바꿔야 한다.
    // (TS enum 대신 문자열 union 을 쓴 이유: JSON 에서 온 값을 변환 없이 그대로 비교하기 위해)
    type ChartKind = 'column' | 'bar' | 'line' | 'area' | 'pie' | 'donut' | 'scatter' | 'heatmap';
    const CHART_KINDS: ChartKind[] = ['column', 'bar', 'line', 'area', 'pie', 'donut', 'scatter', 'heatmap'];

    /** 사용자 언어 코드 → 사전 키(ko · en · jp · ch). 'ko_KR' · 'ja' · 'zh-CN' 같은 변형과 대소문자를 흡수한다.
     *  Matrix 가 없으면(setMatrix 전 · 자동 챗) AUD.GlobalConfig.LANG_CODE 로 — 없으면 ko. */
    function resolveLang(matrix: any): string {
        let raw = '';
        try { if (matrix && matrix.GetUserInfo) { raw = String(matrix.GetUserInfo().LangCode || ''); } } catch (e) { }
        if (!raw) { try { raw = String((AUD && AUD.GlobalConfig && AUD.GlobalConfig.LANG_CODE) || ''); } catch (e) { raw = ''; } }
        let c = raw.trim().toLowerCase();
        if (c.indexOf('ko') === 0) return 'ko';
        if (c.indexOf('en') === 0) return 'en';
        if (c.indexOf('jp') === 0 || c.indexOf('ja') === 0) return 'jp';
        if (c.indexOf('ch') === 0 || c.indexOf('zh') === 0) return 'ch';
        return 'ko';
    }

    function getI18N(matrix: any): any {
        let lang = resolveLang(matrix);
        // I18N (기본 UI · 액션 · 오류) + PROGRESS_I18N (Copilot 진행 라벨) 병합.
        // setMatrix 전에도 이 병합본을 써야 한다 — 기본 I18N 만 쥐고 있으면 진행 라벨 키가 없어 영문 폴백('Understanding request')이 나온다 (2026-10-22 실사고)
        let base = I18N[lang] || I18N['ko'];
        let prog = PROGRESS_I18N[lang] || PROGRESS_I18N['ko'];
        let merged: any = {};
        for (let k in base) merged[k] = base[k];
        for (let k in prog) merged[k] = prog[k];
        return merged;
    }

    /** 분석용 CSV export 를 1행 헤더로 — 멀티헤더 그리드는 export 요청 XML 조립(동기) 동안만
     *  UseMultiHeader 를 끄고 즉시 원복한다 (2026-09-16 사용자 제안). 다중 헤더 행이 CSV 에 실려
     *  DuckDB 가 그룹행을 컬럼명으로 오인(column1.. 자동명 + 전 컬럼 VARCHAR)하던 문제의 원천 해결.
     *  사용자용 파일 다운로드 export 에는 쓰지 않는다(받는 파일은 화면 그대로가 맞음). */
    /** 프로그레스 바 [취소] 알림 — 진행 중인 CSV 내보내기 Promise 를 즉시 끝내기 위한 훅 (2026-10-24).
     *  프레임워크는 취소된 내보내기의 콜백을 부르지 않으므로(xhr abort → errorCallback 만) 이 훅이 없으면
     *  120초 타임아웃까지 "데이터 준비 중" 이 이어진다. AUD.GlobalConfig.gvCustomEvents.OnProgressCancelled 는
     *  슬롯이 하나라 기존 핸들러를 감싸고, 컴포넌트 인스턴스는 listener 목록으로 받는다. */
    let _progressCancelListeners: Array<() => void> = [];
    let _progressHookInstalled = false;
    function installProgressCancelHook(): void {
        if (_progressHookInstalled) return;
        try {
            let gc: any = (AUD as any) ? (AUD as any).GlobalConfig : null;
            if (!gc) return;
            if (!gc.gvCustomEvents || typeof gc.gvCustomEvents !== 'object') gc.gvCustomEvents = {};
            let prev = gc.gvCustomEvents.OnProgressCancelled;
            gc.gvCustomEvents.OnProgressCancelled = function (sender: any, args: any) {
                try { if (typeof prev === 'function') prev(sender, args); } catch (e: any) { }
                let list = _progressCancelListeners.slice(0);
                for (let i = 0; i < list.length; i++) { try { list[i](); } catch (e: any) { } }
            };
            _progressHookInstalled = true;
        } catch (e: any) { }
    }
    function removeProgressCancelListener(fn: () => void): void {
        let idx = _progressCancelListeners.indexOf(fn);
        if (idx >= 0) _progressCancelListeners.splice(idx, 1);
    }

    function flatHeaderExport(ctl: any, cb: (p: any) => void): void {
        let restore = false;
        try {
            if (ctl && ctl.UseMultiHeader === true) { ctl.UseMultiHeader = false; restore = true; }
            ctl.ExportServiceCall(0, cb);
        } finally {
            if (restore) { try { ctl.UseMultiHeader = true; } catch (e: any) { } }
        }
    }

    /** 색 옵션 파생용 — #RRGGBB 검증 · 선형 보간 · 상대 명도. color-mix() 는 구형 Chromium 미지원이라 JS 로 계산한다. */
    function dcHex(s: any): string | null {
        if (s === undefined || s === null) return null;
        let t = String(s).trim();
        return /^#[0-9a-fA-F]{6}$/.test(t) ? t.toUpperCase() : null;
    }
    function dcRgb(h: string): number[] { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
    /** a 와 b 를 섞는다 — t 는 a 의 비율(1 = a 그대로). */
    function dcMix(a: string, b: string, t: number): string {
        let A = dcRgb(a), B = dcRgb(b), out = '#';
        for (let i = 0; i < 3; i++) { let v = Math.round(A[i] * t + B[i] * (1 - t)); let s = v.toString(16); out += (s.length < 2 ? '0' : '') + s; }
        return out.toUpperCase();
    }
    /** WCAG 상대 명도 0~1 — 0.5 넘으면 밝은 배경으로 본다. */
    function dcLuma(h: string): number {
        let c = dcRgb(h), lin: number[] = [];
        for (let i = 0; i < 3; i++) { let v = c[i] / 255; lin.push(v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); }
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    }

    /** 기본 색 4개의 내장값 — chatComponent-theme.css 의 값과 같아야 한다 (2026-11-04).
     *  보고서 저장값이 이 값과 같으면 "안 바꾼 것"으로 보고 테마 css 를 따른다. 최종 색이 이 값이면 inline 변수를 넣지 않아
     *  DC_CSS 의 손으로 맞춘 파생 토큰이 그대로 보인다. */
    const DC_BUILTIN: { [token: string]: string } = { '--dc-accent': '#18181B', '--dc-hd-bg': '#F7F7F8', '--dc-panel': '#F7F7F8', '--dc-bubble': '#EFEFF1' };   // 2026-11-11 모노크롬. 헤더 기본은 패널과 같은 색(= 테마 css 의 transparent)
    /** _applyThemeTokens 가 inline 으로 넣을 수 있는 변수 전부 — 다시 돌 때 먼저 지우고 CSS 값만으로 판단한다 */
    const DC_THEME_VARS: string[] = ['--dc-accent', '--dc-accent-ink', '--dc-accent-soft', '--dc-accent-deep', '--dc-ring', '--dc-sec', '--dc-focus', '--dc-focus-ring',
        '--dc-hd-bg', '--dc-hd-fg', '--dc-hb', '--dc-hb-hover', '--dc-hd-border',
        '--dc-panel', '--dc-panel-bg', '--dc-panel-border', '--dc-card', '--dc-input-bg', '--dc-card-border', '--dc-line', '--dc-card-h', '--dc-bar-border',
        '--dc-bubble', '--dc-bubble-ink'];
    /** 이 스크립트가 로드된 폴더(끝 '/') — chatComponent-theme.css 를 같은 폴더에서 읽는다. 못 얻으면 AUD7_EXTENTION_PATH/extcomponent/ */
    const DC_SCRIPT_DIR: string = (function (): string {
        try {
            let cur: any = document.currentScript;
            let src: string = cur && cur.src ? String(cur.src) : '';
            let q = src.indexOf('?'); if (q >= 0) src = src.substring(0, q);
            let h = src.indexOf('#'); if (h >= 0) src = src.substring(0, h);
            let sl = src.lastIndexOf('/');
            if (sl >= 0) return src.substring(0, sl + 1);
        } catch (e: any) { }
        return '';
    })();
    let dcThemeCss: string | null = null;        // 테마 css 원문 (null = 아직 안 읽음, '' = 없음/실패)
    let dcThemeLoading = false;
    let dcThemeRoots: any[] = [];                // ensureDcCss 가 다녀간 루트 — 테마 css 가 늦게 오면 전부에 넣는다
    let dcThemeWaiters: (() => void)[] = [];     // 테마 css 도착 뒤 다시 돌릴 _applyThemeTokens
    function dcThemeUrl(): string {
        if (DC_SCRIPT_DIR) return DC_SCRIPT_DIR + 'chatComponent-theme.css';
        try { return global.AUD.GlobalConfig.AUD7_EXTENTION_PATH + '/extcomponent/chatComponent-theme.css'; } catch (e: any) { return 'chatComponent-theme.css'; }
    }
    /** 테마 css 를 root 의 DC_CSS 바로 뒤에 넣는다 — 같은 셀렉터(.dc-root)라 뒤에 온 테마 값이 이긴다 */
    function insertDcTheme(root: any): void {
        let host: any = root && root.nodeType === 9 ? (root as Document).head : root;
        if (!host || !dcThemeCss || typeof host.querySelector !== 'function' || host.querySelector('style[data-dc-theme]')) return;
        let st = document.createElement('style'); st.setAttribute('data-dc-theme', '1'); st.textContent = dcThemeCss;
        let base = host.querySelector('style[data-dc-css]');
        if (base) host.insertBefore(st, base.nextSibling); else host.appendChild(st);
    }
    function loadDcTheme(): void {
        if (dcThemeCss !== null || dcThemeLoading) return;
        dcThemeLoading = true;
        let done = function (text: string) {
            dcThemeCss = text || '';
            for (let i = 0; i < dcThemeRoots.length; i++) insertDcTheme(dcThemeRoots[i]);
            let ws = dcThemeWaiters; dcThemeWaiters = [];
            for (let j = 0; j < ws.length; j++) { try { ws[j](); } catch (e: any) { } }
        };
        try {
            fetch(dcThemeUrl(), { cache: 'no-cache' })
                .then(function (r: any) { return r && r.ok ? r.text() : ''; })
                .then(done, function () { done(''); });
        } catch (e: any) { done(''); }
    }
    /** DC_CSS 를 root(document 또는 ShadowRoot)에 한 번만 넣는다 — 멱등 판정은 플래그가 아니라 질의로
     *  (ExternalComponent 가 재로드 때 shadowRoot 를 통째로 비우고 다시 만들기 때문). 테마 css(chatComponent-theme.css)도 같이 넣는다. */
    function ensureDcCss(root: any): void {
        let host: any = root && root.nodeType === 9 ? (root as Document).head : root;
        if (!host || typeof host.querySelector !== 'function') return;
        if (dcThemeRoots.indexOf(root) < 0) dcThemeRoots.push(root);
        if (!host.querySelector('style[data-dc-css]')) {
            let style = document.createElement('style');
            style.setAttribute('data-dc-css', '1');
            style.textContent = DC_CSS;
            host.insertBefore(style, host.firstChild);
        }
        if (dcThemeCss === null) loadDcTheme(); else insertDcTheme(root);
    }
    /** el 이 속한 ShadowRoot(없으면 document). getRootNode 미지원 브라우저는 parentNode 를 거슬러 오른다. */
    function rootNodeOf(el: Node): any {
        let n: any = el;
        if (n && typeof n.getRootNode === 'function') { let r = n.getRootNode(); return r || document; }
        while (n && n.nodeType !== 11 && n.nodeType !== 9) n = n.parentNode;
        return n || document;
    }

    // ═══════════════════════════════════════
    //  인라인 차트 렌더러 (CHART 마커 → ECharts)
    //  ChatComponent 에서 분리한 형제 클래스 — IIFE 내부라 파일 밖에는 노출되지 않는다.
    //  서버(ChartSpecBuilder)는 shape + 역할 붙은 데이터만 보낸다.
    //  차트 종류/가로세로/축 배정/숫자 포맷은 여기서 렌더 폭 기준으로 정한다 (설계문서 7.4.1).
    // ═══════════════════════════════════════
    class ChatChartRenderer {
        /** 렌더된 차트 인스턴스 — dispose/resize 용 추적 */
        private charts: { inst: any; spec: any; kind: ChartKind; canvas: HTMLDivElement; wrapper: HTMLElement }[] = [];
        private resizeRaf: number = 0;
        /** 축 눈금 축약 단위(억/만 vs B/M/K) 선택용 */
        private lang: string = 'ko';
        /** 차트 카드 [Excel 다운로드] 클릭 → ChatComponent._doExportRequest. 컴포넌트가 생성 직후 넣는다. null 이면 아이콘을 그리지 않는다 (2026-10-27) */
        onExport: ((tok: string, btn: HTMLButtonElement, status: HTMLElement) => void) | null = null;

        constructor() { }

        setLang(lang: string): void { this.lang = lang; }

        /** CHART 마커 payload 의 spec(base64) 을 파싱해 객체로 반환. */
        decodeSpec(b64: string): any {
            return JSON.parse(this.b64ToUtf8(b64));
        }

        /** spec.kindHint 정규화 — 신뢰 불가 외부 입력(JSON)을 경계에서 한 번만 검증해 타입으로 좁힌다. */
        private hintOf(spec: any): ChartKind | null {
            let h: any = spec && spec.kindHint;
            return CHART_KINDS.indexOf(h) >= 0 ? h as ChartKind : null;
        }

        /** 차트 거부 안내 카드 — 서버가 message 를 주면 그대로, 없으면 generic.
         *  (LLM 의 전달 누락/거짓 주장과 무관하게 거부 사실이 화면에 도달하게 하는 결정적 장치) */
        renderFailCard(fail: any, wrapper: HTMLElement): void {
            let msg: string = this.failMessage(fail);
            let card: HTMLDivElement = document.createElement('div');
            card.className = 'dc-fail';   // 회색 안내 띠 (2026-11-03 시안 04)
            card.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="6.2"/><path d="M8 7v4M8 5.2v.1"/></svg>';
            let sp: HTMLSpanElement = document.createElement('span'); sp.textContent = msg; card.appendChild(sp);
            wrapper.appendChild(card);
        }

        /** fail 코드 → INLINE_CHART_I18N 의 _lang 별 문구. 모르는 코드는 failGeneric. */
        private failMessage(fail: any): string {
            let t: any = INLINE_CHART_I18N[this.lang] || INLINE_CHART_I18N.ko;
            let code: string = (fail && fail.code) ? String(fail.code) : '';
            switch (code) {
                case 'SINGLE_ROW':  return t.failSingleRow;
                case 'NO_MEASURE':  return t.failNoMeasure;
                case 'KIND_UNSUPPORTED': {
                    let kind: string = (fail.params && fail.params.kind) ? String(fail.params.kind) : '';
                    return String(t.failKindUnsupported).replace('{kind}', kind);
                }
                case 'TOO_LARGE':   return t.failTooLarge;
                case 'TOO_MANY_POINTS': {
                    // 차트 종류별 점 수 한도를 넘은 결과 — 서버가 차트를 내지 않고 본문에 표를 싣는다 (2026-11-11). params = {kind, points, max}
                    let p: any = fail.params || {};
                    let num = function (v: any): string { let n: number = Number(v); return isFinite(n) ? n.toLocaleString('en-US') : ''; };
                    return String(t.failTooManyPoints || t.failGeneric).replace('{points}', num(p.points)).replace('{max}', num(p.max));
                }
                default:            return t.failGeneric;
            }
        }

        /** 차트 카드 DOM 생성 + ECharts init.
         *
         *  카드·토글·데이터 표는 DC_CSS 의 .dc-card / .dc-gh / .dc-table-wrap 클래스로 그린다 (2026-11-03 시안 04).
         *  DC_CSS 는 inline·popup 양쪽 ShadowRoot 에 ensureDcCss 로 들어가므로 한 벌이면 된다.
         *  남은 인라인 스타일은 폭·높이처럼 레이아웃 계산값만. ECharts 안쪽 색은 themeColors() 가 카드의 --dc-* 토큰에서 읽는다. */
        renderCard(spec: any, wrapper: HTMLElement): void {
            let card: HTMLDivElement = document.createElement('div');
            card.className = 'chat-chart-card dc-card';   // 흰 카드 토큰(.dc-card) — 테두리·배경·그림자는 CSS (2026-11-03 시안 04)
            // text-align:left 명시 — inline 모드에서 보고서 컨테이너의 text-align:center 가
            // Shadow DOM 경계를 상속으로 넘어와 인라인 요소(데이터 보기 버튼 등)를 중앙 정렬시키는 것 차단
            card.style.cssText = 'width:100%;box-sizing:border-box;text-align:left;';
            this.tokenEl = card;   // 축·툴팁 색은 이 카드가 상속한 --dc-* 토큰에서 읽는다

            // 제목은 렌더하지 않는다 (2026-09-03 결정) — 답변 본문이 카드 바로 위에서 차트를
            // 설명하므로 중복이고, 서버 파생 제목이 SQL alias(total_defect 등)를 그대로 노출하는
            // 문제가 있다. spec.title 은 무시한다.

            // 범례가 붙는 차트(다중 시리즈/피벗)는 높이 +24px
            let multiSeries: boolean = this.split(spec).meas.length > 1 || spec.shape === 'timeseries-pivot';
            let height: number = multiSeries ? 244 : 220;
            let canvas: HTMLDivElement = document.createElement('div');
            canvas.style.cssText = 'width:100%;height:' + height + 'px;overflow:hidden;';   // ECharts 는 처음 잰 px 폭을 유지 — 폭이 줄어도 옆으로 새지 않게 (2026-10-26)
            card.appendChild(canvas);

            if (spec.note) {
                let note: HTMLDivElement = document.createElement('div');
                note.className = 'dc-hint';
                note.textContent = String(spec.note);
                card.appendChild(note);
            }

            // '데이터 보기' 토글 — 차트가 그린 spec.rows 를 카드 안에서 표로 펼친다.
            // 서버 ACTION 마커 버튼과 달리 서버 왕복 없는 클라이언트 자체 토글이라 표 아이콘 + 고스트 알약(.dc-gh)으로 구분한다.
            this.appendDataToggle(spec, card);

            wrapper.appendChild(card);

            if (typeof echarts === 'undefined') {
                // manifest 에 lib/echarts.min.js 가 빠졌거나 로드 실패 — 카드는 남기되 안내만
                canvas.style.cssText = 'width:100%;padding:8px 0;font-size:11px;color:#c0392b;';
                canvas.textContent = 'chart library not loaded';
                return;
            }

            let self = this;
            let tries: number = 0;
            let init = function (): void {
                let w: number = canvas.clientWidth || 0;
                if (w <= 0 && ++tries < 10) { requestAnimationFrame(init); return; }   // 레이아웃 전 — 재시도
                if (w <= 0) { w = 400; }   // 팝업이 닫혀 있는 등 폭을 못 재면 기본폭 — resize 시 보정됨
                let inst: any = echarts.init(canvas, null, { renderer: 'canvas', width: canvas.clientWidth || w, height: height });
                inst.setOption(self.buildOption(spec, w));
                let kind: ChartKind = self.pickKind(spec, w);
                self.charts.push({ inst: inst, spec: spec, kind: kind, canvas: canvas, wrapper: wrapper });
            };
            init();
        }

        /** 모든 차트 dispose. */
        disposeAll(): void {
            for (let i = 0; i < this.charts.length; i++) {
                try { if (this.charts[i].inst) { this.charts[i].inst.dispose(); } } catch (e: any) { }
            }
            this.charts = [];
            if (this.resizeRaf) { cancelAnimationFrame(this.resizeRaf); this.resizeRaf = 0; }
        }

        /** node 안에 속한 차트만 dispose (_trimHistory 용). */
        disposeIn(node: HTMLElement): void {
            if (!node || this.charts.length === 0) return;
            let keep: { inst: any; spec: any; kind: ChartKind; canvas: HTMLDivElement; wrapper: HTMLElement }[] = [];
            for (let i = 0; i < this.charts.length; i++) {
                let c = this.charts[i];
                if (c.wrapper === node || (node.contains && node.contains(c.wrapper))) {
                    try { if (c.inst) { c.inst.dispose(); } } catch (e: any) { }
                } else {
                    keep.push(c);
                }
            }
            this.charts = keep;
        }

        /** 팝업 드래그 중 rAF 쓰로틀 resize (방향 재평가 없이 크기만). */
        scheduleResize(): void {
            if (this.charts.length === 0 || this.resizeRaf) return;
            let self = this;
            this.resizeRaf = requestAnimationFrame(function (): void {
                self.resizeRaf = 0;
                self.resize(false);
            });
        }

        /** 차트 크기 반영. reevaluate=true 면 가로/세로 등 종류 재판정 후 option 재설정. */
        resize(reevaluate: boolean): void {
            for (let i = 0; i < this.charts.length; i++) {
                let c = this.charts[i];
                if (!c.inst) continue;
                let w: number = c.canvas.clientWidth || 0;
                if (w <= 0) continue;   // 숨겨짐(팝업 닫힘) — 다음 기회에
                if (reevaluate) {
                    let kind: ChartKind = this.pickKind(c.spec, w);
                    if (kind !== c.kind) {
                        c.kind = kind;
                        c.inst.setOption(this.buildOption(c.spec, w), true);
                    }
                }
                try { c.inst.resize({ width: w }); } catch (e: any) { }
            }
        }

        // ─── 데이터 보기 (차트 카드 하단 토글 + 표) ───
        /** 차트 카드 하단 '데이터 보기' 토글 버튼 + 지연 생성 데이터 표.
         *  spec.rows 는 서버(ChartLimits)가 축소해 내려보낸 차트 표시용 데이터 —
         *  잘렸으면 spec.note 가 이미 카드에 표시되므로 별도 안내는 붙이지 않는다. */
        private appendDataToggle(spec: ChartDataSpec, card: HTMLElement): void {
            if (!spec?.columns || !spec.rows?.length) return;

            const t = INLINE_CHART_I18N[this.lang] ?? INLINE_CHART_I18N.ko;
            let tableWrap: HTMLDivElement | null = null;   // 최초 클릭 시 1회 생성, 이후 show/hide 토글
            let isOpen = false;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'dc-gh';   // 고스트 버튼 — 카드 아래 줄: 이 토글 + [Excel 다운로드](삭제 확정 전이라 유지, 2026-11-11)
            // 표 아이콘 — currentColor 라 버튼 글자색을 그대로 따른다 (innerHTML 은 label 을 붙이기 전에만 대입할 것)
            btn.innerHTML = `<svg width="11" height="11" viewBox="0 0 16 16" fill="none"
                stroke="currentColor" stroke-width="1.4">
                <rect x="1.5" y="2.5" width="13" height="11" rx="1.2"/>
                <path d="M1.5 6.5h13M6 6.5v7M10.5 6.5v7"/></svg>`;

            const label = document.createElement('span');
            label.textContent = t.dataView;
            btn.appendChild(label);
            btn.addEventListener('click', () => {
                if (!tableWrap) {
                    tableWrap = this.buildDataTable(spec);
                    card.appendChild(tableWrap);
                }
                isOpen = !isOpen;
                tableWrap.style.display = isOpen ? '' : 'none';
                label.textContent = isOpen ? t.dataHide : t.dataView;
                btn.classList.toggle('dc-pk', isOpen);

                // 펼칠 때 표가 카드 하단 밖(스크롤 아래)에 생기므로 보이는 위치까지 스크롤
                if (isOpen) {
                    const el = tableWrap;
                    try { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
                    catch { el.scrollIntoView(false); }
                }
            });
            card.appendChild(btn);

            // [Excel 다운로드] — '데이터 보기' 오른쪽. 내려받는 것은 차트 점(spec.rows)이 아니라 바탕 결과의 전체 행·전체 컬럼
            // (2026-10-27 표 Excel 다운로드 설계 §3.5, 결정 6). 토큰은 해석하지 않고 그대로 넘긴다.
            if (spec.exportTok && this.onExport) {
                const xbtn = document.createElement('button');
                xbtn.type = 'button';
                xbtn.className = 'dc-gh';
                xbtn.style.marginLeft = '6px';
                xbtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 16 16" fill="none"
                    stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 12.5h11"/></svg>`;
                const xlabel = document.createElement('span');
                xlabel.textContent = t.excelDownload || 'Download Excel';
                xbtn.appendChild(xlabel);
                const xstatus = document.createElement('span');
                xstatus.className = 'dc-hint';
                xstatus.style.marginLeft = '6px';
                const hook = this.onExport;
                const tok = String(spec.exportTok);
                xbtn.addEventListener('click', () => { hook(tok, xbtn, xstatus); });
                card.appendChild(xbtn);
                card.appendChild(xstatus);
            }
        }

        /** spec.columns/rows → 스크롤 가능한 데이터 표.
         *  셀 포맷은 차트 툴팁과 동일한 fmt/formatOf 를 재사용 — 차트와 표의 값 표기가 일치한다.
         *  값은 전부 textContent 로 넣는다 (innerHTML 금지 — 데이터 값이 DOM 으로 해석되지 않도록). */
        private buildDataTable(spec: ChartDataSpec): HTMLDivElement {
            let wrap: HTMLDivElement = document.createElement('div');
            wrap.className = 'dc-table-wrap';   // 표 카드 규칙 공유 — 여백·높이·sticky 머리글은 .chat-chart-card .dc-table-wrap (2026-11-03)

            let cols: ChartSpecColumn[] = spec.columns;
            // 컬럼별 표시 포맷 선계산 — measure 만 포맷, 나머지는 null(문자 그대로). 그리드 포맷(columns[].format)이 있으면 그것이 우선 (2026-10-27 §4-7)
            let fmtKinds: (string | null)[] = [];
            let aligns: string[] = [];
            for (let i = 0; i < cols.length; i++) {
                fmtKinds.push(cols[i].role === 'measure' ? (cols[i].format ? 'fmt:' + cols[i].format : this.formatOf(spec, [i])) : null);
                aligns.push(cols[i].align || (fmtKinds[i] ? 'right' : 'left'));
            }

            let table: HTMLTableElement = document.createElement('table');

            let thead: HTMLTableSectionElement = document.createElement('thead');
            let headRow: HTMLTableRowElement = document.createElement('tr');
            for (let i = 0; i < cols.length; i++) {
                let th: HTMLTableCellElement = document.createElement('th');   // 헤더는 항상 가운데(CSS), 본문만 컬럼 정렬 (2026-10-28)
                th.textContent = cols[i].name != null ? String(cols[i].name) : '';
                headRow.appendChild(th);
            }
            thead.appendChild(headRow);
            table.appendChild(thead);

            let tbody: HTMLTableSectionElement = document.createElement('tbody');
            for (let r = 0; r < spec.rows.length; r++) {
                let tr: HTMLTableRowElement = document.createElement('tr');
                for (let i = 0; i < cols.length; i++) {
                    let td: HTMLTableCellElement = document.createElement('td');
                    td.setAttribute('align', aligns[i]);   // 마크다운 표(marked)와 같은 align 속성 — .dc-table-wrap td[align=right] 규칙이 맞춤·tabular-nums
                    let v: any = spec.rows[r][i];
                    td.textContent = fmtKinds[i] ? this.fmt(v, fmtKinds[i] as string) : (v == null ? '-' : String(v));
                    tr.appendChild(td);
                }
                tbody.appendChild(tr);
            }
            table.appendChild(tbody);
            wrap.appendChild(table);
            return wrap;
        }

        // ─── 표현 판단 (설계문서 7.4.1 — 프로토타입으로 검증된 로직) ───

        /** columns 에서 역할별 인덱스 분리. */
        private split(spec: any): { cat: number[]; time: number[]; meas: number[] } {
            let cat: number[] = [], time: number[] = [], meas: number[] = [];
            for (let i = 0; i < spec.columns.length; i++) {
                let role: string = spec.columns[i].role;
                if (role === 'measure') { meas.push(i); }
                else if (role === 'time') { time.push(i); }
                else { cat.push(i); }
            }
            return { cat: cat, time: time, meas: meas };
        }

        /** shape + 렌더 폭 → 구체 차트 종류.
         *
         *  kindHint(사용자가 명시한 종류)는 서버가 데이터 적합성을 이미 검증해 내려보낸 값이다
         *  — 부적합 요청은 서버가 KIND_UNSUPPORTED 로 거부해 LLM 이 사용자에게
         *  "안 된다 + 가능한 대안" 을 답하게 한다. 그래서 여기서는 재판정 없이 그대로 그린다.
         *  (판정 주체를 서버 한 곳으로 통일 — 2026-08-28 결정. 클라이언트 폴백/안내 제거)
         *  힌트가 없으면 shape 별 기본값 (categorical 은 폭 기반 세로/가로). */
        private pickKind(spec: any, width: number): ChartKind {
            let ix = this.split(spec);
            let hint: ChartKind | null = this.hintOf(spec);
            if (hint) { return hint; }   // 서버 검증 완료 값 — 재판정 없음

            // 무힌트 — shape 별 기본값
            if (spec.shape === 'timeseries') { return 'line'; }
            if (spec.shape === 'timeseries-pivot') { return 'line'; }
            if (spec.shape === 'matrix') { return 'heatmap'; }
            if (spec.shape === 'xy') { return 'scatter'; }

            // categorical — 가로/세로는 고정 상수가 아니라 실제 폭에서 계산 (리사이즈 시 재평가됨)
            let n: number = spec.rows.length;
            let slots: number = Math.floor((width - 60) / CHART_MIN_COLUMN_PX);
            let perLabel: number = (width - 60) / n;
            let avgLabelPx: number = this.avgLabelLen(spec, ix) * CHART_CHAR_PX;
            return (n <= slots && avgLabelPx <= perLabel) ? 'column' : 'bar';
        }


        private avgLabelLen(spec: any, ix: { cat: number[]; time: number[]; meas: number[] }): number {
            let k: number = ix.time.length ? ix.time[0] : (ix.cat.length ? ix.cat[0] : 0);
            let sum: number = 0;
            for (let i = 0; i < spec.rows.length; i++) { sum += String(spec.rows[i][k]).length; }
            return spec.rows.length ? sum / spec.rows.length : 0;
        }

        /** measure 컴럼을 축 0/1 에 배정 — ratio 플래그 우선, 없으면 값 규모 비율. */
        private assignAxes(spec: any, ix: { cat: number[]; time: number[]; meas: number[] }): number[] {
            let axes: number[] = [];
            for (let i = 0; i < ix.meas.length; i++) { axes.push(0); }
            if (ix.meas.length < 2) return axes;

            let ratioFlags: boolean[] = [];
            let ratioCount: number = 0;
            for (let i = 0; i < ix.meas.length; i++) {
                let r: boolean = !!spec.columns[ix.meas[i]].ratio;
                ratioFlags.push(r);
                if (r) ratioCount++;
            }
            if (ratioCount > 0 && ratioCount < ix.meas.length) {
                for (let i = 0; i < ix.meas.length; i++) { axes[i] = ratioFlags[i] ? 1 : 0; }
                return axes;
            }

            let maxAbs: number[] = [];
            for (let i = 0; i < ix.meas.length; i++) {
                let m: number = 0;
                for (let r = 0; r < spec.rows.length; r++) {
                    let v = spec.rows[r][ix.meas[i]];
                    if (v != null && Math.abs(v) > m) { m = Math.abs(v); }
                }
                maxAbs.push(m);
            }
            let hi: number = 0, lo: number = Number.MAX_VALUE;
            for (let i = 0; i < maxAbs.length; i++) {
                if (maxAbs[i] > hi) hi = maxAbs[i];
                if (maxAbs[i] > 0 && maxAbs[i] < lo) lo = maxAbs[i];
            }
            if (lo !== Number.MAX_VALUE && lo > 0 && hi / lo > CHART_DUAL_AXIS_RATIO) {
                let mid: number = Math.sqrt(hi * lo);
                for (let i = 0; i < maxAbs.length; i++) { axes[i] = maxAbs[i] < mid ? 1 : 0; }
            }
            return axes;
        }

        /** 축에 놓인 measure 들의 표시 포맷 종류 (pct/dec1/dec2/int). */
        private formatOf(spec: any, cols: number[]): string {
            let anyRatio: boolean = false, allInt: boolean = true, allSmall: boolean = true;
            for (let c = 0; c < cols.length; c++) {
                if (spec.columns[cols[c]].ratio) { anyRatio = true; }
                for (let r = 0; r < spec.rows.length; r++) {
                    let v = spec.rows[r][cols[c]];
                    if (v == null) continue;
                    if (v !== Math.floor(v)) { allInt = false; }
                    if (Math.abs(v) > 1.5) { allSmall = false; }
                }
            }
            if (anyRatio && allSmall) return 'pct';
            if (anyRatio) return 'dec1';
            return allInt ? 'int' : 'dec2';
        }

        /** 툴팁용 전체 자릿수 포맷. kind 가 'fmt:<포맷>' 이면 그리드 포맷(C# 스타일 부분집합)을 적용한다. */
        private fmt(v: any, kind: string): string {
            if (v == null) return '-';
            if (kind.indexOf('fmt:') === 0) return this.fmtByFormat(v, kind.substring(4));
            if (kind === 'pct') { return (v * 100).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'; }
            if (kind === 'dec1') { return v.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
            if (kind === 'dec2') { return (Math.round(v * 100) / 100).toLocaleString(); }
            return Math.round(v).toLocaleString();
        }

        /** 그리드 포맷(C# 스타일) 부분집합 적용 — 서버 결과표(ValueFormatter)와 같은 표기를 맞추는 것이 목적이라 자주 쓰는 형태만:
         *  `{0:…}` 겉옷 · `N0/N2/P1/C0` · 양수;음수;0 섹션(`;` 또는 클라이언트식 `|`) · `[Red]`·`Red` 색 지시자(무시) · 천단위 `,` ·
         *  소수 자릿수(`.` 뒤 자리 수) · `%`(×100) · 따옴표 리터럴과 접두·접미 문자. 해석할 수 없으면 종전 규칙(소수 2자리)로. */
        private fmtByFormat(v: any, format: string): string {
            let n: number = Number(v);
            if (isNaN(n)) return String(v);
            let f: string = String(format).trim();
            let wrap = /^\{0:(.*)\}$/.exec(f);
            if (wrap) f = wrap[1];
            let net = /^([NCP])(\d)?$/i.exec(f);
            if (net) {
                let d: number = net[2] ? parseInt(net[2], 10) : 0;
                f = (net[1].toUpperCase() === 'C' ? '₩' : '') + '#,##0' + (d > 0 ? '.' + new Array(d + 1).join('0') : '') + (net[1].toUpperCase() === 'P' ? '%' : '');
            }
            let sections: string[] = f.split(f.indexOf('|') >= 0 ? '|' : ';');
            let sec: string = sections[0];
            if (n < 0 && sections.length > 1 && sections[1]) { sec = sections[1]; n = Math.abs(n); }
            else if (n === 0 && sections.length > 2 && sections[2]) { sec = sections[2]; }
            sec = sec.replace(/\[[^\]]*\]/g, '').replace(/\{0:|\}/g, '').replace(/;?\b(Red|Blue|Green|Black|White|Yellow|Magenta|Cyan)\b/gi, '');
            let lit: string[] = [];
            sec = sec.replace(/"([^"]*)"|'([^']*)'/g, function (_a: string, b: string, c: string): string { lit.push(b !== undefined ? b : c); return '\u0001' + (lit.length - 1) + '\u0001'; });
            let core = /[#0,.]+%?/.exec(sec);
            if (!core) return (Math.round(n * 100) / 100).toLocaleString();
            let pattern: string = core[0];
            let pct: boolean = pattern.charAt(pattern.length - 1) === '%';
            if (pct) { pattern = pattern.substring(0, pattern.length - 1); n = n * 100; }
            let dot: number = pattern.indexOf('.');
            let decimals: number = dot >= 0 ? pattern.length - dot - 1 : 0;
            let thousands: boolean = pattern.indexOf(',') >= 0;
            let num: string = thousands ? n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : n.toFixed(decimals);
            let prefix: string = sec.substring(0, core.index);
            let suffix: string = sec.substring(core.index + core[0].length);
            let restore = function (t: string): string { return t.replace(/\u0001(\d+)\u0001/g, function (_a: string, i: string): string { return lit[parseInt(i, 10)]; }); };
            return restore(prefix) + num + (pct ? '%' : '') + restore(suffix);
        }

        /** 축 눈금용 축약 — 원본 자릿수를 그대로 쓰면 좁은 폭에서 라벨이 그래프를 잠식한다. */
        private shortNum(v: number, kind: string): string {
            if (kind === 'pct') { return (v * 100).toFixed(0) + '%'; }
            let a: number = Math.abs(v);
            if (this.lang === 'ko') {
                if (a >= 1e8) return (v / 1e8).toFixed(1).replace(/\.0$/, '') + '억';
                if (a >= 1e4) return (v / 1e4).toFixed(0) + '만';
            } else {
                if (a >= 1e9) return (v / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
                if (a >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
                if (a >= 1e3) return (v / 1e3).toFixed(0) + 'K';
            }
            return v.toLocaleString();
        }

        /** 마지막으로 만든 차트 카드 — 축·툴팁 색을 이 요소가 상속한 --dc-* 토큰에서 읽는다(색 옵션·다크 반영, 2026-11-03). 없으면 종전 hex */
        private tokenEl: HTMLElement | null = null;

        private themeColors(): any {
            let dark: boolean = false;   // 다크 판정도 카드 위치에서 — .dc-root.dc-dark 안이면 다크 (파이 '기타'·히트맵 색만 쓴다)
            try { let p: any = this.tokenEl ? this.tokenEl.parentNode : null; while (p && p.nodeType === 1) { if ((p as HTMLElement).classList.contains('dc-dark')) { dark = true; break; } p = p.parentNode; } } catch (e: any) { dark = false; }
            let cs: CSSStyleDeclaration | null = null;
            try { if (this.tokenEl) cs = getComputedStyle(this.tokenEl); } catch (e: any) { cs = null; }
            let tk = function (name: string, fallback: string): string {
                if (!cs) return fallback;
                let v: string = cs.getPropertyValue(name).trim();
                return v || fallback;
            };
            return {
                dark: dark,
                axisLine: tk('--dc-line', dark ? '#48484A' : '#E6E6EA'),
                axisLabel: tk('--dc-muted', dark ? '#AAAAAC' : '#737377'),
                tipBg: tk('--dc-card', dark ? '#303031' : '#FFFFFF'),
                tipBorder: tk('--dc-card-border', dark ? '#606062' : '#C2C2C5'),
                tipText: tk('--dc-ink', dark ? '#F3F3F7' : '#303031')
            };
        }

        private axisStyle(t: any, fmtKind: string | null, isValue: boolean): any {
            let self = this;
            return {
                axisLine: { lineStyle: { color: t.axisLine } },
                axisTick: { show: false },
                splitLine: { lineStyle: { color: t.axisLine, type: 'dashed' } },
                axisLabel: {
                    color: t.axisLabel, fontSize: 11, hideOverlap: true,
                    formatter: isValue ? function (v: number): string { return self.shortNum(v, fmtKind || 'int'); } : null
                }
            };
        }

        /** spec + 폭 → ECharts option. */
        private buildOption(spec: any, width: number): any {
            let t = this.themeColors();
            let ix = this.split(spec);
            let kind: ChartKind = this.pickKind(spec, width);

            let base: any = {
                color: CHART_PALETTE,
                backgroundColor: 'transparent',
                animationDuration: 300,
                grid: { left: 8, right: 8, top: 28, bottom: 4, containLabel: true },
                tooltip: {
                    backgroundColor: t.tipBg, borderColor: t.tipBorder,
                    textStyle: { color: t.tipText, fontSize: 12 },
                    confine: true
                },
                textStyle: { fontFamily: '"Malgun Gothic","맑은 고딕",sans-serif' }
            };

            if (kind === 'pie' || kind === 'donut') { return this.pieOption(spec, ix, kind, base, t); }
            if (kind === 'heatmap') { return this.heatmapOption(spec, ix, base, t); }
            if (kind === 'scatter') { return this.scatterOption(spec, ix, base, t); }
            if (spec.shape === 'timeseries-pivot') { return this.pivotOption(spec, ix, base, t); }
            return this.cartesianOption(spec, ix, kind, base, t);
        }

        /** column / bar / line / area 공용. */
        private cartesianOption(spec: any, ix: any, kind: ChartKind, base: any, t: any): any {
            let self = this;
            let horizontal: boolean = kind === 'bar';
            let labelCol: number = ix.time.length ? ix.time[0] : ix.cat[0];
            let labels: string[] = [];
            for (let i = 0; i < spec.rows.length; i++) { labels.push(String(spec.rows[i][labelCol])); }

            let axes: number[] = this.assignAxes(spec, ix);
            let a0: number[] = [], a1: number[] = [];
            for (let i = 0; i < ix.meas.length; i++) { (axes[i] === 1 ? a1 : a0).push(ix.meas[i]); }
            let f0: string = this.formatOf(spec, a0.length ? a0 : ix.meas);
            let f1: string | null = a1.length ? this.formatOf(spec, a1) : null;

            let series: any[] = [];
            for (let m = 0; m < ix.meas.length; m++) {
                let ci: number = ix.meas[m];
                let st: string = (kind === 'line' || kind === 'area') ? 'line' : 'bar';
                let data: any[] = [];
                for (let r = 0; r < spec.rows.length; r++) { data.push(spec.rows[r][ci]); }
                let sr: any = {
                    name: String(spec.columns[ci].name),
                    type: st,
                    yAxisIndex: horizontal ? 0 : axes[m],
                    xAxisIndex: horizontal ? axes[m] : 0,
                    data: data,
                    barMaxWidth: 28,
                    symbol: spec.rows.length > 40 ? 'none' : 'circle',
                    symbolSize: 5
                };
                if (kind === 'area') { sr.areaStyle = { opacity: 0.18 }; }
                if (st === 'bar') { sr.itemStyle = { borderRadius: horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0] }; }
                series.push(sr);
            }

            let catAxis: any = this.axisStyle(t, null, false);
            catAxis.type = 'category';
            catAxis.data = labels;
            catAxis.axisLabel.interval = horizontal ? 0 : 'auto';
            catAxis.axisLabel.rotate = horizontal ? 0 : (labels.length > 8 ? 30 : 0);
            if (horizontal) { catAxis.axisLabel.width = 96; catAxis.axisLabel.overflow = 'truncate'; }

            let valAxes: any[] = [];
            let v0: any = this.axisStyle(t, f0, true); v0.type = 'value'; valAxes.push(v0);
            if (a1.length) { let v1: any = this.axisStyle(t, f1, true); v1.type = 'value'; v1.splitLine = { show: false }; valAxes.push(v1); }

            let opt: any = base;
            opt.series = series;
            opt.xAxis = horizontal ? valAxes : catAxis;
            opt.yAxis = horizontal ? catAxis : valAxes;
            opt.tooltip.trigger = 'axis';
            opt.tooltip.axisPointer = { type: series[0].type === 'bar' ? 'shadow' : 'line' };
            opt.tooltip.formatter = function (ps: any): string {
                let out: string = '<b>' + ps[0].axisValueLabel + '</b>';
                for (let i = 0; i < ps.length; i++) {
                    let p: any = ps[i];
                    out += '<br>' + p.marker + p.seriesName + ' <b>'
                        + self.fmt(p.value, self.formatOf(spec, [ix.meas[p.seriesIndex]])) + '</b>';
                }
                return out;
            };
            if (ix.meas.length > 1) {
                opt.legend = { top: 0, right: 0, itemHeight: 8, itemWidth: 12, textStyle: { color: t.axisLabel, fontSize: 11 } };
                opt.grid.top = 30;
            }
            return opt;
        }

        /** timeseries-pivot — (시간, 계열, 값) 행을 여기서 피벗해 다계열 line. */
        private pivotOption(spec: any, ix: any, base: any, t: any): any {
            let self = this;
            let ti: number = ix.time[0], si: number = ix.cat[0], mi: number = ix.meas[0];
            let xs: string[] = [], names: string[] = [];
            let cell: { [key: string]: any } = {};
            for (let i = 0; i < spec.rows.length; i++) {
                let x: string = String(spec.rows[i][ti]), sname: string = String(spec.rows[i][si]);
                if (xs.indexOf(x) < 0) { xs.push(x); }
                if (names.indexOf(sname) < 0) { names.push(sname); }
                cell[x + '\u0000' + sname] = spec.rows[i][mi];   // NUL 구분 — 라벨 공백 충돌 방지
            }
            let f: string = this.formatOf(spec, [mi]);
            let series: any[] = [];
            for (let n2 = 0; n2 < names.length; n2++) {
                let data: any[] = [];
                for (let i = 0; i < xs.length; i++) {
                    let v = cell[xs[i] + '\u0000' + names[n2]];
                    data.push(v == null ? null : v);
                }
                series.push({ name: names[n2], type: 'line', symbol: xs.length > 40 ? 'none' : 'circle', symbolSize: 4, data: data });
            }
            let xAxis: any = this.axisStyle(t, null, false); xAxis.type = 'category'; xAxis.data = xs;
            let yAxis: any = this.axisStyle(t, f, true); yAxis.type = 'value';
            let opt: any = base;
            opt.series = series;
            opt.legend = { top: 0, right: 0, itemHeight: 8, itemWidth: 12, textStyle: { color: t.axisLabel, fontSize: 11 } };
            opt.grid.top = 30;
            opt.xAxis = xAxis;
            opt.yAxis = yAxis;
            opt.tooltip.trigger = 'axis';
            opt.tooltip.formatter = function (ps: any): string {
                let out: string = '<b>' + ps[0].axisValueLabel + '</b>';
                for (let i = 0; i < ps.length; i++) {
                    out += '<br>' + ps[i].marker + ps[i].seriesName + ' <b>' + self.fmt(ps[i].value, f) + '</b>';
                }
                return out;
            };
            return opt;
        }

        private pieOption(spec: any, ix: any, kind: ChartKind, base: any, t: any): any {
            let self = this;
            let ci: number = ix.time.length ? ix.time[0] : ix.cat[0], mi: number = ix.meas[0];   // 라벨은 시간/범주 컴럼, measure 는 첫 번째
            let f: string = this.formatOf(spec, [mi]);
            let data: any[] = [];
            for (let i = 0; i < spec.rows.length; i++) {
                data.push({ name: String(spec.rows[i][ci]), value: spec.rows[i][mi] });
            }
            // 조각 초과 — 값 큰 순 상위 N-1 + 나머지 '기타' 합산 (명시 pie 요청을 조용히 무시하지 않기 위해)
            if (data.length > CHART_PIE_MAX_SLICES) {
                data.sort(function (a: any, b: any): number { return (b.value || 0) - (a.value || 0); });
                let rest: number = 0;
                for (let i = CHART_PIE_MAX_SLICES - 1; i < data.length; i++) { rest += (data[i].value || 0); }
                data = data.slice(0, CHART_PIE_MAX_SLICES - 1);
                data.push({ name: '기타', value: rest, itemStyle: { color: t.dark ? '#606062' : '#C2C2C5' } });
            }
            let opt: any = base;
            opt.series = [{
                type: 'pie',
                radius: kind === 'donut' ? ['42%', '68%'] : '66%',
                center: ['38%', '54%'],
                data: data,
                label: { show: false },
                itemStyle: { borderColor: t.dark ? '#272727' : '#fff', borderWidth: 2 }
            }];
            opt.legend = { orient: 'vertical', right: 8, top: 'middle', itemHeight: 8, itemWidth: 12, textStyle: { color: t.axisLabel, fontSize: 11 } };
            opt.tooltip.trigger = 'item';
            opt.tooltip.formatter = function (p: any): string {
                return '<b>' + p.name + '</b><br>' + self.fmt(p.value, f) + ' (' + p.percent + '%)';
            };
            return opt;
        }

        private heatmapOption(spec: any, ix: any, base: any, t: any): any {
            let self = this;
            let xi: number = ix.cat[0], yi: number = ix.cat[1], mi: number = ix.meas[0];
            let f: string = this.formatOf(spec, [mi]);
            let xs: string[] = [], ys: string[] = [], data: any[] = [];
            let min: number = Number.MAX_VALUE, max: number = -Number.MAX_VALUE;
            for (let i = 0; i < spec.rows.length; i++) {
                let x: string = String(spec.rows[i][xi]), y: string = String(spec.rows[i][yi]);
                if (xs.indexOf(x) < 0) { xs.push(x); }
                if (ys.indexOf(y) < 0) { ys.push(y); }
                let v = spec.rows[i][mi];
                if (v != null) { if (v < min) min = v; if (v > max) max = v; }
            }
            for (let i = 0; i < spec.rows.length; i++) {
                data.push([xs.indexOf(String(spec.rows[i][xi])), ys.indexOf(String(spec.rows[i][yi])), spec.rows[i][mi]]);
            }
            let xAxis: any = this.axisStyle(t, null, false); xAxis.type = 'category'; xAxis.data = xs; xAxis.splitArea = { show: true };
            let yAxis: any = this.axisStyle(t, null, false); yAxis.type = 'category'; yAxis.data = ys; yAxis.splitArea = { show: true };
            let opt: any = base;
            opt.grid = { left: 8, right: 8, top: 10, bottom: 34, containLabel: true };
            opt.xAxis = xAxis;
            opt.yAxis = yAxis;
            opt.visualMap = {
                min: min === Number.MAX_VALUE ? 0 : min,
                max: max === -Number.MAX_VALUE ? 1 : max,
                calculable: false, orient: 'horizontal', left: 'center', bottom: 0,
                itemHeight: 70, itemWidth: 10, textStyle: { color: t.axisLabel, fontSize: 10 },
                inRange: { color: t.dark ? ['#1A1F34', '#4D66D9', '#6480FF'] : ['#E9EEFF', '#7E9BF6', '#4261F2'] }
            };
            opt.series = [{ type: 'heatmap', data: data, itemStyle: { borderColor: t.dark ? '#272727' : '#fff', borderWidth: 1 } }];
            opt.tooltip.formatter = function (p: any): string {
                return xs[p.value[0]] + ' / ' + ys[p.value[1]] + '<br><b>' + self.fmt(p.value[2], f) + '</b>';
            };
            return opt;
        }

        private scatterOption(spec: any, ix: any, base: any, t: any): any {
            let self = this;
            let xi: number = ix.meas[0], yi: number = ix.meas[1];
            let fx: string = this.formatOf(spec, [xi]);
            let fy: string = this.formatOf(spec, [yi]);
            let data: any[] = [];
            for (let i = 0; i < spec.rows.length; i++) {
                let x = spec.rows[i][xi], y = spec.rows[i][yi];
                if (x == null || y == null) continue;
                data.push([x, y]);
            }
            let xAxis: any = this.axisStyle(t, fx, true);
            xAxis.type = 'value';
            xAxis.name = String(spec.columns[xi].name);
            xAxis.nameTextStyle = { color: t.axisLabel, fontSize: 10 };
            xAxis.nameLocation = 'middle';
            xAxis.nameGap = 22;
            let yAxis: any = this.axisStyle(t, fy, true); yAxis.type = 'value';
            let opt: any = base;
            opt.grid = { left: 8, right: 12, top: 16, bottom: 24, containLabel: true };
            opt.xAxis = xAxis;
            opt.yAxis = yAxis;
            opt.series = [{ type: 'scatter', symbolSize: 8, data: data, itemStyle: { opacity: 0.75 } }];
            opt.tooltip.formatter = function (p: any): string {
                return String(spec.columns[xi].name) + ' <b>' + self.fmt(p.value[0], fx) + '</b><br>'
                    + String(spec.columns[yi].name) + ' <b>' + self.fmt(p.value[1], fy) + '</b>';
            };
            return opt;
        }

        /** base64 → UTF-8 문자열 (한글 라벨 — atob 결과를 그대로 쓰면 깨진다). */
        private b64ToUtf8(b64: string): string {
            let bin: string = atob(b64);
            try {
                let bytes: Uint8Array = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) { bytes[i] = bin.charCodeAt(i); }
                return new (window as any).TextDecoder('utf-8').decode(bytes);
            } catch (e: any) {
                // TextDecoder 미지원 환경 fallback
                return decodeURIComponent((window as any).escape(bin));
            }
        }
    }

    /**
     * [상세 보기] 옆 패널 (2026-11-13 데이터_코파일럿_대시보드_보기_설계 §13) — 고정된 코파일럿 창 왼쪽에 붙어 보고서 aud7.chatDetailView 를 보여 준다.
     * 뷰어가 document.getElementById 로 붙을 자리를 찾으므로 패널은 창의 Shadow DOM 안이 아니라 document.body 바로 아래에 둔다.
     * 창을 고정하거나 되돌리는 일, 새 창을 여는 일은 하지 않는다 — 그건 챗(host)이 한다.
     *   host.text()      : 챗의 문구(_t)
     *   host.popup()     : 코파일럿 창 요소 — 헤더 색을 읽고, 패널이 열린 동안 왼쪽 그림자를 끈다
     *   host.dockWidth() : 지금 고정 폭 — 패널은 그 왼쪽에 붙는다
     *   host.close()     : 닫기 버튼을 눌렀다
     *   host.popout(key) : [새 창으로 열기] 를 눌렀다
     *   host.basket(op, fields, done) : 바스켓 서버 요청(DetailBasketStream) — done(결과 | null, 오류 문구)
     *   host.basketCount(n)           : 담아 둔 개수가 바뀌었다 — [+] 메뉴가 「바스켓」 항목을 낼지 정하는 값
     *   host.notice(msg)              : 화면 아래 간편 메시지(Matrix.iMessage)
     *   host.userCode()               : 사용자 코드 — 카드 띠 펼침 여부를 사용자별로 기억하는 열쇠
     */
    class ChatDetailPanel {
        private static readonly VIEWER_ID = 'aiChatDetailViewer';
        private _host: { text: () => any; popup: () => HTMLElement | null; dockWidth: () => number; close: () => void; popout: (key: string) => void;
            basket: (op: string, fields: any, done: (res: any, err: string) => void) => void; basketCount: (n: number) => void; notice: (msg: string) => void; userCode: () => string };
        private _el: HTMLDivElement | null = null;
        private _btn: HTMLButtonElement | null = null;   // 눌린 [상세 보기] 버튼
        private _prevActive: string = '';                // 열기 전의 활성 뷰어 — 새 뷰어가 가져가므로 닫을 때 되돌린다
        private _key: string = '';                       // 지금 보여 주는 결과 파일의 열쇠 — [새 창으로 열기] 가 같은 열쇠로 연다
        private _width: number = 750;                    // 패널 폭 — 왼쪽 가장자리를 끌어 바꾼다. 저장하지 않는다(화면을 새로 열면 기본 폭)
        // ── [담기] — 지금 보는 것을 바스켓에 담는다. 바스켓 화면은 이 패널이 아니라 화면 전체에 연다(ChatComponent._plusItems, 2026-12-01)
        private _question: string = '';                  // 지금 보는 표를 만든 질문 — [담기] 가 서버로 보낸다
        private _bridge: any = null;                     // 보고서와 주고받는 객체 { state, onReady, capture } — 보고서가 capture 를 꽂으면 [담기] 를 누를 수 있다
        private _saved: boolean = false;                 // 지금 보는 것을 이미 담았는가 — [담기] / [담김]
        private _busy: boolean = false;                  // 담기 요청 중
        private _overlay: HTMLDivElement | null = null;  // 가득 참 확인
        private _parts: { titleText: HTMLSpanElement; save: HTMLButtonElement; pop: HTMLButtonElement; note: HTMLDivElement;
            viewer: HTMLDivElement } | null = null;

        constructor(host: { text: () => any; popup: () => HTMLElement | null; dockWidth: () => number; close: () => void; popout: (key: string) => void;
            basket: (op: string, fields: any, done: (res: any, err: string) => void) => void; basketCount: (n: number) => void; notice: (msg: string) => void; userCode: () => string }) {
            this._host = host;
        }

        isOpen(): boolean { return !!this._el; }

        /** 패널 틀을 만든다(이미 있으면 그대로) */
        private _build(): void {
            if (this._el) return;
            let self = this;
            let t: any = this._host.text() || {};
            let popup = this._host.popup();
            let panel = document.createElement('div');
            panel.className = 'chat-detail-panel';
            // 대화상자(5000~)와 컨텍스트 메뉴(10000)보다 아래 — 패널 안 보고서가 띄우는 창 · 메뉴가 패널에 가리지 않게
            panel.style.cssText = 'position:fixed;top:0;bottom:0;z-index:4990;box-sizing:border-box;display:flex;flex-direction:column;'
                + 'background:#FFFFFF;border-left:1px solid #C4C4CC;box-shadow:-1px 0 3px rgba(0,0,0,.18),-6px 0 16px rgba(0,0,0,.22),-22px 0 56px rgba(0,0,0,.34);overflow:hidden';   // 표가 많은 보고서 위에서도 떠 보이게 세 겹(가장자리 · 중간 · 넓게)
            let head = document.createElement('div');
            head.style.cssText = 'flex:none;height:40px;box-sizing:border-box;display:flex;align-items:center;padding:0 6px 0 14px;'
                + 'background:#F7F7F8;border-bottom:1px solid #E6E6E9;font-size:13px;font-weight:700;color:#18181B';
            let headTitle = document.createElement('span');
            headTitle.style.cssText = 'flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis';
            let titleText = document.createElement('span');
            headTitle.appendChild(titleText);
            let headClose = document.createElement('button');
            headClose.type = 'button';
            headClose.title = t.close || 'Close';
            headClose.style.cssText = 'flex:none;width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:#71717A;cursor:pointer;display:grid;place-items:center;padding:0';
            headClose.innerHTML = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
            headClose.addEventListener('click', function () { self._host.close(); });
            let headPop = document.createElement('button');
            headPop.type = 'button';
            headPop.title = t.detailViewPopout || 'Open in new window';
            headPop.style.cssText = headClose.style.cssText;
            headPop.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.5h4v4M13.5 2.5L8 8M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3"/></svg>';
            headPop.addEventListener('click', function () { self._host.popout(self._key); });
            // [담기] — 지금 화면의 모습(보기 종류 · 필드 · 필터 · 차트 종류)을 보고서에서 받아 데이터와 함께 바스켓에 담는다
            let headSave = document.createElement('button');
            headSave.type = 'button';
            headSave.style.cssText = 'flex:none;height:26px;margin-right:4px;padding:0 10px;border:1px solid #C4C4CC;border-radius:7px;background:#FFFFFF;color:#18181B;font-size:12px;font-weight:600;white-space:nowrap';
            headSave.addEventListener('click', function () {
                if (self._saved || self._busy || !self._bridge || typeof self._bridge.capture !== 'function') return;
                self._busy = true; self._render();
                self._bridge.capture(function (res: any, err: string) {
                    let state = '';
                    try { state = res && res.state ? JSON.stringify(res.state) : ''; } catch (e: any) { err = String((e && e.message) || e); }
                    if (!state) {
                        // 화면 상태를 못 뽑았으면 담지 않는다 — 담을 때 모습이 없는 항목을 만들지 않는다
                        self._busy = false;
                        self._note(((self._host.text() || {}).basketCaptureFail || 'The view could not be captured: {0}').replace('{0}', err || ''));
                        self._render();
                        return;
                    }
                    self._sendSave(state, false);
                });
            });
            head.appendChild(headTitle); head.appendChild(headSave); head.appendChild(headPop); head.appendChild(headClose);
            // 헤더 색 · 높이 · 글자는 코파일럿 창 헤더에 맞춘다 — 테마(다크)와 색 옵션까지 따라가게 화면에 그려진 값을 읽어 온다
            try {
                let ch: any = popup ? popup.querySelector('.chat-popup-header') : null;
                if (ch && popup) {
                    let cs = window.getComputedStyle(ch);
                    let bg = cs.backgroundColor;
                    if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') { bg = window.getComputedStyle(popup).backgroundColor; }   // 헤더가 투명이면 창 바탕색
                    head.style.background = bg;
                    head.style.borderBottom = cs.borderBottomWidth + ' solid ' + cs.borderBottomColor;
                    head.style.height = cs.height;
                    let ct: any = ch.querySelector('.chat-popup-title');
                    if (ct) { let ts = window.getComputedStyle(ct); head.style.color = ts.color; head.style.fontSize = ts.fontSize; head.style.fontFamily = ts.fontFamily; }
                    let cb: any = ch.querySelector('button');
                    if (cb) { headPop.style.color = headClose.style.color = window.getComputedStyle(cb).color; }
                }
            } catch (e: any) { }
            // 제목 줄 아래 한 줄 안내 — 담기 · 지우기 · 열기가 실패했을 때만 보인다
            let note = document.createElement('div');
            note.style.cssText = 'flex:none;display:none;padding:6px 14px;font-size:12px;color:#C0392B;background:#FFF5F5;border-bottom:1px solid #F3D6D6';
            let viewerEl = document.createElement('div');
            viewerEl.id = ChatDetailPanel.VIEWER_ID;
            viewerEl.style.cssText = 'position:relative;z-index:0;flex:1;min-height:0;overflow:hidden';   // z-index:0 — 보고서 안 컨트롤의 z-index 가 손잡이를 덮지 않게 층을 가둔다
            panel.appendChild(head); panel.appendChild(note); panel.appendChild(viewerEl);
            // 왼쪽 가장자리 손잡이 — 끌어서 폭을 바꾼다(최소 400, 최대 = 화면 폭 − 고정 창 폭). 끄는 동안은 폭만 바꾸고 놓을 때 뷰어에 알린다
            let grip = document.createElement('div');
            grip.title = t.detailViewResize || 'Drag to resize';
            grip.style.cssText = 'position:absolute;left:0;top:0;width:8px;height:100%;cursor:ew-resize;z-index:2;display:flex;align-items:center;justify-content:center';
            // 가운데 막대 — 끌 수 있다는 표시. 올리면 띠 전체가 진해진다
            grip.innerHTML = '<span style="width:4px;height:44px;border-radius:2px;background:#B4B4BC;pointer-events:none"></span>';
            grip.addEventListener('mouseenter', function () { grip.style.background = 'rgba(24,24,27,.10)'; });
            grip.addEventListener('mouseleave', function () { grip.style.background = 'transparent'; });
            grip.addEventListener('mousedown', function (ev: MouseEvent) {
                let startX = ev.clientX, startW = panel.offsetWidth;
                let move = function (mv: MouseEvent) {
                    let vw = document.documentElement.clientWidth || window.innerWidth;
                    self._width = Math.max(400, Math.min(vw - self._host.dockWidth(), startW + (startX - mv.clientX)));
                    panel.style.width = self._width + 'px';
                };
                let up = function () {
                    document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
                    self.place(true);
                };
                document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
                ev.preventDefault();
            });
            panel.appendChild(grip);
            document.body.appendChild(panel);
            this._el = panel;
            this._parts = { titleText: titleText, save: headSave, pop: headPop, note: note, viewer: viewerEl };
            if (popup) { popup.style.boxShadow = 'none'; }   // 고정 창의 왼쪽 그림자가 패널 위에 지지 않게 — 닫을 때 되돌린다
            this._prevActive = String((AUD as any).ActiveViewerId || '');
            this.place(false);
            try { (panel as any).animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); } catch (e: any) { }
        }

        /** 열쇠의 결과를 보여 준다. 패널이 없으면 만들고, 있으면 같은 패널에 다시 불러온다.
         *  btn 은 누른 [상세 보기] 버튼(눌린 모양으로 바꾼다), question 은 그 표를 만든 질문([담기] 가 서버로 보낸다) */
        open(key: string, btn: HTMLButtonElement, question: string): void {
            this._build();
            if (this._btn && this._btn !== btn) { this._btn.classList.remove('on'); }
            this._btn = btn; btn.classList.add('on');
            if (this._overlay && this._overlay.parentNode) { this._overlay.parentNode.removeChild(this._overlay); }
            this._overlay = null;
            this._question = question || '';
            this._saved = false; this._busy = false;
            this._bridge = null;   // 앞서 보던 보고서의 통로 — 새 보고서가 다 열릴 때까지 [담기] 를 누를 수 없게
            this._note('');
            this._render();
            this._load(key);
        }

        /** 상세 보기 보고서를 연다. 통로(VS_AI_DETAIL_BRIDGE)는 보고서가 Matrix.getViewerParams() 로 같은 객체를 받는다 —
         *  보고서가 다 열리면 capture 를 꽂고 onReady 를 부른다. [담기] 가 그 capture 로 지금 화면 모습을 뽑는다 */
        private _load(key: string): void {
            let self = this;
            this._key = key;
            let bridge: any = { state: null, capture: null, onReady: function () { if (self._bridge === bridge) { self._render(); } } };
            this._bridge = bridge;
            let params: any[] = [{ KEY: 'VS_AI_DETAIL_KEY', VALUE: key }, { KEY: 'VS_AI_DETAIL_BRIDGE', VALUE: bridge }];
            // 대화상자가 안에서 부르는 것과 같은 호출 — 2 = enViewerMode.View, 5 = enDocumentMode.System. 마지막 인자는 보고서가 Matrix.getViewerParams() 로 받는다
            (AUD as any).LoadDocument(ChatDetailPanel.VIEWER_ID, 'aud7.chatDetailView', 2, false, null, 5, params);
        }

        /** 뷰어를 해제한다 — 보고서의 OnDestroy 가 실행 방식을 되돌린다. 패널을 닫을 때 */
        private _unloadViewer(): void {
            try { let v: any = (AUD as any).GetViewer(ChatDetailPanel.VIEWER_ID); if (v) { (AUD as any).RemoveViewer(v); } }
            catch (e: any) { try { console.warn('[chat] detail panel viewer dispose failed:', e); } catch (x: any) { } }
            this._key = ''; this._bridge = null;
        }

        /** 제목 줄 아래 한 줄 안내. 빈 글이면 숨긴다. 보이고 숨을 때 보기의 높이가 바뀌므로 뷰어에 알린다 */
        private _note(msg: string): void {
            if (!this._parts) return;
            let note = this._parts.note;
            let show = !!msg;
            let changed = (note.style.display !== 'none') !== show;
            note.textContent = msg || '';
            note.style.display = show ? 'block' : 'none';
            if (changed) { this.place(true); }
        }

        /** [담기] 요청. 가득 찼으면 가장 오래된 항목을 보여 주고 지우고 담을지 묻는다 — 그때는 이미 뽑아 둔 state 를 그대로 다시 보낸다
         *  (확인을 보는 사이 화면이 바뀌어도 누른 순간의 모습이 담긴다) */
        private _sendSave(state: string, replaceOldest: boolean): void {
            let self = this, key = this._key;
            let fields: any = { key: key, question: this._question, state: state };
            if (replaceOldest) { fields.replaceOldest = 'true'; }
            this._busy = true; this._render();
            this._host.basket('save', fields, function (res: any, err: string) {
                self._busy = false;
                if (!self._el || self._key !== key) { self._render(); return; }
                if (!res) { self._note(err); self._render(); return; }
                self._host.basketCount(Number(res.count) || 0);
                self._note('');
                if (res.saved) {
                    // [담김] 으로 바뀌고, 화면 아래 간편 메시지로도 알린다(2026-11-20 사용자 지시 "담겼습니다 알려줘야지")
                    self._saved = true; self._render();
                    self._host.notice((self._host.text() || {}).basketAddedMsg || 'Added to the basket.');
                    return;
                }
                self._render();
                if (!res.full || !self._el) return;
                // 가득 참 — 패널 안 확인. [취소] 는 닫기만 한다
                let t: any = self._host.text() || {};
                let oldest: any = res.oldest || {};
                let ov = document.createElement('div');
                ov.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;z-index:5;display:grid;place-items:center;background:rgba(24,24,27,.38)';
                let box = document.createElement('div');
                box.style.cssText = 'width:320px;max-width:calc(100% - 40px);box-sizing:border-box;padding:16px;border-radius:12px;background:#FFFFFF;color:#18181B;'
                    + 'box-shadow:0 12px 40px rgba(0,0,0,.3);font-size:12px;line-height:1.5';
                let title = document.createElement('div');
                title.style.cssText = 'font-size:13px;font-weight:700';
                title.textContent = t.basketFullTitle || 'The basket is full';
                let item = document.createElement('div');
                item.style.cssText = 'margin:10px 0;padding:8px 10px;border:1px solid #E4E4E7;border-radius:8px;background:#FAFAFB';
                let q = document.createElement('div');
                q.style.cssText = 'font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis';
                q.textContent = String(oldest.question || oldest.reportName || '');
                q.title = q.textContent;
                let sub = document.createElement('div');
                sub.style.cssText = 'font-size:11px;color:#71717A;overflow:hidden;white-space:nowrap;text-overflow:ellipsis';
                sub.textContent = (oldest.reportName ? String(oldest.reportName) + ' · ' : '') + ChatDetailPanel._fmtTime(oldest.savedAt);
                item.appendChild(q); item.appendChild(sub);
                let ask = document.createElement('div');
                ask.textContent = t.basketFullAsk || 'Remove the oldest item and add this one?';
                let foot = document.createElement('div');
                foot.style.cssText = 'display:flex;justify-content:flex-end;gap:6px;margin-top:14px';
                let cancel = document.createElement('button');
                cancel.type = 'button';
                cancel.style.cssText = 'height:28px;padding:0 12px;border:1px solid #C4C4CC;border-radius:7px;background:#FFFFFF;color:#18181B;font-size:12px;font-weight:600;cursor:pointer';
                cancel.textContent = t.excelCancel || 'Cancel';
                let replace = document.createElement('button');
                replace.type = 'button';
                replace.style.cssText = 'height:28px;padding:0 12px;border:1px solid #18181B;border-radius:7px;background:#18181B;color:#FFFFFF;font-size:12px;font-weight:600;cursor:pointer';
                replace.textContent = t.basketReplace || 'Remove and add';
                let closeOv = function () { if (ov.parentNode) { ov.parentNode.removeChild(ov); } if (self._overlay === ov) { self._overlay = null; } };
                cancel.addEventListener('click', closeOv);
                replace.addEventListener('click', function () { closeOv(); self._sendSave(state, true); });
                foot.appendChild(cancel); foot.appendChild(replace);
                box.appendChild(title); box.appendChild(item); box.appendChild(ask); box.appendChild(foot);
                ov.appendChild(box);
                self._el.appendChild(ov);
                self._overlay = ov;
            });
        }

        /** 담은 일시 — MM-DD HH:mm */
        private static _fmtTime(ms: any): string {
            let d = new Date(Number(ms) || 0);
            if (!Number(ms) || isNaN(d.getTime())) return '';
            let p = function (n: number): string { return (n < 10 ? '0' : '') + n; };
            return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
        }

        /** 지금 상태대로 제목 줄과 [담기] 를 다시 그린다 */
        private _render(): void {
            if (!this._el || !this._parts) return;
            let p = this._parts;
            let t: any = this._host.text() || {};
            p.titleText.textContent = t.detailViewOpen || 'View details';
            let ready = !!(this._bridge && typeof this._bridge.capture === 'function');   // 보고서가 다 열려 뽑을 준비가 됐는가
            // 담는 중 — 서버가 담으면서 제목을 짓는 동안(LLM 한 번, 몇 초) 기다린다. 그동안은 글자로도 알린다
            p.save.textContent = this._saved ? (t.basketAdded || 'Added') : this._busy ? (t.basketAdding || 'Adding…') : (t.basketAdd || 'Add to basket');
            p.save.disabled = this._saved || !ready || this._busy;
            p.save.style.opacity = (this._saved || (ready && !this._busy)) ? '1' : '0.5';
            p.save.style.cursor = p.save.disabled ? 'default' : 'pointer';
        }

        /** 자리 — 고정된 창의 왼쪽에 붙인다. 화면이 좁으면 남는 폭만 쓴다. 보고서를 미는 폭은 건드리지 않는다(덮기만, 설계 §13-2).
         *  sizeChanged: 패널이나 보기의 크기가 바뀌었을 때(창 크기 변경 · 카드 띠 펼치기 등). 폭이 바뀌었으면 묻지 않고 뷰어에 알린다 */
        place(sizeChanged: boolean): void {
            if (!this._el) return;
            let vw = document.documentElement.clientWidth || window.innerWidth;
            let dockWidth = this._host.dockWidth();
            let w = Math.max(0, Math.min(this._width, vw - dockWidth)) + 'px';
            this._el.style.right = dockWidth + 'px';
            if (this._el.style.width !== w) { this._el.style.width = w; sizeChanged = true; }
            if (!sizeChanged) return;
            try { let v: any = (AUD as any).GetViewer(ChatDetailPanel.VIEWER_ID); if (v && typeof v.ViewerSizeChanged === 'function') { v.ViewerSizeChanged(); } } catch (e: any) { }
        }

        /** 닫기 — 뷰어를 해제하면 보고서의 OnDestroy 가 실행 방식을 되돌린다 */
        close(): void {
            let panel = this._el;
            if (!panel) return;
            this._el = null;
            this._unloadViewer();
            try { if (this._prevActive) { (AUD as any).ActiveViewerId = this._prevActive; } } catch (e: any) { }
            if (panel.parentNode) { panel.parentNode.removeChild(panel); }
            this._parts = null; this._overlay = null;
            this._busy = false; this._saved = false;
            let popup = this._host.popup();
            if (popup) { popup.style.boxShadow = ''; }
            if (this._btn) { this._btn.classList.remove('on'); this._btn = null; }
        }
    }

    class ChatComponent implements IComponentBridge {
        private _matrix: any = null;  // Matrix 객체 (보고서 스크립트에서 주입)
        private _t: any = getI18N(null);  // 다국어 사전 — 진행 라벨까지 병합한 기본값(사용자 언어는 GlobalConfig), setMatrix 시 갱신
        private container: HTMLElement | null = null;
        private config: ChatComponentConfig = {} as ChatComponentConfig;
        private messages: ChatMessage[] = [];
        private dataContext: string = '';
        private onSendCallback: ((message: string, dataContext: string, history: ChatMessage[]) => void) | null = null;
        private isStreaming: boolean = false;
        private streamingEl: HTMLDivElement | null = null;
        private typingEl: HTMLDivElement | null = null;
        private theme: string = 'light';

        // 바인딩된 그리드 컨트롤 참조
        private gridCtl: any = null;
        // 바인딩된 차트 컨트롤 참조 (Grid/OlapGrid 와 독립적으로 공존)
        private chartCtl: any = null;
        // 업로드된 컨트롤 데이터 경로 캐시 — key=tableName(컨트롤 이름), value={path, hash}
        // DataUploadHandler 응답 path 를 저장 → 매 질의 시 uploadPaths 로 동봉
        private _uploadPaths: { [name: string]: { path: string; hash: string } } = {};
        // 등록된 그리드 목록 (OnClick 이벤트 바인딩용)
        private _grids: any[] = [];
        // CSV Export 결과 경로 (서버 측 파일 — Tool Use 시 사용)
        private _csvPath: string = '';
        // 메타 필드 정보 (미배치 필드 추천용)
        private _metaInfo: string = '';  // LLM에 전달할 미배치 필드 텍스트
        // 추천 질문 완료 여부 (컨트롤당 1회만)
        private _suggestedGrids: any = {};  // { gridName: true }
        // 그리드 없이 타 보고서 데이터만 연결된 화면의 추천 질문 — 컴포넌트당 1회 (2026-10-22)
        private _crossOnlySuggested: boolean = false;

        // 요청 취소용
        private _abortCtl: AbortController | null = null;
        /** 서버 ROUTE 마커 캡처 (updateStreamingMessage 가 저장 전 파싱) — finishStream 의 _processRoute 가 소비. */
        private _pendingRoute: any = null;
        /** 서버 REPORT_FILE 마커 캡처 — htmlB64 동봉으로 수 MB 가 될 수 있어 content/렌더에 싣지 않고
         *  저장 전 여기로 빼둔다 (2026-09-16 실측: 1.5MB 마커가 채팅에 원문 노출). finishStream 의
         *  _processReportFiles 가 소비. 누적 텍스트에서 매번 새로 파싱하므로 대입(append 아님). */
        private _pendingReports: any[] = [];
        /** 분석 보고서 결과에 붙는 사용자 정의 버튼(메일 발송 등) — 보고서 스크립트가 addReportAction/addEvent 로 등록 (2026-10-22).
         *  다운로드 버튼 오른쪽에 등록 순서대로 붙는다. 서버 변경 없음 — REPORT_FILE 마커의 {folder, file, saveName, title, template} 를 핸들러에 넘긴다. */
        private _reportActions: { label: string; handler: (report: ChatReportInfo) => any }[] = [];
        // 입력바 send/stop 토글용 버튼 참조 (popup, inline 각 1개씩)
        private _sendBtns: HTMLButtonElement[] = [];

        // ── 보고서 스크립트 도구 (registerTool) — 설계: _AI_coding_guidelines/데이터_코파일럿_보고서스크립트도구_설계.md ──
        /** 등록된 도구 name → 정의. 요청마다 handler 를 뺀 목록을 clientTools 파라미터로 서버에 동봉. */
        private _scriptTools: { [name: string]: ScriptToolDef } = {};
        /** 서버 CLIENT_CALL 마커 캡처 (updateStreamingMessage 가 저장 전 파싱) — finishStream 의 _processClientCall 이 소비. */
        private _pendingClientCall: any = null;
        /** registerDataSource 로 등록된 보고서 데이터소스 도구 — 매 요청 clientDataSources 로 동봉, 서버가 실행 */
        private _dsTools: { [name: string]: { name: string; dataSource: string; description: string; params: DataSourceToolParam[]; columns: any[]; cacheTtlSec: number; maxRows: number } } = {};
        /** 서버 DS_RESULT 마커 캡처 (updateStreamingMessage 가 저장 전 파싱) — finishStream 의 _processDsResults 가 소비 */
        private _pendingDsResults: any[] = [];
        /** 서버 SOURCE 마커 캡처(타 보고서 데이터 출처) — finishStream 의 _processSources 가 근거 카드로 그린다 (설계 §4) */
        private _pendingSources: any[] = [];
        /** 서버 XRPLAN 마커(타 보고서 실행 승인 플랜) 캡처 — finishStream 의 _processPlans 가 승인 카드를 그린다 (2026-10-23) */
        private _pendingPlans: any[] = [];
        /** 서버 XRCOMPARE 마커(타 보고서 비교 후보 카드 — candidates[]·assistant/serverResults 동봉) 캡처 — finishStream 의 _processCompares 가 그린다 (2026-10-29) */
        private _pendingCompares: any[] = [];
        /** 서버 <!--TRANSIENT--> 마커 — 이 답(제어 도구 없이 조작을 말만 한 답 등)을 다음 턴 history 에서 뺀다 (2026-10-24) */
        private _pendingTransient: boolean = false;
        /** 서버 TABLE_SRC 마커(표 출처 토큰) — id → {tok, shown, question}. content 에는 <!--TBL:id--> 앵커만 남기고 토큰은 메모리에만 둔다
         *  (2026-10-27 데이터_코파일럿_표_Excel_다운로드_설계 §3.5). 채팅은 비영속이라 복원 로직은 없다 — 앵커만 남고 토큰이 없으면 아이콘을 그리지 않는다.
         *  detail 는 서버가 "이 표는 [상세 보기] 로 열 수 있다" 고 붙인 표시다 (2026-11-10 대시보드 보기 설계 §3-2). */
        private _tableSources: { [id: string]: { tok: string; shown: number; question: string; detail?: boolean } } = {};
        /** 진행 중인 Excel 다운로드(동시 1건) — 취소 키 · AbortController */
        private _exportXlsx: { key: string; abort: AbortController } | null = null;
        /** 이 대화에서 읽은 타 보고서 데이터 {key → {code, reportCode, params}} — 다음 요청 crossReportSources 로 동봉해 서버가 재attach (서버 대화 상태 없음).
         *  key 는 서버 SOURCE 마커의 key(보고서:코드). 데이터 코드는 보고서 안에서만 유일해 복사 보고서와 겹칠 수 있다(엔진 0105, 2026-10-20). */
        private _crossSources: { [key: string]: { code: string; reportCode: string; params: any; approved?: boolean; compare?: any } } = {};
        // 지연 CSV 내보내기 (2026-10-20): 진행 중인 내보내기 한 건과 그 대상 그리드, 데이터 세대(재조회마다 +1 — 이전 세대의 내보내기 결과는 버린다)
        private _exportPromise: Promise<string> | null = null;
        private _exportGrid: any = null;
        /** 직전 내보내기가 프로그레스 바 [취소] 로 끝났는가 — 실패 메시지 대신 취소 안내를 보인다 */
        private _exportCancelled: boolean = false;
        private _dataGen: number = 0;
        /** 활성 그리드가 재조회된 뒤 아직 질문을 보내지 않았다 — 다음 요청에 dataRefreshed=true 를 동봉해 서버가 "이전 답의 숫자는 옛 데이터" 라고 모델에 알린다 (2026-10-24) */
        private _dataRefreshedPending: boolean = false;
        /** 메시지 영역 폭 감시(ResizeObserver) — 세로 스크롤바가 생기거나 팝업 크기가 바뀌면 차트를 그 폭에 다시 맞춘다 (2026-10-26) */
        private _messagesRO: any = null;
        /** 런타임 override (null 이면 컴포넌트 옵션) — setCrossReportCodes · setCrossReportAccess · setFindReportScope (접근방식_설계_2026-10-23) */
        private _codesOverride: string[] | null = null;
        private _accessOverride: string | null = null;
        private _findOverride: { scope: string; codes: string[] } | null = null;
        /** 이 턴의 연속 요청 히스토리 꼬리 (assistant tool_calls + tool 메시지 …). _callLLMStream 시작 시 초기화. */
        private _turnToolTail: any[] = [];
        /** 이 턴에 실행한 스크립트 도구 요약들 — 최종 답변의 toolSummary 로 저장 (§5.6). */
        private _turnToolSummary: string[] = [];
        /** 이 턴의 연속 요청 깊이 (0 = 최초 요청). 클라이언트 측 상한 초과 시 재요청하지 않는다. */
        private _continuationDepth: number = 0;
        /** 턴 일련번호 — 승인 카드가 떠 있는 동안 새 질문이 오면 이전 카드의 버튼은 무효화된다. */
        private _turnSeq: number = 0;
        /** Turn 1 에서 보낸 원 질문/히스토리 — 연속 요청 재구성용. */
        private _lastUserMessage: string = '';
        private _lastHistory: ChatMessage[] = [];
        /** CLIENT_CALL 마커에 실려온 controlXxx 액션 — 최종 답변에 ACTION 마커로 되살려 기존 버튼 파이프라인에 넘긴다. */
        private _carriedActions: any[] = [];
        /** 보고서 지침(setInstructions) — 요청마다 reportInstructions 로 동봉, 서버가 config SYSTEM_PROMPT 뒤에 [Report Instructions] 로 덧붙인다(교체 아님).
         *  비어 있으면 보고서 문서의 AI 옵션(Document.AIOption.Instructions — 디자이너 「보고서 AI 설정 › AI Chat › AI 지침」)을 쓴다 (2026-10-28). */
        private _instructions: string = '';
        /** 보고서 컨텍스트 공급자(setContextProvider) — 요청 시점에 실행해 결과를 reportContext 로 동봉 (서버는 데이터로만 취급). */
        private _contextProvider: (() => any) | null = null;

        // 서버 요청 시 추가로 보낼 커스텀 파라미터 (addParam API)
        // config 의 SYSTEM_PROMPT 내 {VAR_NAME} placeholder 치환에 사용됨
        private _extraParams: { [key: string]: string } = {};

        /** 진행 마커 상태 추적 · 스트림당 초기화
         *  llmRoundCount : llm 마커 카운트
         *  currentBaseLabel : 현재 표시 중인 라벨 · 같은 라벨 중복 렌더 방지 (dot 애니메이션 리셋 방지) */
        private _progressState: {
            llmRoundCount: number;
            currentBaseLabel: string;
        } = { llmRoundCount: 0, currentBaseLabel: '' };

        // 인라인 바 (Shadow DOM 안 — 컨테이너에 표시)
        private barEl: HTMLDivElement | null = null;
        private inputEl: HTMLTextAreaElement | null = null;
        private toggleBtn: HTMLButtonElement | null = null;

        // 팝업 — document.body 직속 호스트 div(_popupHost) 의 Shadow DOM 안 (2026-11-04). 제품 전역 CSS 가 닿지 않는다.
        private mPopUpElement: HTMLDivElement | null = null;
        private _popupHost: HTMLDivElement | null = null;
        private messagesEl: HTMLDivElement | null = null;
        private disclaimerEl: HTMLDivElement | null = null;
        private _popupInputEl: HTMLTextAreaElement | null = null;
        private isOpen: boolean = false;
        private displayMode: 'popup' | 'inline' = 'popup';

        // 드래그/리사이즈
        private isDragging: boolean = false;
        private isResizing: boolean = false;
        private dragOffsetX: number = 0;
        private dragOffsetY: number = 0;
        private resizeStartX: number = 0;
        private resizeStartY: number = 0;
        private resizeStartW: number = 0;
        private resizeStartH: number = 0;
        private resizeStartL: number = 0;
        private resizeDir: 'se' | 'sw' = 'se';
        private _boundMouseMove: ((e: MouseEvent) => void) | null = null;
        private _boundMouseUp: ((e: MouseEvent) => void) | null = null;

        // 도킹 (2026-10-30) — 팝업 창 자체를 오른쪽 가장자리에 붙인다. 두 번째 UI 를 만들지 않고 같은 요소의 위치 스타일만 바꾸므로
        // 대화·스트리밍 중 답변·스크롤이 전환 중에도 그대로다. 보고서 영역을 미는 일은 호스트(ai-assist 등)가 setLayoutListener 로 맡는다.
        private _layout: 'floating' | 'docked' = 'floating';
        private _floatRect: { left: number; top: number; width: number; height: number } | null = null;   // 떠 있을 때의 마지막 사각형
        private _dockWidth: number = 420;
        private _dockBtn: HTMLButtonElement | null = null;
        /** [상세 보기] 옆 패널 (2026-11-13 데이터_코파일럿_대시보드_보기_설계 §13) — 패널 자체는 ChatDetailPanel 이 맡는다.
         *  여기 남는 것은 창의 일이다: 떠 있던 창을 고정했다가 되돌리기, 새 창으로 열기, 창이 닫히거나 떼어질 때 패널 닫기 */
        private _detailPanel: ChatDetailPanel = new ChatDetailPanel({
            text: () => this._t,
            popup: () => this.mPopUpElement,
            dockWidth: () => this._dockWidth,
            close: () => { this._closeDetailPanel(); },
            popout: (key: string) => {
                // AUD/popview.jsp 가 시스템 보고서 방식으로 연다(겉틀 없이 창 전체가 보고서). 열쇠는 VS_ 요청 파라미터 → 전역 파라미터로 간다.
                // 창은 화면에서 쓸 수 있는 크기로 꽉 채워 연다(브라우저 최대화는 스크립트로 못 한다). 보조 모니터면 그 모니터의 왼쪽 위에서 시작한다.
                // 새 창이 열리면 옆 패널은 닫는다(창으로 옮겨 가는 동작)
                let sc: any = window.screen;
                let feat = 'left=' + (sc.availLeft || 0) + ',top=' + (sc.availTop || 0) + ',width=' + sc.availWidth + ',height=' + sc.availHeight
                    + ',toolbar=no,menubar=no,location=no,resizable=yes,scrollbars=yes';
                if (this._openPopupView('aud7.chatDetailView', [{ KEY: 'VS_AI_DETAIL_KEY', VALUE: key }], '', '/AUD/popview.jsp', feat)) { this._closeDetailPanel(); }
            },
            basket: (op: string, fields: any, done: (res: any, err: string) => void) => { this._basketRequest(op, fields, done); },
            basketCount: (n: number) => { this._basketCount = n; },
            notice: (msg: string) => { try { if (this._matrix && typeof this._matrix.iMessage === 'function') { this._matrix.iMessage(msg); } } catch (e: any) { } },
            userCode: () => { try { let u = this._matrix && this._matrix.GetUserInfo ? this._matrix.GetUserInfo() : null; return u ? String(u.UserCode || u.UserId || u.Code || '') : ''; } catch (e: any) { return ''; } }
        });
        /** 바스켓에 담아 둔 개수 (2026-11-20 데이터_코파일럿_바스켓_설계 §7-4) — 0 이면 [+] 메뉴에 「바스켓」 항목을 내지 않는다. setMatrix 때 한 번 받고, 담기 · 지우기 · 목록 응답으로 고친다 */
        private _basketCount: number = 0;
        /** 바스켓 화면 (2026-12-01 데이터_코파일럿_챗_바스켓_연결 §2-2) — 보고서와 대화창을 덮는 화면 전체에 바스켓 보고서(aud7.chatBasket)를 연다.
         *  열려 있는 동안에만 값이 있다: el = 화면을 덮는 자리, prevActive = 열기 전의 활성 뷰어, onResize = 창 크기 듣기, onEsc = 보고서를 불러오지 못했을 때를 위한 Esc 듣기. 여는 곳은 [+] 메뉴(_plusItems), 닫는 곳은 _closeBasket */
        private static readonly BASKET_VIEWER_ID = 'aiChatBasketViewer';
        private _basket: { el: HTMLDivElement; prevActive: string; onResize: () => void; onEsc: (e: KeyboardEvent) => void } | null = null;
        private _detailAutoDocked: boolean = false;   // 떠 있던 창을 이 패널 때문에 고정했는가 — 패널을 닫으면 되돌린다
        /** 입력창 [+] 버튼들(모드별 1개) · 열린 메뉴 · 바깥 클릭 닫기 리스너 (2026-11-03 시안 02) */
        private _plusBtns: HTMLButtonElement[] = [];
        private _menuEl: HTMLDivElement | null = null;
        private _menuCloser: ((e: Event) => void) | null = null;
        /** 첫 질문 직전 CSV 내보내기를 기다리는 중 — 전송 버튼 자리에 점 3개 (시안 02e) */
        private _csvWait: boolean = false;
        /** 초기 화면(.dc-welcome) — 대화가 비어 있을 때만 messagesEl 맨 위에 (2026-11-03 시안 01) */
        private _welcomeEl: HTMLDivElement | null = null;
        private _welcomeSug: { loading: boolean; lines: string[] } = { loading: false, lines: [] };
        /** 액션 실행 중 system 메시지를 카드 행으로 돌리는 싱크 — true 를 돌려주면 메시지를 삼킨다 (2026-11-03 시안 05b) */
        /** Write-Back 점검 결과(.dc-cfm)를 붙일 액션 카드 — 없으면 종전처럼 system 메시지 아래 */
        private _stick: boolean = true;                    // 본문이 바닥에 붙어 있는가 — 위로 올리면 false, 바닥에 닿으면 true
        private _jumpBtn: HTMLButtonElement | null = null; // [맨 아래로] — _stick 이 false 일 때만 보인다
        private _scrollSig: string = '';                   // 마지막으로 본 본문 크기 'scrollHeight/clientHeight' — scroll 리스너가 사용자 스크롤과 레이아웃 변화를 가르는 기준
        private _dockHandle: HTMLDivElement | null = null;
        private _isDockResizing: boolean = false;
        private _dockResizeStartX: number = 0;
        private _dockResizeStartW: number = 0;
        private _dragLastRightGap: number = -1;     // 드래그 중 창 오른쪽 끝과 뷰포트 오른쪽 사이 간격 — 놓을 때 스냅 판정
        private _layoutListener: ((info: ChatLayoutInfo) => void) | null = null;
        private _layoutNotifyTimer: any = null;
        private _dockPush: boolean = true;           // 옵션 DockPush — 도킹 시 뷰어 루트를 민다(기본). false 면 덮기만
        private _pushedViewerEl: HTMLElement | null = null;
        private _pushedViewerStyle: { width: string; right: string } | null = null;
        private _pushResizeTimer: any = null;
        private _boundWinResize: (() => void) | null = null;
        private static readonly DOCK_MIN_WIDTH = 320;
        private static readonly DOCK_SNAP_PX = 10;
        private static readonly LAYOUT_STORAGE_PREFIX = 'aud.chat.layout.';

        // 인라인 차트 렌더러 (CHART 마커 → ECharts) — Create() 에서 생성
        private _chartRenderer: ChatChartRenderer | null = null;
        private _lang: string = resolveLang(null);    // 축 눈금 축약 단위(억/만 vs B/M/K) 선택용

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = (config || {}) as ChatComponentConfig;
            this.theme = this.config.Theme || 'light';
            this._chartRenderer = new ChatChartRenderer();
            {
                // 차트 카드 [Excel 다운로드] → 표와 같은 요청 경로 (2026-10-27)
                let selfX = this;
                this._chartRenderer.onExport = function (tok: string, btn: HTMLButtonElement, status: HTMLElement): void {
                    selfX._doExportRequest(tok, btn, status, selfX._lastUserMessage);
                };
            }
            this.displayMode = this.config.DisplayMode === 'inline' ? 'inline' : 'popup';
            ensureDcCss(rootNodeOf(container));   // 토큰·공통 클래스 — inline 모드와 보고서 위 입력바(Shadow DOM)
            this._dockPush = String((this.config as any).DockPush === undefined ? 'true' : (this.config as any).DockPush) !== 'false';
            let fontSize: number = this.config.FontSize || 14;

            if (typeof marked !== 'undefined') {
                marked.setOptions({ gfm: true, breaks: true });
            }

            if (this.displayMode === 'inline') {
                this._buildInline(fontSize);
            } else {
                this._buildPopupMode(fontSize);
            }
            // 그리드 없이 타 보고서 데이터만 연결된 화면 — OnComponentReady 의 addGrid/setCrossReportCodes/setFindReportScope 가 끝날 때까지 잠시 기다린 뒤
            // 그리드가 하나도 없으면 연결된 보고서 정보로 추천 질문을 만든다 (그리드가 있으면 OnDataBindEnd 경로가 맡는다)
            let self = this;
            this._renderWelcome();
            setTimeout(function () { self._maybeSuggestFromCrossOnly(); }, 1500);
        }

        /** popup 모드: 인라인 입력바 + 토글 → 플로팅 팝업 */
        private _buildPopupMode(fontSize: number): void {
            if (!this.container) return;

            // ═══ 인라인 바 ═══
            this.barEl = document.createElement('div');
            this.barEl.className = 'chat-bar dc-root' + (this.theme === 'dark' ? ' dc-dark' : '');
            this.barEl.style.fontSize = fontSize + 'px';
            let barEl = this.barEl;

            this._buildDcBar('bar', barEl);   // [+][입력][팝업 토글][전송] 알약 (2026-11-03 시안 02)

            this.container.appendChild(barEl);

            // ═══ 팝업 ═══
            this._createPopup(fontSize);   // DC_CSS 는 팝업 호스트의 ShadowRoot 에 들어간다
        }

        /** inline 모드: 컨테이너 내부에 [헤더 + 메시지 + 입력바] 고정 레이아웃 */
        private _buildInline(fontSize: number): void {
            if (!this.container) return;

            let root = document.createElement('div');
            root.className = 'chat-inline dc-root' + (this.theme === 'dark' ? ' dc-dark' : '');
            root.style.fontSize = fontSize + 'px';
            this.barEl = root;  // Dispose/placeholder 갱신 시 참조 (실제 입력바는 아래 inputBar)

            // ── 헤더 ──
            let header = document.createElement('div');
            header.className = 'chat-inline-header';
            let titleSpan = document.createElement('span');
            titleSpan.className = 'chat-inline-title';
            titleSpan.textContent = this._t.title;
            header.appendChild(titleSpan);

            let clearBtn = document.createElement('button');
            clearBtn.className = 'chat-inline-btn dc-hb';
            clearBtn.innerHTML = ChatComponent.SVG_NEW; 
            clearBtn.title = this._t.clearChat;
            clearBtn.addEventListener('click', () => { this.clearChat(); });
            header.appendChild(clearBtn);
            root.appendChild(header);

            // ── 메시지 영역 ──
            this.messagesEl = document.createElement('div');
            this.messagesEl.className = 'chat-messages chat-inline-messages';
            root.appendChild(this.messagesEl);
            this._observeMessagesWidth();

            // ── 면책 메시지 footer ──
            this.disclaimerEl = document.createElement('div');
            this.disclaimerEl.className = 'chat-disclaimer-footer';
            this.disclaimerEl.textContent = this.config.Disclaimer || '';
            if (!this.config.Disclaimer) this.disclaimerEl.style.display = 'none';
            root.appendChild(this.disclaimerEl);

            // ── 입력바 ──
            root.appendChild(this._buildDcBar('inline'));   // 알약 입력창 (2026-11-03 시안 02)
            this.container.appendChild(root);
            this._applyThemeTokens([root]);
        }

        private _createPopup(fontSize: number): void {

            this.mPopUpElement = document.createElement('div');
            this.mPopUpElement.className = 'chat-popup dc-root' + (this.theme === 'dark' ? ' dc-dark' : '');
            // viewport 기준 좌표 사용 — 호스트 페이지의 body{position:relative} 또는
            // transform wrapper로 인한 containing-block 변경에 영향받지 않도록 fixed 사용
            this.mPopUpElement.style.position = 'fixed';
            this.mPopUpElement.style.width = '460px';
            this.mPopUpElement.style.height = '500px';
            this.mPopUpElement.style.boxSizing = 'border-box';
            this.mPopUpElement.style.overflow = 'hidden';
            this.mPopUpElement.style.display = 'none';
            this.mPopUpElement.style.flexDirection = 'column';
            this.mPopUpElement.style.fontSize = fontSize + 'px';
            this.mPopUpElement.style.zIndex = '0';

            // 팝업 클릭 시 AUD 컨트롤 포커스 이동 방지 (헤더/버튼에서만)
            // 메시지 영역은 텍스트 선택/복사를 허용해야 하므로 stopPropagation 하지 않음

            let header: HTMLDivElement = document.createElement('div');
            header.className = 'chat-popup-header';
            header.addEventListener('mousedown', (e: MouseEvent) => { this._startDrag(e); });
            let titleSpan: HTMLSpanElement = document.createElement('span');
            titleSpan.className = 'chat-popup-title';
            titleSpan.textContent = this._t.title;
            header.appendChild(titleSpan);
            let btns: HTMLDivElement = document.createElement('div');
            btns.className = 'chat-popup-btns';
            let clearBtn: HTMLButtonElement = document.createElement('button');
            clearBtn.className = 'chat-popup-btn dc-hb';
            clearBtn.innerHTML = ChatComponent.SVG_NEW; 
            clearBtn.title = this._t.clearChat;
            clearBtn.addEventListener('click', (e: MouseEvent) => { e.stopPropagation(); this.clearChat(); });
            btns.appendChild(clearBtn);
            // 도킹 토글 (2026-10-30) — 떠 있는 창을 오른쪽 가장자리에 붙이거나 되돌린다. 아이콘은 DC_CSS 의 ::before 마스크
            let dockBtn: HTMLButtonElement = document.createElement('button');
            dockBtn.className = 'chat-popup-btn dc-hb';
            dockBtn.innerHTML = ChatComponent.SVG_DOCK;
            dockBtn.title = this._t.dock;
            dockBtn.addEventListener('click', (e: MouseEvent) => { e.stopPropagation(); this.toggleDock(); });
            btns.appendChild(dockBtn);
            this._dockBtn = dockBtn;
            let closeBtn: HTMLButtonElement = document.createElement('button');
            closeBtn.className = 'chat-popup-btn dc-hb';
            closeBtn.innerHTML = ChatComponent.SVG_CLOSE; 
            closeBtn.title = this._t.close;
            closeBtn.addEventListener('click', (e: MouseEvent) => { e.stopPropagation(); this.close(); });
            btns.appendChild(closeBtn);
            header.appendChild(btns);
            this.mPopUpElement.appendChild(header);

            this.messagesEl = document.createElement('div');
            this.messagesEl.className = 'chat-messages';
            this.messagesEl.style.flex = '1';
            this.messagesEl.style.minHeight = '0';
            this.mPopUpElement.appendChild(this.messagesEl);
            this._observeMessagesWidth();

            // 면책 메시지 footer
            this.disclaimerEl = document.createElement('div');
            this.disclaimerEl.className = 'chat-disclaimer-footer';
            this.disclaimerEl.textContent = this.config.Disclaimer || '';
            if (!this.config.Disclaimer) this.disclaimerEl.style.display = 'none';
            this.mPopUpElement.appendChild(this.disclaimerEl);

            // 팝업 내 입력바 — 팝업 ShadowRoot 의 DC_CSS 로 꾸민다 (chatComponent.css 는 스텁)
            this.mPopUpElement.appendChild(this._buildDcBar('popup'));   // 알약 입력창 (2026-11-03 시안 02)

            // 좌/우 하단 양쪽에 리사이즈 핸들 배치
            let resizeDirs: ('se' | 'sw')[] = ['se', 'sw'];
            for (let ri = 0; ri < resizeDirs.length; ri++) {
                let dir = resizeDirs[ri];
                let resizeHandle: HTMLDivElement = document.createElement('div');
                resizeHandle.className = 'chat-resize-handle chat-resize-handle-' + dir;
                resizeHandle.addEventListener('mousedown', (e: MouseEvent) => { this._startResize(e, dir); });
                this.mPopUpElement.appendChild(resizeHandle);
            }
            // 도킹 상태의 왼쪽 가장자리 핸들 — 폭만 조절한다 (모서리 핸들은 도킹 중 CSS 로 숨김)
            let dockHandle: HTMLDivElement = document.createElement('div');
            dockHandle.className = 'chat-dock-handle';
            dockHandle.addEventListener('mousedown', (e: MouseEvent) => { this._startDockResize(e); });
            this.mPopUpElement.appendChild(dockHandle);
            this._dockHandle = dockHandle;

            // 팝업은 document.body 직속 호스트 div 의 Shadow DOM 안에 둔다 (2026-11-04) — 제품 common.css(.istudio-common-viewer h2{display:none},
            // ul/li float:left 등)가 닿지 않게. 호스트는 빈 블록(높이 0)이라 페이지 레이아웃·스태킹은 body 직속 때와 같고,
            // 팝업 자체는 position:fixed 라 좌표도 그대로다. 상속 속성(text-align 등)은 Shadow 경계를 넘어오므로 .chat-popup 규칙에서 리셋한다.
            let host: HTMLDivElement = document.createElement('div');
            host.className = 'chat-popup-host';
            let shadow: any = (host as any).attachShadow ? (host as any).attachShadow({ mode: 'open' }) : null;
            if (shadow) { ensureDcCss(shadow); shadow.appendChild(this.mPopUpElement); }
            else { ensureDcCss(document); host.appendChild(this.mPopUpElement); }   // attachShadow 미지원 브라우저만
            document.body.appendChild(host);
            this._popupHost = host;
            this._applyThemeTokens([this.barEl, this.mPopUpElement]);   // 색 옵션 4개 → 토큰 (라이트만)
            this._loadLayoutPrefs();   // 사용자가 마지막에 둔 레이아웃(도킹 여부·폭·떠 있던 위치) — 다음 open() 이 그대로 쓴다
        }

        Resize(width: number, height: number): void {
            // inline 모드 컨테이너 크기 변경 — 차트 방향(가로/세로) 재평가 포함
            if (this._chartRenderer) { this._chartRenderer.resize(true); }
        }

        Dispose(): void {
            this.cancelStream();
            this._closeDetailPanel();
            this._closeBasket();
            if (this._messagesRO) { try { this._messagesRO.disconnect(); } catch (e: any) { } this._messagesRO = null; }
            if (this._chartRenderer) { this._chartRenderer.disposeAll(); }
            this._removeGlobalListeners();
            this._unbindWinResize();
            if (this._layout === 'docked' && this.isOpen) { this._notifyLayout('closed', true); }   // 호스트가 밀어 둔 보고서 영역을 되돌리게
            this._layoutListener = null; this._dockBtn = null; this._dockHandle = null;
            if (this._popupHost && this._popupHost.parentNode) {
                this._popupHost.parentNode.removeChild(this._popupHost);
            }
            this._popupHost = null;
            if (this.container) { this._clearElement(this.container); }
            this._closePlusMenu(); this._plusBtns = []; this._welcomeEl = null; this._jumpBtn = null;
            this.container = null; this.barEl = null; this.inputEl = null; this.toggleBtn = null;
            this.mPopUpElement = null; this.messagesEl = null; this.disclaimerEl = null; this._popupInputEl = null;
            this.streamingEl = null; this.typingEl = null;
            this.messages = []; this._tableSources = {}; this.onSendCallback = null; this.gridCtl = null; this._grids = []; this._csvPath = '';
            this._extraParams = {}; this._crossSources = {};
        }

        SetData(data: any): void {
            if (!data) return;
            if (typeof data === 'string') { this.dataContext = data; }
            else if (data.context) { this.dataContext = typeof data.context === 'string' ? data.context : JSON.stringify(data.context); }
            else { this.dataContext = JSON.stringify(data); }
        }

        GetValue(): string[] { return [JSON.stringify(this.messages)]; }

        SetValue(values: string[]): void {
            if (values && values.length > 0) {
                try {
                    let parsed: ChatMessage[] = JSON.parse(values[0]);
                    if (Array.isArray(parsed)) { this._restoreMessages(parsed); }
                } catch (e) { }
            }
        }

        ApplyDataSource(ds: DataSet): void { }

        Serialize(target: any): void {
            // 대화 이력은 세션 간 유지하지 않음 (보고서 새로고침 시 초기화)
        }

        Deserialize(source: any): void {
            // 대화 이력은 세션 간 유지하지 않음 (보고서 새로고침 시 초기화)
            this._grids = [];
        }

        // ═══════════════════════════════════════
        //  Public API
        // ═══════════════════════════════════════

        toggle(): void {
            if (this.displayMode === 'inline') return;  // inline 모드: 팝업 없음
            if (this.isOpen) { this.close(); } else { this.open(); }
        }

        /** 팝업이 열려 있는지 (inline 모드는 항상 false) */
        isOpened(): boolean { return this.isOpen; }

        /** 표시 방식 ('popup' | 'inline') */
        getDisplayMode(): string { return this.displayMode; }

        /** 현재 질문 대상 그리드 (DataGrid/OlapGrid 객체, 없으면 null) */
        getActiveGrid(): any { return this.gridCtl; }

        /**
         * 팝업 열기
         * @param anchor 기준 요소 또는 viewport 사각형. 생략하면 컴포넌트 컨트롤(입력바) 위치를 기준으로 위/아래에 띄운다.
         *               지정하면(예: 그리드 Element) 그 요소의 오른쪽에, 공간이 없으면 왼쪽에, 그것도 없으면 요소 위에 겹쳐 띄운다.
         *               컨트롤이 숨김 상태이거나 문서 밖(헤드리스)에서 쓸 때 사용한다.
         */
        open(anchor?: HTMLElement | IAnchorRect): void {
            if (this.displayMode === 'inline') return;  // inline 모드: 팝업 없음
            if (!this.mPopUpElement || !this.container) return;

            if (this._layout === 'docked') {
                // 마지막 레이아웃이 도킹이면 앵커 위치 계산 없이 오른쪽 가장자리에 그대로 연다
                this._applyDockedStyle();
                this.mPopUpElement.style.zIndex = '10000';
                this.mPopUpElement.style.display = 'flex';
                this.isOpen = true;
                this._prefetchCsv();
                if (this.barEl) { this.barEl.style.display = 'none'; }
                if (this.toggleBtn) { this.toggleBtn.classList.add('chat-bar-toggle-active'); }
                this._bindWinResize();
                this._notifyLayout('docked', true);
                this._scrollToBottom();
                if (this._popupInputEl) { this._popupInputEl.focus(); }
                return;
            }

            // 먼저 표시 — measure를 위해 display:flex 활성화 (off-screen에 임시 배치)
            this.mPopUpElement.style.left = '-9999px';
            this.mPopUpElement.style.top = '-9999px';
            this.mPopUpElement.style.zIndex = '10000';
            this.mPopUpElement.style.display = 'flex';
            this._prefetchCsv();   // 팝업을 열었다 = 질문 의도 → CSV 선행 내보내기

            let popW = this.mPopUpElement.offsetWidth || 460;
            let popH = this.mPopUpElement.offsetHeight || 500;
            let vw = document.documentElement.clientWidth || window.innerWidth;
            let vh = document.documentElement.clientHeight || window.innerHeight;
            const GAP = 4;
            const MARGIN = 4;
            let left: number;
            let top: number;

            if (anchor) {
                // ── 앵커 기준: 오른쪽 → 왼쪽 → 겹침 순으로 배치 ──
                let aRect: IAnchorRect = (anchor as HTMLElement).getBoundingClientRect
                    ? (anchor as HTMLElement).getBoundingClientRect()
                    : (anchor as IAnchorRect);
                top = aRect.top;
                if (aRect.right + GAP + popW + MARGIN <= vw) {
                    left = aRect.right + GAP;
                } else if (aRect.left - GAP - popW >= MARGIN) {
                    left = aRect.left - GAP - popW;
                } else {
                    left = aRect.right - popW - GAP;
                    top = aRect.top + GAP;
                }
            } else {
                // ── 기본: 컨트롤(입력바) 기준으로 위/아래 ──
                let hostEl: any = this.container;
                while (hostEl && hostEl.getRootNode && hostEl.getRootNode() instanceof ShadowRoot) {
                    hostEl = (hostEl.getRootNode() as ShadowRoot).host;
                }
                let barRect = (hostEl || this.container).getBoundingClientRect();

                // 좌측 정렬: 입력바 우측 끝에 팝업 우측을 맞춤
                left = barRect.right - popW;

                // 상·하 여유 공간 비교 후 더 넓은 쪽으로 배치
                let spaceAbove = barRect.top - MARGIN;
                let spaceBelow = vh - barRect.bottom - MARGIN;
                if (spaceAbove >= popH + GAP) {
                    // 위쪽에 충분히 들어감 — 위에 띄움
                    top = barRect.top - popH - GAP;
                } else if (spaceBelow >= popH + GAP) {
                    // 아래쪽에 충분히 들어감 — 아래에 띄움
                    top = barRect.bottom + GAP;
                } else if (spaceAbove >= spaceBelow) {
                    // 양쪽 다 부족하지만 위가 더 넓음
                    top = barRect.top - popH - GAP;
                } else {
                    // 양쪽 다 부족하지만 아래가 더 넓음
                    top = barRect.bottom + GAP;
                }
            }

            // viewport 기준 clamp (팝업이 viewport보다 큰 경우엔 좌상단 고정)
            left = Math.max(MARGIN, Math.min(vw - popW - MARGIN, left));
            top = Math.max(MARGIN, Math.min(vh - popH - MARGIN, top));
            if (left < MARGIN) left = MARGIN;
            if (top < MARGIN) top = MARGIN;

            this.mPopUpElement.style.left = left + 'px';
            this.mPopUpElement.style.top = top + 'px';
            this.isOpen = true;
            // 컨테이너 바 숨기기
            if (this.barEl) { this.barEl.style.display = 'none'; }
            if (this.toggleBtn) { this.toggleBtn.classList.add('chat-bar-toggle-active'); }
            this._scrollToBottom();
            if (this._popupInputEl) { this._popupInputEl.focus(); }
        }

        close(): void {
            if (this.displayMode === 'inline') return;  // inline 모드: 팝업 없음
            if (!this.mPopUpElement) return;
            this._closeDetailPanel();
            this.mPopUpElement.style.display = 'none';
            this.mPopUpElement.style.zIndex = '0';
            this.isOpen = false;
            if (this._layout === 'docked') { this._notifyLayout('closed', true); }   // 도킹 상태는 유지, 공간만 돌려준다
            // 컨테이너 바 복원
            if (this.barEl) { this.barEl.style.display = ''; }
            if (this.toggleBtn) { this.toggleBtn.classList.remove('chat-bar-toggle-active'); }
        }

        /** 그리드 등록 + OnClick/OnDataBindEnd 자동 바인딩 (이름 또는 객체) */
        addGrid(gridNameOrObj: any): void {
            if (!gridNameOrObj) return;
            // 중복 등록 방지
            for (let i = 0; i < this._grids.length; i++) {
                if (this._grids[i] === gridNameOrObj) return;
            }
            this._grids.push(gridNameOrObj);
            this._renderWelcome();
            let self = this;
            // OnClick — 클릭하면 해당 그리드로 자동 전환 (같은 그리드 재클릭 무시)
            gridNameOrObj.OnClick = function(sender: any, args: any) {
                if (self.gridCtl === gridNameOrObj) return;
                self._switchToGrid(gridNameOrObj);
            };
            // OnDataBindEnd — 데이터 바인딩 완료 시
            gridNameOrObj.OnDataBindEnd = function(sender: any, args: any) {
                if (self.gridCtl !== gridNameOrObj) return;

                let name = gridNameOrObj.Description || gridNameOrObj.Name || '';
                // let type = gridNameOrObj.Type === 'OlapGrid' ? self._t.pivot : self._t.grid;
                // let isFirst = (self.messages.length === 0);

                // 진행 중 스트리밍만 취소, 대화 내용은 유지
                self.cancelStream();
                // ★ 캐시 무효화 — 다음 질문 시 새 CSV 로 재추출하도록
                //   (그리드가 재조회되면 OLAP 결과가 바뀌므로 이전 csvPath/metaInfo 사용 금지)
                self.dataContext = '';
                self._csvPath = '';
                self._metaInfo = '';

                // let placeholder = "'" + name + "' " + type + self._t.placeholderGrid;
                // if (self.inputEl) { self.inputEl.placeholder = placeholder; }
                // if (self._popupInputEl) { self._popupInputEl.placeholder = placeholder; }
                // if (isFirst) {
                //     self.appendMessage("system", "[" + name + "] " + type + self._t.selected);
                // }
                self._loadMetaFieldInfo(gridNameOrObj);

                // 데이터 세대 증가 — 진행 중이던 내보내기 결과는 이 시점 이후 무효 (2026-10-20 지연 내보내기)
                self._dataGen++;
                self._exportPromise = null; self._exportGrid = null;

                let gridKey = gridNameOrObj.Name || '';
                let isFirstBind = !self._suggestedGrids[gridKey];

                if (isFirstBind) {
                    // 첫 바인딩 — 추천 질문은 그리드당 최초 1회만 (재조회·전환에서는 다시 만들지 않는다, 2026-10-24 사용자 지시).
                    // 데이터가 비어 있으면(빈 조회) 표식을 남기지 않아 데이터가 처음 들어오는 바인딩에서 만든다.
                    self._trySuggestOnce(gridNameOrObj, name);
                    // 첫 바인딩의 CSV 내보내기는 질문 의도가 보일 때(_prefetchCsv) 또는 질문 전송 때(_exportCSVThenStream) 한다 —
                    // 질문 없이 끝나는 조회마다 내보내기(중간값 6.5초)를 내던 비용을 없앤다.
                } else {
                    // 재조회 감지 — 대화가 이어지는 중에 데이터가 바뀌었다. 추천은 다시 만들지 않고,
                    //  (1) 새 데이터의 CSV 를 지금 만들어 두어 다음 질문이 내보내기를 기다리지 않게 하고,
                    //  (2) 사용자에게 "데이터가 변경되었고 이후 답은 변경된 데이터 기준" 임을 알리고,
                    //  (3) 다음 요청에 dataRefreshed 표식을 실어 서버가 모델에게 이전 답의 숫자는 옛 데이터임을 알리게 한다 (2026-10-24).
                    self.appendMessage("system", "[" + name + "]" + self._t.dataRefreshed);
                    self._dataRefreshedPending = true;
                    try { self._ensureCsvExport(); } catch (e: any) { }
                }
            };
            // OnCalculateWriteBackEnd — Write-Back 계산(셀 편집/규칙 편집) 후 OLAP 값이 바뀌지만 OnDataBindEnd는
            // 발생하지 않는다(CalculateForWriteBack 은 화면 모델만 갱신). 이전 CSV/컨텍스트를 그대로 쓰면 LLM 이
            // 수정 전 데이터로 답하므로 여기서 무효화한다. 다음 질문 시 _csvPath 가 비어 있으면 재추출된다(지연 재요청).
            // (OlapGrid 이벤트 setter 는 EventList 에 누적(AddEvent)하므로 보고서 스크립트의 기존 핸들러를 덮어쓰지 않는다.)
            if (gridNameOrObj.Type === 'OlapGrid') {
                gridNameOrObj.OnCalculateWriteBackEnd = function (sender: any, args: any) {
                    if (self.gridCtl !== gridNameOrObj) return;
                    self.dataContext = '';
                    self._csvPath = '';
                    self._metaInfo = '';
                };
            }
            // 첫 번째 등록 시 기본 활성화
            if (this._grids.length === 1) {
                this.gridCtl = gridNameOrObj;
            }
            // 등록 시점에 이미 조회된 그리드가 활성이면 지금 추천한다 — 동적 생성 경로(customscript.jsp 의 ai-assist, 연관 보고서 열기)는 조회가 끝난 뒤에
            // 컴포넌트를 만들어 붙이므로 OnDataBindEnd 가 다시 오지 않고, 추천이 사용자가 나중에 재조회할 때야 나왔다 (2026-10-24 사용자 지적).
            // 데이터가 비어 있으면 아무 것도 하지 않는다(첫 바인딩 때 만든다).
            if (this.gridCtl === gridNameOrObj) {
                let bound = false;
                try { bound = this._extractTopRows(gridNameOrObj, 1).length > 0; } catch (e: any) { bound = false; }
                if (bound) {
                    this._loadMetaFieldInfo(gridNameOrObj);
                    this._trySuggestOnce(gridNameOrObj, gridNameOrObj.Description || gridNameOrObj.Name || '');
                }
            }

            //     let label = gridNameOrObj.Description || gridNameOrObj.Name || '';
            //     let type = gridNameOrObj.Type === 'OlapGrid' ? self._t.pivot : self._t.grid;
            //     let placeholder = "'" + label + "' " + type + this._t.placeholderGrid;
            //     if (this.inputEl) { this.inputEl.placeholder = placeholder; }
            //     if (this._popupInputEl) { this._popupInputEl.placeholder = placeholder; }
            // }
        }

        /** 현재 활성 그리드 직접 설정 (이벤트 바인딩 없이) */
        setGrid(gridNameOrObj: any): void {
           this.gridCtl = gridNameOrObj;
           this._renderWelcome();
        }

        /** 차트 컴포넌트 등록 — Grid/OlapGrid 와 독립.
         *  controlChart 액션의 타겟 + 데이터를 서버 _TEMP_/ 에 CSV 로 업로드해 queryUploadData 도구로 조회 가능.
         *  chart.OnDataBindEnd 에 자동 바인딩 — 데이터 변경 시(hash 변경 시) 자동 재업로드. */
        setChart(chartNameOrObj: any): void {
            let self = this;
            this.chartCtl = chartNameOrObj;
            this._renderWelcome();
            if (!chartNameOrObj) return;
            // OnDataBindEnd 바인딩 — 기존 핸들러 보존 후 chain
            try {
                let prevHandler = chartNameOrObj.OnDataBindEnd;
                chartNameOrObj.OnDataBindEnd = function (cht: any, args: any) {
                    try { if (typeof prevHandler === 'function') prevHandler(cht, args); } catch (e: any) { }
                    self._uploadControlData(cht);
                };
            } catch (e: any) { try { console.warn('[chat] setChart OnDataBindEnd bind failed:', e && e.message); } catch (x: any) { } }
            // 첫 등록 시 이미 데이터가 있으면 즉시 1회 업로드
            try { this._uploadControlData(chartNameOrObj); } catch (e: any) { }
        }

        /** 컨트롤 데이터를 추출 → hash 비교 → 변경 시 DataUploadHandler 호출 → path 캐시.
         *  같은 hash 면 네트워크 호출 스킵. */
        private _uploadControlData(ctl: any): void {
            if (!ctl) return;
            let tableName: string = ctl.Name || '';
            if (!tableName) return;
            let payload = this._extractChartData(ctl);
            if (!payload) return;
            // payload 는 {rowCount, sampled, columns, rows} 객체 — rows 만 업로드
            let parsed: any;
            try { parsed = JSON.parse(payload); } catch (e: any) { return; }
            if (!parsed || !Array.isArray(parsed.rows) || parsed.rows.length === 0) return;
            let rowsJson: string = JSON.stringify(parsed.rows);
            let hash: string = this._fastHash(rowsJson);
            let cached = this._uploadPaths[tableName];
            if (cached && cached.hash === hash) {
                // 동일 데이터 — 업로드 스킵
                return;
            }
            let self = this;
            let servletUrl: string = (this._matrix ? this._matrix.GetGlobalConfig().MATRIX_DATASET_MAF : (AUD as any).GlobalConfig.MATRIX_DATASET_MAF);
            let formData = new FormData();
            formData.append("_WORK_TYPE_", "STREAM");
            formData.append("#CLASS_NAME#", "DataUploadHandler");
            formData.append("tableName", tableName);
            formData.append("data", rowsJson);
            fetch(servletUrl, { method: "POST", credentials: "include", body: formData })
                .then(function (response: any) { return response.text(); })
                .then(function (text: string) {
                    // SSE 응답 → "data: {json}\n\n data: [DONE]\n\n" 형식. 첫 data 라인 파싱.
                    let lines = String(text).split("\n");
                    for (let i = 0; i < lines.length; i++) {
                        let line = lines[i];
                        if (line.indexOf("data: ") !== 0) continue;
                        let body = line.substring(6).trim();
                        if (!body || body === "[DONE]") continue;
                        try {
                            let resp = JSON.parse(body);
                            if (resp && resp.success && resp.path) {
                                self._uploadPaths[tableName] = { path: resp.path, hash: hash };
                            }
                        } catch (e: any) { }
                        break;
                    }
                })
                .catch(function (err: any) {
                    try { console.warn('[chat] uploadControlData failed:', err && err.message); } catch (x: any) { }
                });
        }

        /** 빠른 hash (DJB2) — 변경 감지용. 32비트 부호 없는 hex. */
        private _fastHash(s: string): string {
            let h = 5381;
            for (let i = 0; i < s.length; i++) {
                h = (((h << 5) + h) + s.charCodeAt(i)) | 0;
            }
            return (h >>> 0).toString(16);
        }

        /** 그리드 전환: 대화 초기화 + 새 그리드 바인딩 + 안내 메시지 */
        switchGrid(gridNameOrObj: any): void { 
            this._switchToGrid(gridNameOrObj);
        }

        /** 내부: 그리드 전환 */
        private _switchToGrid(ctl: any): void {
            if (!ctl) return;
            if (ctl === this.gridCtl) return;   // 이미 활성인 그리드 — 대화 초기화도, 추천 재생성도 하지 않는다 (2026-10-24)
            this.cancelStream();
            this.clearChat();
            this.gridCtl = ctl;
            this._renderWelcome();
            this.dataContext = '';
            this._csvPath = '';
            this._metaInfo = '';
            let label = ctl.Description || ctl.Name || '';
            let type = ctl.Type === 'OlapGrid' ? this._t.pivot : this._t.grid;
            let placeholder = "'" + label + "' " + type + this._t.placeholderGrid;
            if (this.inputEl) { this.inputEl.placeholder = placeholder; }
            if (this._popupInputEl) { this._popupInputEl.placeholder = placeholder; }
            this.appendMessage("system", "[" + label + "] " + type + this._t.selected);

            // 메타 필드 정보 조회 (비동기)
            this._loadMetaFieldInfo(ctl);

            // 전환도 데이터 세대 변경 — 진행 중이던 내보내기 결과는 버린다 (2026-10-20 지연 내보내기)
            this._dataGen++;
            this._exportPromise = null; this._exportGrid = null;
            // 추천 질문 — 그리드별 1회, 상위 50행 업로드로 (CSV 내보내기는 질문 의도·전송 때). 데이터가 아직 없으면 첫 바인딩 때 만든다
            this._trySuggestOnce(ctl, label);
        }

        /** 추천 질문을 그리드당 최초 1회만 만든다. 옵션이 꺼져 있으면 표식만 남기고, 그리드에 데이터가 없으면 표식을 남기지 않아
         *  데이터가 처음 들어오는 OnDataBindEnd 에서 만든다 (전환·등록 시점이 조회 전인 경우를 위해, 2026-10-24). */
        private _trySuggestOnce(ctl: any, label: string): void {
            let key = (ctl && ctl.Name) || '';
            if (this._suggestedGrids[key]) return;
            if (!this._isSuggestionsEnabled()) { this._suggestedGrids[key] = true; return; }
            let rows: any[] = [];
            try { rows = this._extractTopRows(ctl, 1); } catch (e: any) { rows = []; }
            if (rows.length === 0) return;   // 아직 조회 전 — 표식 없이 돌아가 첫 바인딩에서 다시 시도
            this._suggestedGrids[key] = true;
            this._welcomeSuggestLoading();
            this._prepareSuggestionsFromSample(ctl, label);
        }

        /** 그리드가 하나도 등록되지 않았고 타 보고서 데이터 참조(ALL|IN)가 켜져 있으면, 연결된 보고서의 데이터 정보로 추천 질문을 만든다.
         *  화면 데이터 업로드 없이 LLMSuggestStream 을 csvPath 없이 부른다 (서버가 카탈로그만으로 질문을 만든다). 컴포넌트당 1회.
         *  Create 1.5초 후와 setCrossReportCodes/setFindReportScope 호출 때 시도한다 — 그리드가 있으면 아무 것도 하지 않는다. */
        private _maybeSuggestFromCrossOnly(): void {
            try {
                if (this._crossOnlySuggested) return;
                if (!this._isSuggestionsEnabled()) return;
                if (this._grids.length > 0 || this.gridCtl) return;
                let s = this._crossSetting();
                if (!s.enabled) return;
                this._crossOnlySuggested = true;
                this._welcomeSuggestLoading();
                this._requestLLMSuggestions('', this._resolveReportName(), null, false);
            } catch (e: any) {
                try { console.warn('[chat] cross-only suggestions skipped:', e); } catch (x: any) { }
            }
        }

        /** 현재 보고서 이름 (ALL 모드 선검색어·추천 라벨용). 못 찾으면 ''. */
        private _resolveReportName(): string {
            let pick = function (info: any): string {
                if (!info) return '';
                return info.NAME || info.Name || info.ReportName || info.REPORT_NAME || info.Title || '';
            };
            let m: any = this._matrix;
            try {
                if (m && typeof m.GetReportInfo === 'function') { let n = pick(m.GetReportInfo()); if (n) return String(n); }
                if (m && m.ReportInfo) { let n = pick(m.ReportInfo); if (n) return String(n); }
                let viewer: any = (m && typeof m.getViewer === 'function') ? m.getViewer() : null;
                if (viewer && typeof viewer.GetReportInfo === 'function') { let n = pick(viewer.GetReportInfo()); if (n) return String(n); }
                if (viewer && viewer.Document && viewer.Document.ReportInfo) { let n = pick(viewer.Document.ReportInfo); if (n) return String(n); }
            } catch (e: any) { }
            return '';
        }

        /** 추천 질문 옵션 활성 여부. 기본 true.
         *  manifest options 에서 EnableSuggestions: 'false' 또는 boolean false 로 비활성화 가능. */
        private _isSuggestionsEnabled(): boolean {
            let v: any = this.config.EnableSuggestions;
            if (v === undefined || v === null) return true;
            if (v === false || v === 'false' || v === 0 || v === '0' || v === 'no' || v === 'off') return false;
            return true;
        }

        // ═══════════════════════════════════════
        //  R2: 분석 보고서 (LLMHtmlReportStream)
        // ═══════════════════════════════════════

        /** 보고서 버튼 클릭 — 활성 그리드 + 업로드된 컨트롤(차트) 데이터를 모아 보고서 핸들러 호출. */
        private _handleReport(): void {
            if (this.isStreaming) return;
            let self = this;
            let input = (this.isOpen && this._popupInputEl) ? this._popupInputEl : this.inputEl;
            let instruction: string = input && input.value ? input.value.trim() : '';
            if (!instruction) instruction = this._t.reportPromptDefault || 'Analyze the current data into a report.';

            this._collectReportPaths(function (paths: any[]) {
                if (!paths || paths.length === 0) {
                    self.appendMessage('system', self._t.reportNoData || 'No data to report.');
                    return;
                }
                if (input) { input.value = ''; self._fitInput(input); }
                self.appendMessage('user', instruction);
                self.appendMessage('assistant', '');   // 스트리밍 버블 시작
                self._doReportRequest(instruction, paths);
            });
        }

        /** 보고서 대상 데이터 경로 수집 — 활성 그리드의 CSV(캐시 우선, 없으면 공용 내보내기) + _uploadPaths(차트 등).
         *  종전엔 캐시가 있어도 매번 새로 내보내고 6초 안에 안 끝나면 캐시로 폴백했다 — 2.4M 행 화면에서 보고서 요청마다 6초를 기다린 뒤 결국 캐시를 썼고,
         *  작은 화면에서는 같은 데이터를 두 번 내보냈다 (2026-10-29 실로그 00:13:32 ROUTE → 00:13:38 START). 챗 답변과 같은 CSV 를 쓰는 것이 맞다 —
         *  재조회·Write-Back 때 _csvPath 가 비워지므로(데이터 세대) 캐시가 옛 데이터일 일은 없다. */
        private _collectReportPaths(cb: (paths: any[]) => void): void {
            let paths: any[] = [];
            for (let k in this._uploadPaths) {
                if (this._uploadPaths.hasOwnProperty(k) && this._uploadPaths[k] && this._uploadPaths[k].path) {
                    paths.push({ name: k, path: this._uploadPaths[k].path });
                }
            }
            let ctl = this.gridCtl;
            if (!ctl) { cb(paths); return; }
            let gridName: string = ctl.Name || 'data';
            let gen = this._dataGen;
            let self = this;
            this._ensureCsvExport().then(function (p: string) {
                if (self.gridCtl !== ctl || self._dataGen !== gen) { cb([]); return; }   // 기다리는 동안 그리드가 바뀌었다 — 이 요청은 버린다
                if (p) { paths.unshift({ name: gridName, path: p }); }
                cb(paths);
            });
        }

        /** LLMHtmlReportStream 호출 — SSE 수신 규약은 _doStreamRequest 와 동일. */
        private _doReportRequest(userMessage: string, dataPaths: any[]): void {
            let self = this;
            this._abortCtl = new AbortController();
            let signal = this._abortCtl.signal;

            let servletUrl: string = (AUD as any).GlobalConfig.MATRIX_DATASET_MAF;
            let formData = new FormData();
            formData.append("_WORK_TYPE_", "STREAM");
            formData.append("#CLASS_NAME#", "LLMHtmlReportStream");
            this._cancelKey = "chat_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 10);
            formData.append("hashcode", this._cancelKey);
            if (this.config.LLMConfigFile) { formData.append("llmConfigFile", this.config.LLMConfigFile); }
            formData.append("llmName", this.config.LLMName || '');
            formData.append("userMessage", userMessage);
            formData.append("dataPaths", JSON.stringify(dataPaths));
            formData.append("template", this.config.ReportTemplate || 'executive');
            // chatComponent 는 다운로드 버튼(Matrix.DownloadFile)만 사용 — 수 MB htmlB64 동봉 불필요
            formData.append("inlineHtml", "0");

            let accumulated = "";
            let buffer = "";    // 청크 경계에서 잘린 미완성 줄 보관 — 다음 청크 앞에 이어붙인다
            fetch(servletUrl, {
                method: "POST",
                credentials: "include",
                body: formData,
                signal: signal
            }).then(function (response: any) {
                if (!response.ok) {
                    self.updateStreamingMessage(self._buildHttpErrorMessage(response.status));
                    self.finishStream();
                    self._abortCtl = null;
                    return;
                }
                let reader = response.body.getReader();
                let decoder = new TextDecoder();

                /** SSE 한 줄 처리. [DONE] 을 만나면 true 반환(스트림 종료 신호). */
                function handleLine(line: string): boolean {
                    if (line.indexOf("data: ") !== 0) return false;
                    let data = line.substring(6);
                    if (data.trim() === "[DONE]") return true;
                    data = data.replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\\\/g, "\\");
                    if (data.indexOf("{\"message\":") === 0 || data.indexOf("{\"code\":") === 0) {
                        try {
                            let errObj = JSON.parse(data);
                            accumulated += "\n\n**오류:** " + self._mapServerError(errObj);
                        } catch (e: any) { accumulated += data; }
                    } else {
                        accumulated += data;
                    }
                    self.updateStreamingMessage(accumulated);
                    return false;
                }

                function read(): void {
                    reader.read().then(function (result: any) {
                        if (result.done) {
                            // 잔여 멀티바이트 flush + 개행 없이 끝난 마지막 줄 처리
                            buffer += decoder.decode();
                            if (buffer.length > 0) { handleLine(buffer); buffer = ""; }
                            self.finishStream(); self._abortCtl = null; return;
                        }
                        // 이전 청크의 미완성 줄에 이어붙인 뒤 개행 단위로 분리.
                        //   read() 는 SSE 라인이 아니라 임의의 네트워크 패킷 단위로 끊기므로,
                        //   마지막 조각은 아직 완결되지 않았다고 보고 다음 청크까지 보류한다.
                        //   (2026-09-16 실측 CK810F9F: 보류하지 않아 1.5MB REPORT_FILE 마커 라인이
                        //   패킷 경계에서 잘려 앞조각만 원문 노출되고 뒷조각은 통째로 유실됨)
                        buffer += decoder.decode(result.value, { stream: true });
                        let lines: string[] = buffer.split("\n");
                        buffer = lines.pop() || "";
                        for (let i = 0; i < lines.length; i++) {
                            if (handleLine(lines[i])) { self.finishStream(); self._abortCtl = null; return; }
                        }
                        read();
                    })["catch"](function (err: any) {
                        if (err.name === 'AbortError') return;
                        self.updateStreamingMessage(accumulated + "\n\n**연결 오류:** " + err.message);
                        self.finishStream();
                        self._abortCtl = null;
                    });
                }
                read();
            })["catch"](function (err: any) {
                if (err.name === 'AbortError') return;
                self.updateStreamingMessage("**연결 실패:** " + err.message);
                self.finishStream();
                self._abortCtl = null;
            });
        }

        /** 서버 <!--REPORT_FILE:{folder,file,saveName,title}--> 마커 → 다운로드 버튼 렌더. */
        private _processReportFiles(): void {
            if (!this.messagesEl) return;
            let last = this.messages[this.messages.length - 1];
            if (!last || last.role !== 'assistant') return;

            // updateStreamingMessage 가 저장 전에 캡처해 둔 것을 우선 소비 (content 에는 마커가 이미 없음).
            // content 스캔은 캡처를 거치지 않은 경로(직접 appendMessage 등)를 위한 폴백.
            let reports: any[] = this._pendingReports;
            this._pendingReports = [];
            if (reports.length === 0) {
                let pattern = /<!--REPORT_FILE:([\s\S]*?)-->/g;
                let match: RegExpExecArray | null;
                while ((match = pattern.exec(last.content)) !== null) {
                    try {
                        let r = JSON.parse(match[1]);
                        if (r && r.file) { reports.push(r); }
                    } catch (e: any) {
                        try { console.warn('[chat] REPORT_FILE marker parse failed:', String(match[1]).substring(0, 200)); } catch (x: any) { }
                    }
                }
            }
            if (reports.length === 0) return;

            // 본문에서 마커 제거 + 마지막 assistant 버블 재렌더
            last.content = last.content.replace(/<!--REPORT_FILE:[\s\S]*?-->/g, '').trim();
            let msgs = this.messagesEl.querySelectorAll('.chat-msg-assistant');
            let lastWrapper = msgs.length > 0 ? msgs[msgs.length - 1] : null;
            if (lastWrapper) {
                let lastBubble = lastWrapper.querySelector('.chat-bubble-assistant');
                if (lastBubble) { this._renderMarkdownInto(lastBubble as HTMLElement, last.content); }
            }
            if (!lastWrapper) return;

            let self = this;
            let btnContainer = document.createElement('div');
            btnContainer.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;';
            for (let i = 0; i < reports.length; i++) {
                let btn = document.createElement('button');
                btn.style.cssText = 'padding:4px 10px;border:1px solid #18181B;border-radius:6px;background:#FFFFFF;color:#18181B;font-size:0.85em;font-weight:600;cursor:pointer;transition:background 0.15s;';
                btn.appendChild(this._icon('chart'));
                btn.appendChild(document.createTextNode((this._t.reportDownload || 'Download report')
                    + (reports[i].title ? ' — ' + String(reports[i].title) : '')));
                btn.addEventListener('mouseover', function () { btn.style.background = '#EFEFF1'; });
                btn.addEventListener('mouseout', function () { btn.style.background = '#FFFFFF'; });
                (function (r: any) {
                    btn.addEventListener('click', function () { self._downloadReport(r); });
                })(reports[i]);
                btnContainer.appendChild(btn);
                // 사용자 정의 액션 버튼 — 보고서 스크립트가 addReportAction 으로 등록한 것 (메일 발송 등). 등록 순서대로, 다운로드 오른쪽.
                for (let a = 0; a < this._reportActions.length; a++) {
                    btnContainer.appendChild(this._buildReportActionButton(this._reportActions[a], reports[i]));
                }
            }
            lastWrapper.appendChild(btnContainer);
        }

        /**
         * 분석 보고서 결과 버튼에 사용자 정의 액션을 추가한다 (보고서 스크립트에서 호출, 2026-10-22).
         * 같은 라벨로 다시 등록하면 교체한다. 라벨은 그대로 표시한다 — 다국어는 호출하는 쪽이 고른다.
         * 핸들러는 {@link ChatReportInfo} 를 받는다: folder/file 은 REPORT_PATH 기준 상대 경로라 서버 스크립트에 그대로 넘겨 파일을 읽을 수 있다.
         * Promise 를 돌려주면 끝날 때까지 버튼이 비활성화된다. 예외는 콘솔 경고 + 시스템 메시지로만 알리고 채팅은 계속 동작한다.
         */
        addReportAction(label: string, handler: (report: ChatReportInfo) => any): void {
            let name = String(label || '').trim();
            if (!name || typeof handler !== 'function') { try { console.warn('[chat] addReportAction: label and handler are required'); } catch (x: any) { } return; }
            for (let i = 0; i < this._reportActions.length; i++) {
                if (this._reportActions[i].label === name) { this._reportActions[i].handler = handler; return; }
            }
            this._reportActions.push({ label: name, handler: handler });
        }
        /** addReportAction 의 별칭 — 보고서 스크립트에서 chat.addEvent("메일 발송", function (report) { … }) 꼴로 쓴다. */
        addEvent(label: string, handler: (report: ChatReportInfo) => any): void { this.addReportAction(label, handler); }
        /** 등록한 액션 제거. 라벨을 비우면 전부 */
        removeReportAction(label?: string): void {
            if (!label) { this._reportActions = []; return; }
            let name = String(label).trim();
            this._reportActions = this._reportActions.filter(function (a) { return a.label !== name; });
        }

        private _buildReportActionButton(action: { label: string; handler: (report: ChatReportInfo) => any }, r: any): HTMLButtonElement {
            let self = this;
            let btn = document.createElement('button');
            btn.style.cssText = 'padding:4px 10px;border:1px solid #D4D4D8;border-radius:6px;background:#FFFFFF;color:#27272A;font-size:0.85em;font-weight:600;cursor:pointer;transition:background 0.15s;';
            btn.textContent = action.label;
            btn.addEventListener('mouseover', function () { if (!btn.disabled) btn.style.background = '#F4F4F5'; });
            btn.addEventListener('mouseout', function () { btn.style.background = '#FFFFFF'; });
            btn.addEventListener('click', function () {
                if (btn.disabled) return;
                let folder = String(r.folder || ''), file = String(r.file || '');
                let info: ChatReportInfo = {
                    folder: folder, file: file, path: folder + file,
                    saveName: String(r.saveName || file), title: String(r.title || ''), template: String(r.template || '')
                };
                let done = function () { btn.disabled = false; btn.style.opacity = ''; };
                try {
                    let ret: any = action.handler(info);
                    if (ret && typeof ret.then === 'function') {
                        btn.disabled = true; btn.style.opacity = '0.6';
                        ret.then(done, function (err: any) {
                            done();
                            try { console.warn('[chat] report action "' + action.label + '" failed:', err); } catch (x: any) { }
                            self.appendMessage('system', action.label + ': ' + ((err && err.message) ? String(err.message) : String(err)));
                        });
                    }
                } catch (e: any) {
                    done();
                    try { console.warn('[chat] report action "' + action.label + '" failed:', e); } catch (x: any) { }
                    self.appendMessage('system', action.label + ': ' + ((e && e.message) ? String(e.message) : String(e)));
                }
            });
            return btn;
        }

        // ─── 답변 표·차트 [Excel 다운로드] (2026-10-27 데이터_코파일럿_표_Excel_다운로드_설계 §3.5) ───

        /** 표 아래 툴바 — [Excel 다운로드] · [상세 보기] 버튼 + 상태 글. 토큰은 _tableSources 에서만 읽고 해석하지 않는다.
         *  2026-11-03 시안 04 는 이 줄을 뺐지만 삭제 확정 전이라 둘 다 유지한다(2026-11-11 사용자 결정) — 모양만 고스트 버튼(.dc-gh). */
        private _buildTableTools(id: string, src: { tok: string; shown: number; question: string; detail?: boolean }): HTMLElement {
            let self = this;
            let bar = document.createElement('div');
            bar.className = 'chat-table-tools';
            bar.setAttribute('data-tbl', id);
            let btn = this._buildExportButton();
            let status = document.createElement('span');
            status.className = 'dc-hint';
            btn.addEventListener('click', function () { self._doExportRequest(src.tok, btn, status, src.question); });
            bar.appendChild(btn);
            // [상세 보기] — 서버가 detail 를 붙인 표만. 그 표를 만든 SQL 의 결과를 보고서 aud7.chatDetailView 로 연다
            // (2026-11-10 데이터_코파일럿_대시보드_보기_설계 §4). 창(popup) 배치는 옆 패널로 열어 Matrix 가 필요 없다 — 대화상자로 여는 inline 배치만 Matrix 를 본다.
            // 2026-11-23: 화면에 직접 놓고 setMatrix 를 부르지 않은 챗(대시보드)에서 버튼이 빠지던 것을 고침
            if (src.detail && (this.displayMode !== 'inline' || this._dialogMatrix())) {
                let detailBtn = this._buildExportButton(this._t.detailViewOpen || 'View details',
                    '<path d="M2.5 2.5h4.5v6h-4.5zM9 2.5h4.5v3.5H9zM9 8h4.5v5.5H9zM2.5 10.5h4.5v3h-4.5z"/>');
                detailBtn.addEventListener('click', function () { self._doExportRequest(src.tok, detailBtn, status, src.question, true); });
                bar.appendChild(detailBtn);
            }
            bar.appendChild(status);
            return bar;
        }

        /** 대화상자(ShowReportDialog)를 띄울 Matrix — setMatrix 로 받은 것, 없으면 이 챗이 놓인 보고서의 스크립트 Matrix. 둘 다 없으면 null.
         *  보고서 스크립트가 setMatrix 를 부르지 않은 챗(화면에 직접 놓은 챗)도 inline 배치의 [상세 보기] 를 열 수 있게 한다 (2026-11-23) */
        private _dialogMatrix(): any {
            let m: any = this._matrix;
            if (m && typeof m.ShowReportDialog === 'function') return m;
            try {
                let viewer: any = this._resolveViewer();
                let util: any = (AUD as any).Utility;
                let win: any = (viewer && util && typeof util.GetScriptObject === 'function') ? util.GetScriptObject(viewer.Id) : null;
                let sm: any = win ? win.Matrix : null;
                if (sm && typeof sm.ShowReportDialog === 'function') return sm;
            } catch (e: any) { }
            return null;
        }

        /** [Excel 다운로드] 버튼 — 차트 카드 '데이터 보기' 토글과 같은 고스트 버튼(.dc-gh).
         *  labelText · iconPaths(svg 안에 넣을 path 들)를 주면 같은 모양의 다른 버튼([상세 보기])이 된다 */
        private _buildExportButton(labelText?: string, iconPaths?: string): HTMLButtonElement {
            let btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'dc-gh';
            btn.innerHTML = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">'
                + (iconPaths || '<path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 12.5h11"/>') + '</svg>';
            let label = document.createElement('span');
            label.textContent = labelText || this._t.excelDownload || 'Download Excel';
            btn.appendChild(label);
            return btn;
        }

        /**
         * [Excel 다운로드] — DataExportStream(SSE) 호출. FormData 는 토큰·저장 이름·취소 키·프로필만; SQL·경로는 토큰 안에만 있다.
         * PROGRESS 마커 → 상태 글, EXPORT_FILE 마커 → Matrix.DownloadFile(isDelete=true), 오류 → 버튼 옆 한 줄(DATA_EXPIRED 는 [다시 질문] 칩: 입력창 채우기만, 즉시 전송 금지).
         * detailView=true 면 같은 토큰으로 format=detailView 를 보낸다 — 서버가 표를 만든 SQL 의 결과를 _TEMP_ 에 저장하고 DETAIL_FILE 마커로 열쇠를 주면
         * 그 열쇠 하나만 넘겨 보고서 aud7.chatDetailView 를 연다 (2026-11-10 데이터_코파일럿_대시보드_보기_설계 §4).
         */
        private _doExportRequest(tok: string, btn: HTMLButtonElement, status: HTMLElement, question: string, detailView?: boolean): void {
            let self = this;
            if (!tok || this._exportXlsx) return;   // 동시 1건
            let abort = new AbortController();
            let key: string = 'xlsx_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 10);
            this._exportXlsx = { key: key, abort: abort };
            btn.disabled = true; btn.style.opacity = '0.6'; btn.style.cursor = 'default';
            this._clearElement(status);
            status.textContent = detailView ? (this._t.detailViewPreparing || 'Preparing the detail view…') : (this._t.excelPreparing || 'Creating the Excel file…');
            let failText: string = detailView ? (this._t.detailViewFailed || 'The detail view could not be opened.') : (this._t.excelFailed || 'The Excel file could not be created.');

            // 취소 — fetch 중단 + 서버 취소(#009, 채팅 취소와 같은 규약). WorkBook 과 DuckDB 가 같은 hashcode 로 끊긴다
            let cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.textContent = this._t.excelCancel || 'Cancel';
            cancelBtn.style.cssText = 'margin-left:4px;padding:1px 7px;border:1px solid #C2C2C5;border-radius:6px;background:transparent;color:#737377;font-size:11px;cursor:pointer;';
            let canceled: boolean = false;
            cancelBtn.addEventListener('click', function () {
                canceled = true;
                try { abort.abort(); } catch (e: any) { }
                self._sendServerCancel(key);
            });
            if (status.parentNode) { status.parentNode.insertBefore(cancelBtn, status.nextSibling); }

            let finish = function (msg: string, isError: boolean, retryQuestion?: string): void {
                self._exportXlsx = null;
                btn.disabled = false; btn.style.opacity = ''; btn.style.cursor = 'pointer';
                if (cancelBtn.parentNode) { cancelBtn.parentNode.removeChild(cancelBtn); }
                self._clearElement(status);
                if (msg) {
                    let t = document.createElement('span');
                    t.textContent = msg;
                    if (isError) { t.style.color = '#c0392b'; }
                    status.appendChild(t);
                }
                if (retryQuestion) {
                    // 입력창에 원 질문을 채우기만 한다 — 사용자가 다듬어 보낸다 (즉시 전송 금지)
                    let chip = document.createElement('button');
                    chip.type = 'button';
                    chip.textContent = self._t.excelRetryAsk || 'Ask again';
                    chip.style.cssText = 'margin-left:6px;padding:1px 8px;border:1px solid var(--dc-accent);border-radius:10px;background:var(--dc-card);color:var(--dc-accent);font-size:11px;cursor:pointer;';
                    chip.addEventListener('click', function () { self.fillInput(retryQuestion); });
                    status.appendChild(chip);
                }
            };
            let mapError = function (errObj: any): { msg: string; retry: boolean } {
                let code: string = errObj && errObj.code ? String(errObj.code) : '';
                if (code === 'DATA_EXPIRED') return { msg: self._t.excelExpired || 'The data has changed.', retry: true };
                if (code === 'EXPORT_DENIED') return { msg: self._t.excelDenied || 'The download information is no longer valid.', retry: false };
                let m: string = errObj && errObj.message ? String(errObj.message) : '';
                return { msg: m || failText, retry: false };
            };

            // 저장 이름 — 보고서 이름(없으면 서버 기본 "데이터"). 서버가 _yyyyMMdd_HHmmss.xlsx 를 붙인다
            let saveName: string = '';
            try {
                if (this._matrix && this._matrix.ReportInfo) { saveName = this._matrix.ReportInfo.Description || this._matrix.ReportInfo.Name || ''; }
            } catch (e: any) { saveName = ''; }

            let servletUrl: string = (AUD as any).GlobalConfig.MATRIX_DATASET_MAF;
            let formData = new FormData();
            formData.append('_WORK_TYPE_', 'STREAM');
            formData.append('#CLASS_NAME#', 'DataExportStream');
            formData.append('hashcode', key);
            if (this.config.LLMConfigFile) { formData.append('llmConfigFile', this.config.LLMConfigFile); }
            formData.append('llmName', this.config.LLMName || '');
            formData.append('tok', tok);
            formData.append('saveName', saveName);
            if (detailView) { formData.append('format', 'detailView'); }

            let buffer: string = '';
            let gotFile: boolean = false;
            let gotDetail: boolean = false;
            let failed: { msg: string; retry: boolean } | null = null;
            let rowsDone: number = 0;
            /** SSE 한 줄 처리. [DONE] 이면 true */
            let handleLine = function (line: string): boolean {
                if (line.indexOf('data: ') !== 0) return false;
                let data = line.substring(6);
                if (data.trim() === '[DONE]') return true;
                data = data.replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\\\/g, '\\');
                if (data.indexOf('{"message":') === 0 || data.indexOf('{"code":') === 0) {
                    try { failed = mapError(JSON.parse(data)); } catch (e: any) { failed = { msg: data, retry: false }; }
                    return false;
                }
                let pm = /<!--PROGRESS:(\{[\s\S]*?\})-->/g;
                let m: RegExpExecArray | null;
                while ((m = pm.exec(data)) !== null) {
                    try { let pl = JSON.parse(m[1]); if (pl && pl.msg) { status.textContent = String(pl.msg); } } catch (e: any) { }
                }
                let xm = /<!--EXPORT_FILE:(\{[\s\S]*?\})-->/.exec(data);
                if (xm) {
                    try {
                        let info = JSON.parse(xm[1]);
                        if (info && info.file) {
                            gotFile = true;
                            rowsDone = Number(info.rows) || 0;
                            self._downloadExport(info);
                        }
                    } catch (e: any) { try { console.warn('[chat] EXPORT_FILE marker parse failed:', e); } catch (x: any) { } }
                }
                let dm = detailView ? /<!--DETAIL_FILE:(\{[\s\S]*?\})-->/.exec(data) : null;
                if (dm) {
                    try {
                        let dinfo = JSON.parse(dm[1]);
                        if (dinfo && dinfo.key) {
                            // 열쇠 하나만 넘긴다 — 보고서가 _TEMP_ 의 결과 파일을 AUD_DUCKDB 로 읽는다.
                            if (self.displayMode === 'inline') {
                                // inline 배치는 붙일 창이 없다 — 대화상자로 연다 (설계 §13-1)
                                self._dialogMatrix().ShowReportDialog('aud7.chatDetailView', [{ KEY: 'VS_AI_DETAIL_KEY', VALUE: String(dinfo.key) }],
                                    { Width: 1100, Height: 720, Center: true, IsModal: false, Title: (self._t.detailViewOpen || 'View details') + (saveName ? ' - ' + saveName : ''),
                                      Maximize: true, Resizable: true, Buttons: 1, IsSystemView: true, Element: AUD.GetMainViewer().Element }, function () { });
                            } else {
                                // 창 왼쪽의 옆 패널 (설계 §13-2). 패널은 하나만 두고, 다른 표에서 누르면 같은 패널에 다시 불러온다
                                self._dockForDetailPanel();
                                self._detailPanel.open(String(dinfo.key), btn, question);
                            }
                            gotDetail = true;
                        }
                    } catch (e: any) { try { console.warn('[chat] DETAIL_FILE marker handling failed:', e); } catch (x: any) { } }
                }
                return false;
            };
            let settle = function (): void {
                if (canceled) { finish('', false); return; }
                if (gotDetail) { finish('', false); return; }
                if (gotFile) { finish((self._t.excelDone || '{n} rows').replace('{n}', self._fmtInt(rowsDone)), false); return; }
                let f = failed || { msg: failText, retry: false };
                finish(f.msg, true, f.retry && question ? question : undefined);
            };
            fetch(servletUrl, { method: 'POST', credentials: 'include', body: formData, signal: abort.signal }).then(function (response: any) {
                if (!response.ok) { failed = { msg: self._buildHttpErrorMessage(response.status), retry: false }; settle(); return; }
                let reader = response.body.getReader();
                let decoder = new TextDecoder();
                let pump = function (): void {
                    reader.read().then(function (res: any) {
                        if (res.done) { if (buffer) { handleLine(buffer); } settle(); return; }
                        buffer += decoder.decode(res.value, { stream: true });
                        let lines = buffer.split('\n');
                        buffer = lines.pop() || '';
                        for (let i = 0; i < lines.length; i++) {
                            if (handleLine(lines[i])) { try { reader.cancel(); } catch (e: any) { } settle(); return; }
                        }
                        pump();
                    })['catch'](function (err: any) {
                        if (!canceled) { failed = { msg: (err && err.message) ? String(err.message) : failText, retry: false }; }
                        settle();
                    });
                };
                pump();
            })['catch'](function (err: any) {
                if (!canceled) { failed = { msg: (err && err.message) ? String(err.message) : failText, retry: false }; }
                settle();
            });
        }

        /** EXPORT_FILE 마커 → 파일 받기. _TEMP_ 아래 파일을 isDelete=true 로 받아 서버 파일을 바로 지운다 (그리드 Excel 내보내기와 같은 규약) */
        private _downloadExport(info: any): void {
            try {
                let folder: string = String(info.folder || '');
                let file: string = String(info.file || '');
                let saveName: string = String(info.saveName || file);
                if (this._matrix && typeof this._matrix.DownloadFile === 'function') {
                    this._matrix.DownloadFile(folder, file, saveName, true, null);
                } else if ((AUD as any) && (AUD as any).Utility && typeof (AUD as any).Utility.DownloadFile === 'function') {
                    (AUD as any).Utility.DownloadFile(folder, file, saveName, true, null);
                }
            } catch (e: any) {
                try { console.warn('[chat] excel download failed:', e && e.message); } catch (x: any) { }
            }
        }

        private _fmtInt(n: number): string {
            try { return Number(n).toLocaleString(); } catch (e: any) { return String(n); }
        }

        /** 승인 카드의 실행 안내 — 서버가 지난 실행 기록으로 계산한 estimate {basis: same|shape|all, n, medMs, lowMs, highMs, rows?}.
         *  없으면 고정 문구(planWillRun). 계산은 서버가 끝냈고 여기서는 문장만 만든다 (설계 2026-11-05). */
        private _planEstimateText(est: any): string {
            let t: any = this._t;
            let fallback: string = t.planWillRun || 'runs the source query';
            if (!est || typeof est.medMs !== 'number' || est.medMs < 0 || !(est.n > 0)) return fallback;
            let n: number = Number(est.n);
            let basis: string = String(est.basis || 'all');
            let text: string;
            if (n === 1) {
                text = String(basis === 'same' ? (t.planEstLast || 'last time {t}') : (t.planEstLastLike || 'a similar query took {t}'));
            } else {
                text = String(basis === 'all' ? (t.planEstVaries || 'usually {t} ({lo}–{hi})') : (t.planEstTypical || 'usually {t} (last {n} runs {lo}–{hi})'));
            }
            text = text.replace('{t}', this._fmtDuration(est.medMs)).replace('{n}', String(n))
                .replace('{lo}', this._fmtDuration(est.lowMs)).replace('{hi}', this._fmtDuration(est.highMs));
            if (basis !== 'all' && typeof est.rows === 'number' && est.rows > 0) {
                text += String(t.planEstRows || ' · about {r} rows').replace('{r}', this._fmtInt(this._round2(est.rows)));
            }
            return text;
        }

        /** 걸린 시간 — 1초 미만 · N초 · N분 M초 */
        private _fmtDuration(ms: any): string {
            let t: any = this._t;
            let v: number = Number(ms);
            if (!(v >= 0)) v = 0;
            if (v < 1000) return String(t.durUnder1 || 'under 1s');
            let sec: number = Math.round(v / 1000);
            if (sec < 60) return String(t.durSec || '{s}s').replace('{s}', String(sec));
            let m: number = Math.floor(sec / 60), s: number = sec % 60;
            if (s === 0) return String(t.durMinOnly || '{m}m').replace('{m}', String(m));
            return String(t.durMin || '{m}m {s}s').replace('{m}', String(m)).replace('{s}', String(s));
        }

        /** 유효숫자 두 자리 반올림 — 853,372 → 850,000 (대략의 행 수) */
        private _round2(n: number): number {
            let v: number = Math.abs(Number(n));
            if (!(v > 0)) return 0;
            let p: number = Math.pow(10, Math.max(0, Math.floor(Math.log(v) / Math.LN10) - 1));
            return Math.round(Number(n) / p) * p;
        }

        /** 보고서 파일 다운로드 — Matrix.DownloadFile(뷰어 스크립트 API) 우선, AUD.Utility 폴백. */
        private _downloadReport(r: any): void {
            try {
                let folder: string = String(r.folder || '');
                let file: string = String(r.file || '');
                let saveName: string = String(r.saveName || file);
                if (this._matrix && typeof this._matrix.DownloadFile === 'function') {
                    this._matrix.DownloadFile(folder, file, saveName, false, null);
                } else if ((AUD as any) && (AUD as any).Utility && typeof (AUD as any).Utility.DownloadFile === 'function') {
                    (AUD as any).Utility.DownloadFile(folder, file, saveName, false, null);
                }
            } catch (e: any) {
                try { console.warn('[chat] report download failed:', e && e.message); } catch (x: any) { }
            }
        }

        /** 메타 정보 수집 — metaCode + 배치된 필드 ID(Area 포함)를 동기적으로 수집 */
        private _loadMetaFieldInfo(ctl: any): void {
            if (!this._matrix) return;
            this._metaInfo = '';
            try {
                let ds = this._matrix.getControlDataSource(ctl.Name);
                if (!ds || !ds.UseMeta || !ds.MetaCodes) return;

                let metaCode = ds.MetaCodes;

                // 배치된 필드: {id, area} 형태로 수집
                // Area: 0=Hidden, 1=Row, 2=Column, 3=Filter, 4=Data
                // Row/Column/Data(1,2,4)만 실제 데이터에 포함됨
                let placedFields: any[] = [];
                if (ctl.Type === 'OlapGrid') {
                    let fields = ctl.getFields();
                    if (fields) {
                        for (let i = 0; i < fields.length; i++) {
                            if (fields[i].LanguageCode) {
                                placedFields.push({ id: fields[i].LanguageCode, area: fields[i].Area });
                            }
                        }
                    }
                } else {
                    try {
                        let cols = ctl.GetColumns ? ctl.GetColumns() : null;
                        if (cols) {
                            for (let i = 0; i < cols.length; i++) {
                                if (cols[i].LanguageCode) {
                                    placedFields.push({ id: cols[i].LanguageCode, area: 4 }); // DataGrid 컬럼은 항상 Data
                                }
                            }
                        }
                    } catch (e: any) { }
                }

                this._metaInfo = JSON.stringify({ metaCode: metaCode, placedFields: placedFields });
            } catch (e: any) { }
        }

        /** CSV 경로만 새로 export (추천 호출 없이) — 그리드 재조회 시 _csvPath 갱신용.
         *  요청 시점 그리드와 응답 시점 그리드를 비교해 그 사이 전환됐으면 무시. */
        private _refreshCsvPath(ctl: any): void {
            if (!ctl) return;
            let self = this;
            let type: string = ctl.Type || '';
            let requestGrid = ctl;
            try {
                if (type === 'OlapGrid') {
                    if (typeof ctl.SummaryExport !== 'function') return;
                    ctl.SummaryExport(function (exportData: any) {
                        if (self.gridCtl !== requestGrid) return;
                        if (exportData && exportData.Path) {
                            self._csvPath = exportData.Path;
                        }
                    });
                } else {
                    if (typeof ctl.ExportServiceCall !== 'function') return;
                    flatHeaderExport(ctl, function (p: any) {
                        if (self.gridCtl !== requestGrid) return;
                        if (p && p.FolderName && p.FileName) {
                            self._csvPath = p.FolderName + "/" + p.FileName;
                        }
                    });
                }
            } catch (e: any) { /* export 실패 시 _csvPath 빈 상태 유지 → 다음 질문에서 재시도 */ }
        }

        /** 화면 데이터 상위 N행을 JSON 으로 — OlapGrid 는 요약표(getSummaryTable), 그 외는 DataSet 첫 표. 실패·빈 데이터면 []. */
        private _extractTopRows(ctl: any, limit: number): any[] {
            try {
                let dt: any = null;
                if ((ctl.Type || '') === 'OlapGrid') {
                    let selection = ctl.getSelection();
                    selection.SelectAll();
                    dt = selection.getSummaryTable();
                } else {
                    let ds = ctl.GetDataSet();
                    if (ds && ds.GetTableCount() > 0) dt = ds.GetTable(0);
                }
                if (!dt) return [];
                let columns: string[] = dt.GetColumnNames() || [];
                let n: number = Math.min(dt.GetRowCount(), limit);
                if (columns.length === 0 || n <= 0) return [];
                let rows: any[] = [];
                for (let r = 0; r < n; r++) {
                    let row = dt.GetRow(r);
                    let obj: any = {};
                    for (let c = 0; c < columns.length; c++) { obj[columns[c]] = row.GetValue(columns[c]); }
                    rows.push(obj);
                }
                return rows;
            } catch (e: any) {
                return [];
            }
        }

        /** 상위 50행 업로드(DataUploadHandler) → 그 파일로 LLM 추천 질문 요청. CSV 내보내기(OLAP 재질의)를 쓰지 않는다 (2026-10-20). */
        private _prepareSuggestionsFromSample(ctl: any, label: string): void {
            const SAMPLE_ROWS = 50;
            let self = this;
            let requestGrid = ctl;
            let rows = this._extractTopRows(ctl, SAMPLE_ROWS);
            if (rows.length === 0) return;   // 데이터 없음 — 추천 생략 ("준비 중" 은 다음 시스템 메시지가 덮는다)
            let tableName: string = 'sgs_' + String(ctl.Name || 'grid').replace(/[^A-Za-z0-9_]/g, '_');
            let servletUrl: string = this._matrix ? this._matrix.GetGlobalConfig().MATRIX_DATASET_MAF : (AUD as any).GlobalConfig.MATRIX_DATASET_MAF;
            let formData = new FormData();
            formData.append("_WORK_TYPE_", "STREAM");
            formData.append("#CLASS_NAME#", "DataUploadHandler");
            formData.append("tableName", tableName);
            formData.append("data", JSON.stringify(rows));
            fetch(servletUrl, { method: "POST", credentials: "include", body: formData })
                .then(function (response: any) { return response.text(); })
                .then(function (text: string) {
                    if (self.gridCtl !== requestGrid) return;   // 그리드 전환됐으면 무시
                    let lines = String(text).split("\n");
                    for (let i = 0; i < lines.length; i++) {
                        let line = lines[i];
                        if (line.indexOf("data: ") !== 0) continue;
                        let body = line.substring(6).trim();
                        if (!body || body === "[DONE]") continue;
                        try {
                            let resp = JSON.parse(body);
                            if (resp && resp.success && resp.path) {
                                self._requestLLMSuggestions(String(resp.path), label, requestGrid, true);
                            }
                        } catch (e: any) { }
                        break;
                    }
                })
                .catch(function (err: any) {
                    try { console.warn('[chat] suggestion sample upload failed:', err && err.message); } catch (x: any) { }
                });
        }

        /** 활성 그리드의 CSV 내보내기 — 한 건만 진행(in-flight 공유), 완료 시 _csvPath 갱신. 그리드 전환·재조회(데이터 세대 변경) 뒤의 결과는 버린다.
         *  resolve 값: 경로, 실패·무효면 ''. */
        private _ensureCsvExport(): Promise<string> {
            let self = this;
            let ctl = this.gridCtl;
            if (!ctl) return Promise.resolve('');
            if (this._csvPath) return Promise.resolve(this._csvPath);
            if (this._exportPromise && this._exportGrid === ctl) return this._exportPromise;
            let gen = this._dataGen;
            this._exportGrid = ctl;
            this._exportCancelled = false;
            installProgressCancelHook();
            const EXPORT_TIMEOUT_MS = 120000;   // 콜백이 안 오는 내보내기(서버 오류)를 영원히 기다리지 않는다
            this._exportPromise = new Promise<string>(function (resolve: (p: string) => void) {
                let done = false;
                let timer: any = null;
                let onCancel: () => void = null;
                let finish = function (p: string) {
                    if (done) return;
                    done = true;
                    if (timer) { clearTimeout(timer); timer = null; }
                    if (onCancel) { removeProgressCancelListener(onCancel); onCancel = null; }
                    let valid = (self.gridCtl === ctl && self._dataGen === gen);
                    if (self._exportGrid === ctl) { self._exportPromise = null; self._exportGrid = null; }
                    if (valid && p) self._csvPath = p;
                    resolve(valid ? p : '');
                };
                // 프로그레스 바 [취소] → 프레임워크가 요청을 끊고(오류창 없음) 콜백은 오지 않는다. 여기서 바로 끝낸다.
                onCancel = function () { self._exportCancelled = true; finish(''); };
                _progressCancelListeners.push(onCancel);
                timer = setTimeout(function () { finish(''); }, EXPORT_TIMEOUT_MS);
                try {
                    if ((ctl.Type || '') === 'OlapGrid') {
                        if (typeof ctl.SummaryExport !== 'function') { finish(''); return; }
                        ctl.SummaryExport(function (exportData: any) { finish(exportData && exportData.Path ? String(exportData.Path) : ''); });
                    } else {
                        if (typeof ctl.ExportServiceCall !== 'function') { finish(''); return; }
                        flatHeaderExport(ctl, function (p: any) { finish(p && p.FolderName && p.FileName ? p.FolderName + '/' + p.FileName : ''); });
                    }
                } catch (e: any) { finish(''); }
            });
            return this._exportPromise;
        }

        /** 질문 의도가 보이면(입력창 포커스·팝업 열기) 미리 내보내기 시작 — 질문할 사용자만 비용을 내고, 타이핑하는 동안 끝나 "준비 중" 이 거의 보이지 않는다. */
        private _prefetchCsv(): void {
            try {
                if (this.gridCtl && !this._csvPath && !this._exportPromise) this._ensureCsvExport();
            } catch (e: any) { }
        }

        /** (구) CSV Export → LLM 추천 질문 요청 — 2026-10-20 부터 _prepareSuggestionsFromSample 로 대체. 호출부 없음, 참고용으로 남김. */
        private _prepareSuggestions(ctl: any, label: string): void {
            let self = this;
            let type: string = ctl.Type || '';
            let requestGrid = ctl;  // 요청 시점 그리드 캡처

            // CSV Export → csvPath 획득 → LLM 추천 질문 요청
            if (type === 'OlapGrid') {
                ctl.SummaryExport(function (exportData: any) {
                    if (self.gridCtl !== requestGrid) return;  // 그리드 전환됐으면 무시
                    if (exportData && exportData.Path) {
                        self._csvPath = exportData.Path;
                        self._requestLLMSuggestions(exportData.Path, label, requestGrid);
                    }
                });
            } else {
                flatHeaderExport(ctl, function (p: any) {
                    if (self.gridCtl !== requestGrid) return;  // 그리드 전환됐으면 무시
                    if (p && p.FolderName && p.FileName) {
                        self._csvPath = p.FolderName + "/" + p.FileName;
                        self._requestLLMSuggestions(self._csvPath, label, requestGrid);
                    }
                });
            }
        }

        /** LLM에 추천 질문 요청 (SSE) — 기계적 fallback을 교체 */
        private _requestLLMSuggestions(csvPath: string, label: string, requestGrid?: any, sampleOnly?: boolean): void {
            let self = this;
            let servletUrl: string = this._matrix ? this._matrix.GetGlobalConfig().MATRIX_DATASET_MAF : (AUD as any).GlobalConfig.MATRIX_DATASET_MAF;

            let formData = new FormData();
            formData.append("_WORK_TYPE_", "STREAM");
            formData.append("#CLASS_NAME#", "LLMSuggestStream");
            formData.append("llmName", this.config.LLMName || '');
            // csvPath 가 비면(그리드 없음) 서버가 타 보고서 카탈로그만으로 추천 질문을 만든다 — 타 보고서 참조 파라미터가 없으면 서버가 거부
            if (csvPath) formData.append("csvPath", csvPath);
            formData.append("dataLabel", label);
            // 상위 N행 샘플 파일이면 서버가 "전수 집계를 사실처럼 쓰지 말라" 고 프롬프트에 알린다
            if (sampleOnly) formData.append("sampleOnly", "true");
            // 타 보고서 데이터 참조가 켜져 있으면 추천 질문에도 다른 보고서를 참고하는 질문이 섞인다 (서버 LLMSuggestStream)
            this._appendCrossReportParams(formData, false);
            // LLM config 파일명 (비우면 핸들러 기본값 사용)
            if (this.config.LLMConfigFile) {
                formData.append("llmConfigFile", this.config.LLMConfigFile);
            }

            let accumulated = "";

            fetch(servletUrl, {
                method: "POST",
                credentials: "include",
                body: formData
            }).then(function (response: any) {
                if (!response.ok) return;
                let reader = response.body.getReader();
                let decoder = new TextDecoder();

                function showResult(): void {
                    if (requestGrid && self.gridCtl !== requestGrid) return;  // 그리드 전환됐으면 무시
                    if (self._welcomeEl && self.messages.length === 0) { self._welcomeSetSuggestions(self._parseSuggestions(accumulated)); return; }   // 초기 화면 목록 (2026-11-03)
                    if (accumulated.trim().length === 0) { self._removePreparingMessage(); return; }  // 빈 결과 — "준비 중" 만 지운다
                    if (accumulated.length > 0 && self.messagesEl) {
                        // "준비 중..." 메시지를 찾아서 교체
                        let msgs = self.messagesEl.querySelectorAll('.chat-msg-system');
                        let replaced = false;
                        for (let i = msgs.length - 1; i >= 0; i--) {
                            let bubble = msgs[i].querySelector('.chat-bubble-system');
                            if (bubble && bubble.textContent && bubble.textContent === self._t.preparing) {
                                bubble.textContent = self._t.suggestions + accumulated;
                                replaced = true;
                                break;
                            }
                        }
                        if (!replaced) {
                            self.appendMessage("system", self._t.suggestions + accumulated);
                        }
                    }
                }
                function read(): void {
                    reader.read().then(function (result: any) {
                        if (result.done) { showResult(); return; }
                        let text: string = decoder.decode(result.value, { stream: true });
                        let lines: string[] = text.split("\n");
                        for (let i = 0; i < lines.length; i++) {
                            let line = lines[i];
                            if (line.indexOf("data: ") === 0) {
                                let data = line.substring(6);
                                if (data.trim() === "[DONE]") { showResult(); return; }
                                data = data.replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\\\/g, "\\");
                                accumulated += data;
                            }
                        }
                        read();
                    })["catch"](function () { });
                }
                read();
            })["catch"](function () { });
        }

        /** 마지막 "추천 질문을 준비하고 있습니다..." 시스템 메시지를 DOM 과 이력에서 지운다 (추천 결과가 비었을 때). */
        private _removePreparingMessage(): void {
            if (this._welcomeSug.loading) { this._welcomeSug = { loading: false, lines: [] }; if (this._welcomeEl) this._renderWelcome(); }
            try {
                if (this.messagesEl) {
                    let msgs = this.messagesEl.querySelectorAll('.chat-msg-system');
                    for (let i = msgs.length - 1; i >= 0; i--) {
                        let bubble = msgs[i].querySelector('.chat-bubble-system');
                        if (bubble && bubble.textContent === this._t.preparing) { let el = msgs[i]; if (el.parentElement) el.parentElement.removeChild(el); break; }
                    }
                }
                for (let j = this.messages.length - 1; j >= 0; j--) {
                    if (this.messages[j].role === 'system' && this.messages[j].content === this._t.preparing) { this.messages.splice(j, 1); break; }
                }
            } catch (e: any) { }
        }

        /** 바인딩된 그리드에서 데이터를 추출하여 dataContext 갱신 (수동 호출용) */
        refreshDataContext(): void {
            if (!this.gridCtl) return;
            this.dataContext = this._extractGridData(this.gridCtl);
        }

        sendMessage(text: string): void {
            if (!text || !text.trim()) return;
            let trimmed: string = text.trim();
            let msg: ChatMessage = { role: 'user', content: trimmed };
            this._addMessageToDOM(msg);
            this.messages.push(msg);
            this._trimHistory();
            this._scrollToBottom();
            if (!this.isOpen) { this.open(); }

            if (this.onSendCallback) {
                // 외부 콜백: 전송 시점에 데이터 추출
                if (this.gridCtl && !this.dataContext) {
                    this.dataContext = this._extractGridData(this.gridCtl);
                }
                this.onSendCallback(trimmed, this.dataContext, this.messages.slice());
            } else {
                // 내장 SSE: _callLLMStream 내부에서 데이터 추출
                this._callLLMStream(trimmed);
            }
        }

        appendMessage(role: string, content: string): void {
            let r: 'user' | 'assistant' | 'system' = (role === 'user' || role === 'assistant' || role === 'system') ? role : 'system';
            let msg: ChatMessage = { role: r, content: content || '' };
            if (r === 'user' || r === 'assistant') this._removeWelcome();
            if (r === 'assistant' && content === '') {
                this.isStreaming = true;
                this._updateSendBtnsUI();
                this.messages.push(msg);
                this._resetProgressState();
                this._addStreamingBubble();
            } else {
                this._addMessageToDOM(msg);
                this.messages.push(msg);
            }
            this._trimHistory();
            this._scrollToBottom();
        }

        updateStreamingMessage(text: string): void {
            if (!this.isStreaming) return;

            // 진행 마커 최신 payload 추출 → 3점 자리 라벨 갱신
            //   같은 라벨이 연속 도착하면 중복 렌더 skip (dot 웨이브 애니메이션이 리셋되지 않도록)
            let payload = this._extractLatestProgressPayload(text);
            if (payload !== null) {
                let label = this._progressLabel(payload);
                if (label && label !== this._progressState.currentBaseLabel) {
                    this._progressState.currentBaseLabel = label;
                    this._setTypingLabel(label);
                }
            }

            // ROUTE 마커는 제거 전에 캡처 — cleaned 가 last.content 에 저장되므로 finishStream 의
            // _processRoute 가 content 에서 마커를 다시 찾을 수 없다 (2026-09-09 실측: 안내문만 나오고
            // 보고서 핸드오프가 죽던 원인)
            if (text.indexOf('<!--ROUTE:') >= 0) {
                let rm = /<!--ROUTE:(\{[\s\S]*?\})-->/.exec(text);
                if (rm) { try { this._pendingRoute = JSON.parse(rm[1]); } catch (e: any) { } }
            }
            // REPORT_FILE 마커도 저장 전 캡처 (ROUTE 와 같은 이유 + htmlB64 동봉 시 수 MB —
            // content/히스토리/markdown 렌더에 절대 싣지 않는다). text 는 누적 전체이므로 매번 재파싱해 대입.
            if (text.indexOf('<!--REPORT_FILE:') >= 0) {
                let reports: any[] = [];
                let rp = /<!--REPORT_FILE:([\s\S]*?)-->/g;
                let m: RegExpExecArray | null;
                while ((m = rp.exec(text)) !== null) {
                    try {
                        let r = JSON.parse(m[1]);
                        if (r && r.file) { reports.push(r); }
                    } catch (e: any) { }
                }
                if (reports.length > 0) { this._pendingReports = reports; }
            }
            // CLIENT_CALL 마커(스크립트 도구 실행 요청)도 저장 전 캡처 — finishStream 의 _processClientCall 이 소비.
            // assistant tool_calls 원문이 실려 있어 content/히스토리에 절대 남기지 않는다 (§4.5).
            if (text.indexOf('<!--CLIENT_CALL:') >= 0) {
                let cm = /<!--CLIENT_CALL:(\{[\s\S]*?\})-->/.exec(text);
                if (cm) { try { this._pendingClientCall = JSON.parse(cm[1]); } catch (e: any) { try { console.warn('[chat] CLIENT_CALL marker parse failed:', e); } catch (x: any) { } } }
            }
            // DS_RESULT 마커(데이터소스 도구 결과 파일 경로) — text 는 누적 전체이므로 매번 재파싱해 대입
            if (text.indexOf('<!--DS_RESULT:') >= 0) {
                let dsList: any[] = [];
                let dp = /<!--DS_RESULT:(\{[^{}]*\})-->/g;
                let dm: RegExpExecArray | null;
                while ((dm = dp.exec(text)) !== null) {
                    try { dsList.push(JSON.parse(dm[1])); } catch (e: any) { }
                }
                if (dsList.length > 0) { this._pendingDsResults = dsList; }
            }
            // SOURCE 마커(타 보고서 데이터 출처) — 중첩 객체(params)가 있어 REPORT_FILE 과 같은 lazy 패턴. 누적 전체 재파싱해 대입.
            if (text.indexOf('<!--SOURCE:') >= 0) {
                let srcList: any[] = [];
                let sp = /<!--SOURCE:([\s\S]*?)-->/g;
                let sm: RegExpExecArray | null;
                while ((sm = sp.exec(text)) !== null) {
                    try { let s = JSON.parse(sm[1]); if (s && s.code) { srcList.push(s); } } catch (e: any) { }
                }
                if (srcList.length > 0) { this._pendingSources = srcList; }
            }
            // XRPLAN 마커(타 보고서 실행 승인 플랜 — assistant/serverResults 동봉) — 누적 전체 재파싱해 대입 (2026-10-23)
            if (text.indexOf('<!--XRPLAN:') >= 0) {
                let planList: any[] = [];
                let pp = /<!--XRPLAN:([\s\S]*?)-->/g;
                let pm: RegExpExecArray | null;
                while ((pm = pp.exec(text)) !== null) {
                    try { let p = JSON.parse(pm[1]); if (p && p.key && p.assistant) { planList.push(p); } } catch (e: any) { }
                }
                if (planList.length > 0) { this._pendingPlans = planList; }
            }
            // XRCOMPARE 마커(타 보고서 비교 후보 카드 — candidates[]·assistant/serverResults 동봉) — 누적 전체 재파싱해 대입 (2026-10-29)
            if (text.indexOf('<!--XRCOMPARE:') >= 0) {
                let cmpList: any[] = [];
                let cp = /<!--XRCOMPARE:([\s\S]*?)-->/g;
                let cm: RegExpExecArray | null;
                while ((cm = cp.exec(text)) !== null) {
                    try { let c = JSON.parse(cm[1]); if (c && Array.isArray(c.candidates) && c.assistant) { cmpList.push(c); } } catch (e: any) { }
                }
                if (cmpList.length > 0) { this._pendingCompares = cmpList; }
            }
            if (text.indexOf('<!--TRANSIENT-->') >= 0) { this._pendingTransient = true; }
            // TABLE_SRC 마커(표 출처 토큰) — 토큰은 메모리(_tableSources)에만 두고 content 에는 짧은 앵커 <!--TBL:id--> 를 남긴다.
            // 앵커는 _renderMarkdownInto 가 표 아래 [Excel 다운로드] 툴바로 바꾸고, 서버로 가는 history 에서는 뺀다 (2026-10-27 표 Excel 다운로드 설계 §3.5)
            if (text.indexOf('<!--TABLE_SRC:') >= 0) {
                let selfT = this;
                text = text.replace(/<!--TABLE_SRC:(\{[^{}]*\})-->/g, function (all: string, body: string): string {
                    try {
                        let src = JSON.parse(body);
                        if (src && src.id && src.tok && /^[A-Za-z0-9_-]+$/.test(String(src.id))) {
                            selfT._tableSources[String(src.id)] = { tok: String(src.tok), shown: Number(src.shown) || 0, question: selfT._lastUserMessage || '', detail: src.detail === true };
                            return '<!--TBL:' + String(src.id) + '-->';
                        }
                    } catch (e: any) { }
                    return '';
                });
            }
            // 서버 마커 제거 후 저장. 다음 질문 시 이 content 가 chatHistory 로 서버에 되돌아가 LLM 프롬프트로 들어감.
            // 마커가 섞여 있으면 LLM 이 자기 이전 응답 형식으로 오인해 다음 답변에 마커를 흉내내거나 응답 품질이 저하.
            let cleaned: string = text.replace(/<!--(?:PROGRESS|REQID|ROUTE|REPORT_FILE|CLIENT_CALL|DS_RESULT|SOURCE|XRPLAN|XRCOMPARE):[\s\S]*?-->|<!--TRANSIENT-->/g, '').trim();
            // 미완성 마커 트레일 방어 — 스트림 절단/비정상 종료로 '-->' 가 안 온 마커가 끝에 남으면
            // (뒤쪽에 '-->' 가 전혀 없는 경우에만) 표시/히스토리에서 잘라낸다. ACTION/CHOICES/CHART 등
            // 완결 마커는 finishStream 처리를 위해 content 에 남아야 하므로 건드리지 않는다.
            cleaned = cleaned.replace(/<!--[A-Z_]+:(?:(?!-->)[\s\S])*$/, '').trim();

            let last: ChatMessage = this.messages[this.messages.length - 1];
            if (last && last.role === 'assistant') { last.content = cleaned; }

            // 실제 본문 있을 때만 렌더 (없으면 typing 라벨 유지)
            if (cleaned.length > 0 && this.streamingEl) {
                this._renderMarkdownInto(this.streamingEl, cleaned);
            }
            this._scrollToBottom();
        }

        /** 진행 상태 초기화: 새 스트림 진입 · 스트림 종료 시 호출. */
        private _resetProgressState(): void {
            this._progressState = { llmRoundCount: 0, currentBaseLabel: '' };
        }

        /** SSE 누적 문자열에서 마지막 PROGRESS 마커 payload 파싱. 없으면 null
         *  형식: {step, name?} · 레거시는 {step, msg} */
        private _extractLatestProgressPayload(text: string): { step?: string; name?: string; msg?: string } | null {
            if (!text || text.indexOf('<!--PROGRESS:') < 0) return null;
            let re = /<!--PROGRESS:(\{[^]*?\})-->/g;
            let m: RegExpExecArray | null;
            let last: any = null;
            while ((m = re.exec(text)) !== null) {
                try {
                    let p = JSON.parse(m[1]);
                    if (p && typeof p === 'object') last = p;
                } catch (e) { /* malformed 는 skip */ }
            }
            return last;
        }

        /** payload → 표시 라벨 조립 (경과 시간 미포함 · 기본 문구만)
         *  · llm    : 1라운드는 initial, 2라운드+ 는 reflect
         *  · tool   : 서버 도구명 → TOOL_GROUP 매핑으로 그룹 라벨 반환
         *  · answer : progressAnswer 조회
         *  · msg 만 있음 : 그대로 반환 */
        private _progressLabel(payload: { step?: string; name?: string; msg?: string }): string {
            if (!payload) return '';
            if (!payload.step && payload.msg) return payload.msg;

            switch (payload.step) {
                case 'llm': {
                    this._progressState.llmRoundCount++;
                    if (this._progressState.llmRoundCount === 1) return this._t.progressLlmInitial || 'Understanding request';
                    return this._t.progressLlmReflect || 'Synthesizing results';
                }
                case 'tool': {
                    let name = payload.name || '';
                    let groupKey = TOOL_GROUP[name] || 'progressGroupOther';
                    return this._t[groupKey] || this._t.progressGroupOther || '';
                }
                case 'answer':
                    return this._t.progressAnswer || 'Composing answer';
                case 'client_call':
                    return (this._t.progressClientCall || 'Running report function') + (payload.name ? ': ' + payload.name : '');
                default:
                    return payload.msg || '';
            }
        }

        /** 진행 라벨 출력 (3점 웨이브 애니메이션 + 텍스트)
         *  빈 말풍선 문제 해결 + 사용자에게 "진행 중" 시각 신호 제공.
         *  span 3개는 .chat-typing span 규칙으로 스태거 애니메이션 적용 · label 은 i 태그로 규칙 미적용. */
        private _setTypingLabel(msg: string): void {
            if (!this.typingEl) return;
            this._clearElement(this.typingEl);
            let dot1: HTMLSpanElement = document.createElement('span');
            let dot2: HTMLSpanElement = document.createElement('span');
            let dot3: HTMLSpanElement = document.createElement('span');
            let label: HTMLElement = document.createElement('i');
            label.className = 'chat-progress-label';
            label.textContent = msg;
            this.typingEl.appendChild(dot1);
            this.typingEl.appendChild(dot2);
            this.typingEl.appendChild(dot3);
            this.typingEl.appendChild(label);
        }

        /** HTTP status → 사용자 친화적 i18n 메시지. 401/403 은 인증 안내, 그 외는 일반 서버 오류. */
        private _buildHttpErrorMessage(status: number): string {
            if (status === 401 || status === 403) {
                return this._t.errorUnauthorized || '로그인 세션이 만료되었거나 접근 권한이 없습니다. 페이지를 새로고침하거나 다시 로그인한 뒤 시도해 주세요.';
            }
            let base = this._t.errorServer || '서버에서 응답을 받을 수 없습니다. 잠시 후 다시 시도해 주세요.';
            return base + ' (HTTP ' + status + ')';
        }

        /**
         * 서버 SSE error 이벤트 페이로드 → 사용자 친화적 메시지.
         *  - {code} 가 알려진 코드면 i18n 매핑 (DATA_EXPIRED 등)
         *  - 그 외에는 message 필드 그대로
         */
        private _mapServerError(errObj: any): string {
            if (!errObj) return '';
            if (errObj.code === 'DATA_EXPIRED') {
                return this._t.errorDataExpired || '분석 데이터가 만료되어 다시 조회가 필요합니다. \'다시 조회\' 버튼을 눌러 주세요.';
            }
            return errObj.message || errObj.code || '';
        }

        finishStream(): void {
            this._cancelKey = "";   // 정상 종료 — 서버 취소 대상 아님 (취소 경로는 cancelStream 이 먼저 키를 회수)
            this.isStreaming = false;
            this._updateSendBtnsUI();
            this._resetProgressState();
            if (this.typingEl && this.typingEl.parentNode) { this.typingEl.parentNode.removeChild(this.typingEl); this.typingEl = null; }

            // 데이터소스 도구 결과(DS_RESULT)는 CLIENT_CALL 연속 요청 전에 먼저 반영 — 재요청의 uploadPaths 에 실려야 한다
            try { this._processDsResults(); } catch (e: any) { try { console.warn('[chat] _processDsResults failed:', e); } catch (x: any) { } }

            // 스크립트 도구 실행 요청(CLIENT_CALL) — 이 응답은 본문 없이 끝났다. 도구를 실행하고 결과를 붙여 자동 재요청한다.
            // 재요청이 시작되면 새 스트리밍 버블이 열리므로 아래 마커 처리기는 돌지 않는다.
            if (this._pendingClientCall) {
                let call = this._pendingClientCall;
                this._pendingClientCall = null;
                try { this._processClientCall(call); return; }
                catch (e: any) { try { console.warn('[chat] _processClientCall failed:', e); } catch (x: any) { } }
            }
            if (this._onStreamDoneOnce) { let cb = this._onStreamDoneOnce; this._onStreamDoneOnce = null; try { cb(); } catch (e: any) { } }
            // 최종 답변 도착 — 이 턴에 실행된 스크립트 도구 요약을 히스토리용으로 저장하고, 마커에 실려온 액션을 되살린다.
            if (this._turnToolSummary.length > 0 || this._carriedActions.length > 0) {
                let lastMsg = this.messages[this.messages.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                    if (this._turnToolSummary.length > 0) {
                        let summary = '[script tools] ' + this._turnToolSummary.join(' | ');
                        lastMsg.toolSummary = summary.length > 300 ? summary.substring(0, 299) + '…' : summary;
                    }
                    for (let i = 0; i < this._carriedActions.length; i++) {
                        lastMsg.content += '<!--ACTION:' + JSON.stringify(this._carriedActions[i]) + '-->';
                    }
                }
                this._turnToolSummary = [];
                this._carriedActions = [];
            }

            // 마커 처리기 — 하나가 예외로 죽어도 나머지는 진행 (마커 원문 잔존 방지)
            // 보고서 핸드오프 마커 처리 (ROUTE — 2026-09-09, 제거된 보고서 버튼 대체)
            try { this._processRoute(); } catch (e: any) { try { console.warn('[chat] _processRoute failed:', e); } catch (x: any) { } }
            // 서버 액션 마커 처리
            try { this._processDsResults(); } catch (e: any) { try { console.warn('[chat] _processDsResults failed:', e); } catch (x: any) { } }
            try { this._processActions(); } catch (e: any) { try { console.warn('[chat] _processActions failed:', e); } catch (x: any) { } }
            // 선택형 버튼 마커 처리 (CHOICES)
            try { this._processChoices(); } catch (e: any) { try { console.warn('[chat] _processChoices failed:', e); } catch (x: any) { } }
            // 분석 보고서 마커 처리 (REPORT_FILE — R2)
            try { this._processReportFiles(); } catch (e: any) { try { console.warn('[chat] _processReportFiles failed:', e); } catch (x: any) { } }
            // 인라인 차트 마커 처리 (CHART)
            try { this._processCharts(); } catch (e: any) { try { console.warn('[chat] _processCharts failed:', e); } catch (x: any) { } }
            // 타 보고서 데이터 출처 카드 (SOURCE) — 근거 표시 + [보고서 열기]
            try { this._processSources(); } catch (e: any) { try { console.warn('[chat] _processSources failed:', e); } catch (x: any) { } }
            // 타 보고서 실행 승인 카드 (XRPLAN) — [가져오기] 승인 시 continuation 재요청
            try { this._processPlans(); } catch (e: any) { try { console.warn('[chat] _processPlans failed:', e); } catch (x: any) { } }
            // 타 보고서 비교 후보 카드 (XRCOMPARE) — [이 보고서로 비교] 선택 시 compare 를 실어 continuation 재요청 (2026-10-29)
            try { this._processCompares(); } catch (e: any) { try { console.warn('[chat] _processCompares failed:', e); } catch (x: any) { } }
            // 서버가 TRANSIENT 로 표시한 답은 화면에만 남기고 다음 턴 history 에서 뺀다
            if (this._pendingTransient) {
                this._pendingTransient = false;
                let lastA = this.messages[this.messages.length - 1];
                if (lastA && lastA.role === 'assistant') { lastA.transient = true; }
            }

            this.streamingEl = null;
            this._scrollToBottom();
        }

        // ═══════════════════════════════════════
        //  타 보고서 데이터 참조 (SOURCE 마커 · crossReport* 요청 파라미터) — 데이터_코파일럿_타보고서데이터참조_설계.md
        // ═══════════════════════════════════════

        /** 현재 적용되는 타 보고서 참조 설정 — 런타임 set* > 컴포넌트 옵션 (접근방식_설계_2026-10-23, 옵션 재정의).
         *  codes = 가져올 데이터(항목 접미사 !execute 포함 원문, 서버가 파싱; 비면 가져오기 끔) · access = CONFIRM | EXECUTE ·
         *  findScope = IN | ALL · findCodes = IN 범위(폴더·보고서 코드) · enabled = codes 있음 || ALL || findCodes 있음 */
        private _crossSetting(): { codes: string[]; access: string; findScope: string; findCodes: string[]; enabled: boolean } {
            let codes = this._codesOverride ? this._codesOverride.slice() : this._splitCodes(String(this.config.CrossReportCodes || ''));
            let access = String(this._accessOverride || this.config.CrossReportAccess || 'CONFIRM').trim().toUpperCase();
            if (access !== 'EXECUTE') access = 'CONFIRM';   // 자동 모드 없음 — 둘 중 하나만
            let findScope: string; let findCodes: string[];
            if (this._findOverride) { findScope = this._findOverride.scope; findCodes = this._findOverride.codes.slice(); }
            else {
                findScope = String(this.config.FindReportScope || 'IN').trim().toUpperCase();
                findCodes = this._splitCodes(String(this.config.FindReportCodes || ''));
            }
            if (findScope !== 'ALL') findScope = 'IN';
            let enabled = codes.length > 0 || findScope === 'ALL' || findCodes.length > 0;
            return { codes: codes, access: access, findScope: findScope, findCodes: findCodes, enabled: enabled };
        }
        private _splitCodes(raw: string): string[] {
            let out: string[] = [];
            let parts = String(raw || '').split(',');
            for (let i = 0; i < parts.length; i++) { let c = parts[i].trim(); if (c && out.indexOf(c) < 0) out.push(c); }
            return out;
        }
        private _cleanList(codes?: string[]): string[] {
            let list: string[] = [];
            if (codes && codes.length) { for (let i = 0; i < codes.length; i++) { let c = String(codes[i] || '').trim(); if (c && list.indexOf(c) < 0) list.push(c); } }
            return list;
        }

        /** 가져올 다른 보고서 데이터 (옵션 CrossReportCodes 보다 우선). 데이터 코드 · 보고서 코드 · 폴더 코드(그 폴더 보고서 전부) · '보고서코드:데이터코드';
         *  항목 뒤 '!execute' = 승인 카드 없이 즉시 실행. 빈 배열 = 가져오기 끔. */
        setCrossReportCodes(codes: string[]): void {
            this._codesOverride = this._cleanList(codes);
            if (this._codesOverride.length === 0) this._crossSources = {};
            else this._maybeSuggestFromCrossOnly();
        }
        /** 보고서 안내 범위 (옵션 FindReportScope/FindReportCodes 보다 우선). 'ALL' = 권한 있는 전체 보고서, 'IN' = codes 의 폴더·보고서 코드(비면 안내 끔).
         *  안내는 데이터를 실행하지 않고 "이 보고서에서 확인하세요" 카드(조건 채운 [보고서 열기])를 낸다. */
        setFindReportScope(scope: 'IN' | 'ALL', codes?: string[]): void {
            let sc = String(scope || 'IN').trim().toUpperCase() === 'ALL' ? 'ALL' : 'IN';
            this._findOverride = { scope: sc, codes: sc === 'ALL' ? [] : this._cleanList(codes) };
            if (sc === 'ALL' || this._findOverride.codes.length > 0) this._maybeSuggestFromCrossOnly();
        }
        /** 가져올 데이터의 기본 접근 — 'CONFIRM'(승인 카드 뒤 실행, 기본) | 'EXECUTE'(즉시). 항목 접미사 !execute 는 이 값보다 우선. 옵션 CrossReportAccess 보다 우선 */
        setCrossReportAccess(mode: 'CONFIRM' | 'EXECUTE'): void {
            let m = String(mode || '').trim().toUpperCase();
            this._accessOverride = (m === 'EXECUTE') ? 'EXECUTE' : 'CONFIRM';
        }
        /** 현재 적용 중인 타 보고서 참조 설정 */
        getCrossReportSettings(): { codes: string[]; access: string; findScope: string; findCodes: string[]; enabled: boolean } {
            let s = this._crossSetting();
            return { codes: s.codes.slice(), access: s.access, findScope: s.findScope, findCodes: s.findCodes.slice(), enabled: s.enabled };
        }

        /** 요청 FormData 에 crossReportCodes · crossReportAccess · findReportScope/Codes · crossReportSources (+ reportCode) 동봉. OFF 면 아무것도 넣지 않는다.
         *  부가 기능이므로 어떤 예외도 전송을 막지 않는다 — 실패하면 콘솔 경고만 남기고 cross 파라미터 없이 보낸다.
         *  @param reportCodeSent 호출부가 이미 reportCode 를 넣었는지 (FormData.has 에 의존하지 않는다) */
        private _appendCrossReportParams(formData: FormData, reportCodeSent: boolean): void {
            try {
                let s = this._crossSetting();
                if (!s.enabled) return;
                // 가져올 데이터(항목 접미사 !execute 포함 원문) · 기본 접근 · 보고서 안내 범위 (2026-10-23 옵션 재정의 — 모드 값 없음)
                if (s.codes.length > 0) formData.append('crossReportCodes', s.codes.join(','));
                formData.append('crossReportAccess', s.access);
                formData.append('findReportScope', s.findScope);
                if (s.findScope === 'IN' && s.findCodes.length > 0) formData.append('findReportCodes', s.findCodes.join(','));
                let prev: any[] = [];
                for (let k in this._crossSources) {
                    if (!this._crossSources.hasOwnProperty(k) || !this._crossSources[k]) continue;
                    let cs = this._crossSources[k];
                    let entry: any = { code: cs.code, reportCode: cs.reportCode || '', params: cs.params || {} };
                    if (cs.approved) entry.approved = true;   // 사용자가 승인한 조건 — 서버가 승인 카드 없이 실행/attach
                    if (cs.compare) entry.compare = cs.compare;   // 비교 카드에서 고른 키 짝·집계 단위 — 서버가 [Join Keys] 섹션을 만든다 (2026-10-29)
                    prev.push(entry);
                }
                if (prev.length > 0) formData.append('crossReportSources', JSON.stringify(prev));
                if (!reportCodeSent) {
                    let reportCode = this._resolveReportCode();
                    if (reportCode) formData.append('reportCode', reportCode);
                }
            } catch (e: any) {
                try { console.warn('[chat] cross-report params skipped:', e); } catch (x: any) { }
            }
        }

        /** 서버 <!--SOURCE:{code,reportCode,reportName,folderName,dataName,params,paramLabels,rowCount,builtAt,cached,mode,match,table}--> →
         *  답변 아래 근거 카드. [보고서 열기](Dialog | PortalTab) · [이 조건으로 다시 질문](입력창 채우기, 즉시 전송 금지). */
        private _processSources(): void {
            if (!this.messagesEl) return;
            let sources: any[] = this._pendingSources;
            this._pendingSources = [];
            let last = this.messages[this.messages.length - 1];
            if (sources.length === 0 && last && last.role === 'assistant' && last.content.indexOf('<!--SOURCE:') >= 0) {
                // 캡처를 거치지 않은 경로(직접 appendMessage 등) 폴백
                let pattern = /<!--SOURCE:([\s\S]*?)-->/g;
                let m: RegExpExecArray | null;
                while ((m = pattern.exec(last.content)) !== null) { try { let s = JSON.parse(m[1]); if (s && s.code) sources.push(s); } catch (e: any) { } }
                last.content = last.content.replace(/<!--SOURCE:[\s\S]*?-->/g, '').trim();
            }
            if (sources.length === 0) return;
            // 다음 턴 재attach 용으로 기억 (같은 데이터는 최신 params 로 덮어씀). 키는 보고서:코드 — 같은 코드의 복사 보고서를 따로 둔다.
            // 안내(guide) 카드는 실행된 데이터가 아니므로 기억하지 않는다. 승인(approved)으로 실행된 데이터는 다음 턴에도 승인 표식을 유지한다 (2026-10-23)
            let allGuide = true;
            let allScreen = true;
            for (let i = 0; i < sources.length; i++) {
                let s = sources[i];
                if (String(s.access || '') === 'guide') { allScreen = false; continue; }
                allGuide = false;
                // 현재 화면 데이터(loadScreenData, mode=SCREEN)는 다음 턴에 crossReportSources 로 되돌리지 않는다 — 원장 데이터가 아니다 (기간 비교 설계 2판 D8)
                if (String(s.mode || '') === 'SCREEN') continue;
                allScreen = false;
                let rc = String(s.reportCode || '');
                let key = String(s.key || (rc ? rc + ':' + String(s.code) : String(s.code)));
                let prevEntry = this._crossSources[key];
                let approved = String(s.access || '') === 'approved' || !!(prevEntry && prevEntry.approved);
                this._crossSources[key] = { code: String(s.code), reportCode: rc, params: s.params || {}, approved: approved, compare: prevEntry && prevEntry.compare ? prevEntry.compare : undefined };   // compare 는 다음 턴에도 유지 — 후속 질문도 같은 키로 JOIN (2026-10-29)
            }
            let msgs = this.messagesEl.querySelectorAll('.chat-msg-assistant');
            let lastWrapper = msgs.length > 0 ? msgs[msgs.length - 1] : null;
            if (!lastWrapper) return;

            let self = this;
            let card = document.createElement('div');
            card.className = 'chat-sources';
            // 부모(.chat-msg-assistant)가 flex 컬럼이라 폭이 내용에 맞춰 줄고 상위 text-align 이 상속될 수 있다 — 가득 채우고 왼쪽 정렬을 고정한다
            card.style.cssText = 'align-self:stretch;width:100%;box-sizing:border-box;text-align:left;margin-top:8px;padding:8px 10px;border:1px solid #E1E1E5;border-radius:8px;background:#FFFFFF;font-size:0.82em;color:#333;';
            // 안내 카드(전부 guide)는 제목 줄 없이 보고서 행부터 — 본문이 이미 "…에서 확인할 수 있습니다" 라고 말하므로 중복 (2026-10-24 지시). 근거 카드만 제목을 둔다
            if (!allGuide) {
                let title = document.createElement('div');
                title.style.cssText = 'text-align:left;font-weight:600;color:#18181B;margin-bottom:4px;';
                title.appendChild(this._icon('attach'));
                title.appendChild(document.createTextNode(allScreen ? (this._t.screenSourceTitle || 'Sources (this screen)') : (this._t.sourceTitle || 'Sources (other reports)')));
                card.appendChild(title);
            }

            for (let i = 0; i < sources.length; i++) {
                let s = sources[i];
                let row = document.createElement('div');
                row.style.cssText = 'text-align:left;padding:4px 0;' + (i > 0 ? 'border-top:1px dashed #E1E1E5;' : '');
                // 1줄: 폴더 › 보고서 › 데이터 · 행수 · 시각
                let head = document.createElement('div');
                head.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;justify-content:flex-start;text-align:left;';
                let name = document.createElement('span');
                name.style.cssText = 'font-weight:600;';
                let isScreen = String(s.mode || '') === 'SCREEN';   // 현재 화면 데이터 재실행(loadScreenData) — 보고서 경로 대신 "현재 화면 › 그리드"
                let path = isScreen
                    ? (this._t.screenSourceName || 'This screen') + (s.dataName ? ' › ' + String(s.dataName) : '')
                    : (s.folderName ? String(s.folderName) + ' › ' : '') + String(s.reportName || s.reportCode || '') + (s.dataName ? ' › ' + String(s.dataName) : '');
                name.appendChild(this._icon('doc'));
                name.appendChild(document.createTextNode(path));
                head.appendChild(name);
                let meta = document.createElement('span');
                meta.style.cssText = 'color:#737377;';
                let metaText = '';
                if (typeof s.rowCount === 'number' && s.rowCount >= 0) metaText += s.rowCount.toLocaleString('en-US') + (this._t.sourceRows || ' rows');
                if (s.builtAt) metaText += (metaText ? ' · ' : '') + this._shortTime(String(s.builtAt)) + (s.cached ? ' (' + (this._t.sourceCached || 'cached') + ')' : '');
                if (typeof s.match === 'number') metaText += (metaText ? ' · ' : '') + 'match ' + s.match;
                let isGuide = String(s.access || '') === 'guide';
                if (isGuide && !allGuide) metaText += (metaText ? ' · ' : '') + (this._t.sourceGuideBadge || 'report guide');
                if (isGuide && s.related) metaText += (metaText ? ' · ' : '') + (this._t.sourceRelated || 'similar report');
                meta.textContent = metaText;
                head.appendChild(meta);
                row.appendChild(head);
                // 안내 카드: 왜 이 보고서가 답이 되는지 — 등록 요약(summary) · 검색에서 걸린 문장(matchedText) (2026-10-24 §12-3)
                if (isGuide) {
                    if (s.summary) {
                        let why = document.createElement('div');
                        why.style.cssText = 'text-align:left;color:#555;margin:2px 0 0 18px;';
                        why.textContent = (this._t.sourceGuideReason || 'Why') + ': ' + String(s.summary);
                        row.appendChild(why);
                    }
                    if (s.matchedText) {
                        let mt = document.createElement('div');
                        mt.style.cssText = 'text-align:left;color:#737377;margin:2px 0 0 18px;font-style:italic;';
                        mt.textContent = (this._t.sourceGuideMatched || 'Matched') + ': ' + String(s.matchedText);
                        row.appendChild(mt);
                    }
                }
                // 2줄: 조건 — 안내 카드는 사용자가 말한 조건(userParams)만 "열기 조건" 으로, 없으면 생략 (2026-10-24 §12-2). 근거 카드는 적용 조건 전부
                let condText = '';
                if (isScreen && Array.isArray(s.conditions) && s.conditions.length > 0) {
                    // 현재 화면 카드: 같은 화면의 두 조건(현재·비교)을 한 장에 두 줄로 (기간 비교 설계 2판 D8)
                    for (let ci = 0; ci < s.conditions.length; ci++) {
                        let c = s.conditions[ci] || {};
                        let text = this._describeSourceParams({ params: c.params || {}, paramLabels: s.paramLabels });
                        if (!text) continue;
                        // label: current/compare = 비교 두 줄, query = 조건만 바꾼 단독 조회 한 줄(서버가 답 끝에 정한다, 2026-10-30)
                        let lbl = String(c.label || '');
                        let labelText = lbl === 'current' ? (this._t.screenCondCurrent || 'Current')
                            : lbl === 'query' ? (this._t.screenCondQuery || 'Conditions')
                            : (this._t.screenCondCompare || 'Compared');
                        let line = document.createElement('div');
                        line.style.cssText = 'text-align:left;color:#555;margin:2px 0 ' + (ci === s.conditions.length - 1 ? '4px' : '0') + ' 18px;';
                        line.textContent = labelText + ': ' + text;
                        row.appendChild(line);
                    }
                } else {
                condText = isGuide
                    ? this._describeSourceParams({ params: s.userParams || {}, paramLabels: s.paramLabels, paramDisplay: s.paramDisplay })
                    : this._describeSourceParams(s);
                if (condText) {
                    let cond = document.createElement('div');
                    cond.style.cssText = 'text-align:left;color:#555;margin:2px 0 4px 18px;';
                    cond.textContent = (isGuide ? (this._t.sourceOpenCond || 'Opens with') : (this._t.sourceConditions || 'Conditions')) + ': ' + condText;
                    let descText = this._describeSourceParamDescs(s);
                    if (descText) { cond.title = descText; cond.style.cursor = 'help'; }
                    row.appendChild(cond);
                }
                }
                // 3줄: 버튼
                let btnRow = document.createElement('div');
                btnRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-left:18px;justify-content:flex-start;text-align:left;';
                let openBtn = document.createElement('button');
                openBtn.style.cssText = 'padding:4px 10px;border:1px solid #18181B;border-radius:6px;background:#FFFFFF;color:#18181B;font-size:0.95em;font-weight:600;cursor:pointer;';
                openBtn.textContent = this._t.sourceOpen || 'Open report';
                // PortalTab 모드에서 포털 탭이 없어도 버튼은 산다 — popupView 새 창으로 연다 (2026-10-20). 비활성화하지 않는다.
                (function (src: any) {
                    openBtn.addEventListener('click', function () { self._openSourceReport(src); });
                })(s);
                // [이 조건으로 다시 질문] 은 제거했다 — 쓰이지 않는다(2026-10-29 사용자 지시). 현재 화면 카드에는 [보고서 열기] 도 없다(이미 그 보고서를 보고 있다)
                if (!isScreen) { btnRow.appendChild(openBtn); row.appendChild(btnRow); }
                card.appendChild(row);
            }
            lastWrapper.appendChild(card);
        }

        /** 서버 <!--XRPLAN:{key,code,reportCode,reportName,folderName,dataName,params,paramLabels,paramDisplay,cached,requestId,round,assistant,serverResults}--> →
         *  실행 승인 카드. [가져오기] = 승인 표식을 붙여 continuation 재요청(직전 질문·이력 재사용, 사용자 메시지 중복 없음) ·
         *  [보고서 열기] = 조건 전달해 보고서 열기 — 승인 뒤에도, 새 질문이 시작된 뒤에도 항상 살아 있다(비활성화하지 않음). 조건을 바꾸려면 질문을 고쳐 다시 보내면 된다(2026-10-24: [조건 수정] 버튼 제거).
         *  플랜 설명 assistant 메시지는 transient 로 표시해 다음 턴 history 에서 뺀다 (접근방식_설계_2026-10-23 §4). */
        private _processPlans(): void {
            if (!this.messagesEl) return;
            let plans: any[] = this._pendingPlans;
            this._pendingPlans = [];
            if (plans.length === 0) return;
            let last = this.messages[this.messages.length - 1];
            if (last && last.role === 'assistant') { last.transient = true; }
            let msgs = this.messagesEl.querySelectorAll('.chat-msg-assistant');
            let lastWrapper = msgs.length > 0 ? msgs[msgs.length - 1] : null;
            if (!lastWrapper) return;
            this._fillEmptyCardLead(lastWrapper, this._t.planLead || '');
            let self = this;
            let turn = this._turnSeq;
            let cards: { card: HTMLElement; buttons: HTMLButtonElement[]; status: HTMLElement }[] = [];
            let disableAll = function (label: string) {
                for (let c = 0; c < cards.length; c++) {
                    for (let b = 0; b < cards[c].buttons.length; b++) { let btn = cards[c].buttons[b]; btn.disabled = true; btn.style.opacity = '0.5'; btn.style.cursor = 'default'; }
                    if (label && !cards[c].status.textContent) cards[c].status.textContent = label;
                }
            };
            for (let i = 0; i < plans.length; i++) {
                let plan = plans[i];
                let card = document.createElement('div');
                card.className = 'chat-plan';
                card.style.cssText = 'align-self:stretch;width:100%;box-sizing:border-box;text-align:left;margin-top:8px;padding:8px 10px;border:1px solid #E1E1E5;border-radius:8px;background:#FFFFFF;font-size:0.82em;color:#333;';   // 승인 카드는 청록 계열 — 근거 카드(파랑)·경고(주황)와 구분 (2026-10-27 사용자 지시)
                let title = document.createElement('div');
                title.style.cssText = 'text-align:left;font-weight:600;color:#18181B;margin-bottom:4px;';
                title.appendChild(this._icon('help'));
                title.appendChild(document.createTextNode(this._t.planTitle || 'Fetch this data?'));
                card.appendChild(title);
                let head = document.createElement('div');
                head.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;text-align:left;';
                let name = document.createElement('span');
                name.style.cssText = 'font-weight:600;';
                let path = (plan.folderName ? String(plan.folderName) + ' › ' : '') + String(plan.reportName || plan.reportCode || '') + (plan.dataName ? ' › ' + String(plan.dataName) : '');
                name.appendChild(this._icon('doc'));
                name.appendChild(document.createTextNode(path));
                head.appendChild(name);
                let meta = document.createElement('span');
                meta.style.cssText = 'color:#737377;';
                meta.textContent = plan.cached ? (this._t.sourceCached || 'cached') : this._planEstimateText(plan.estimate);
                head.appendChild(meta);
                card.appendChild(head);
                let condText = this._describeSourceParams(plan);
                if (condText) {
                    let cond = document.createElement('div');
                    cond.style.cssText = 'text-align:left;color:#555;margin:2px 0 4px 18px;';
                    cond.textContent = (this._t.sourceConditions || 'Conditions') + ': ' + condText;
                    let descText = this._describeSourceParamDescs(plan);
                    if (descText) { cond.title = descText; cond.style.cursor = 'help'; }
                    card.appendChild(cond);
                }
                let btnRow = document.createElement('div');
                btnRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-left:18px;align-items:center;text-align:left;';
                let fetchBtn = document.createElement('button');
                fetchBtn.style.cssText = 'padding:4px 10px;border:1px solid #18181B;border-radius:6px;background:#18181B;color:#FFFFFF;font-size:0.95em;font-weight:600;cursor:pointer;';
                fetchBtn.textContent = this._t.planFetch || 'Fetch';
                let openBtn = document.createElement('button');
                openBtn.style.cssText = 'padding:4px 10px;border:1px solid #D4D4D8;border-radius:6px;background:#FFFFFF;color:#3F3F46;font-size:0.95em;cursor:pointer;';
                openBtn.textContent = this._t.planOpenOnly || 'Open report';
                let status = document.createElement('span');
                status.style.cssText = 'color:#737377;';
                let entry = { card: card, buttons: [fetchBtn], status: status };   // openBtn 은 비활성화 대상이 아니다 — 가져온 뒤에도 보고서는 열 수 있어야 한다
                cards.push(entry);
                (function (p: any, e: { card: HTMLElement; buttons: HTMLButtonElement[]; status: HTMLElement }) {
                    fetchBtn.addEventListener('click', function () {
                        if (self.isStreaming) return;
                        if (self._turnSeq !== turn) { disableAll(self._t.planStale || ''); return; }   // 새 질문이 시작됐으면 옛 이력으로 재요청하지 않는다
                        disableAll('');
                        e.status.textContent = self._t.planFetching || 'Approved · fetching…';
                        self._approvePlan(p, e.status);
                    });
                    openBtn.addEventListener('click', function () { self._openSourceReport(p); });
                })(plan, entry);
                btnRow.appendChild(fetchBtn);
                btnRow.appendChild(openBtn);
                btnRow.appendChild(status);
                card.appendChild(btnRow);
                lastWrapper.appendChild(card);
            }
            this._scrollToBottom();
        }

        /** 카드만 온 답의 안내 한 줄 — 서버는 카드로 끝나는 턴에 LLM 을 다시 부르지 않고 본문 없이 카드만 보낸다(2026-11-03 P1-2, 사용자 결정 D3: 문장은 화면 i18n).
         *  말풍선이 비어 있을 때만 쓴다(모델이 쓴 본문이 있으면 그대로). 카드 턴 답은 transient 라 다음 턴 history 에는 실리지 않는다. */
        private _fillEmptyCardLead(wrapper: Element, lead: string): void {
            if (!lead) return;
            let bubble = wrapper.querySelector('.chat-bubble-assistant') as HTMLElement | null;
            if (!bubble || (bubble.textContent || '').trim().length > 0) return;
            this._renderMarkdownInto(bubble, lead);   // 글 카드(.dc-ans)로 — 다른 답변과 같은 모양 (2026-11-11)
            let last = this.messages[this.messages.length - 1];
            if (last && last.role === 'assistant' && !last.content) { last.content = lead; }
        }

        /** [가져오기] — 승인 표식(crossReportSources[].approved)을 붙이고, 플랜 라운드의 assistant(tool_calls)·서버 결과를 꼬리로 continuation 재요청.
         *  서버는 꼬리의 {pending:true} 결과를 실제 적재 결과로 치환해 모델이 처음부터 실행이었던 것처럼 이어 간다. 사용자 메시지는 _lastUserMessage 하나뿐이다. */
        private _approvePlan(plan: any, status: HTMLElement): void {
            let key = String(plan.key || '');
            if (!key || !plan.assistant) return;
            this._crossSources[key] = { code: String(plan.code || ''), reportCode: String(plan.reportCode || ''), params: plan.params || {}, approved: true, compare: plan.compare || undefined };   // compare 는 비교 카드([이 보고서로 비교])가 붙인다 (2026-10-29)
            // 같은 라운드의 꼬리가 이미 들어 있으면(같은 응답의 두 번째 플랜 승인) 다시 붙이지 않는다 — tool_call id 로 판별
            let firstId = '';
            try { firstId = String(plan.assistant.tool_calls[0].id || ''); } catch (e: any) { }
            let already = false;
            for (let i = 0; i < this._turnToolTail.length; i++) {
                let m = this._turnToolTail[i];
                if (m && m.role === 'tool' && firstId && String(m.tool_call_id || '') === firstId) { already = true; break; }
            }
            if (!already) {
                let tail: any[] = [plan.assistant];
                let sr: any[] = plan.serverResults || [];
                for (let i = 0; i < sr.length; i++) {
                    if (sr[i] && sr[i].tool_call_id) tail.push({ role: 'tool', tool_call_id: sr[i].tool_call_id, content: String(sr[i].content == null ? '' : sr[i].content) });
                }
                this._turnToolTail = this._turnToolTail.concat(tail);
            }
            this._continuationDepth++;
            let self = this;
            let turn = this._turnSeq;
            let done = function () {
                if (self._turnSeq !== turn || !status) return;
                status.classList.add('dc-ok'); status.innerHTML = '<i></i>'; status.appendChild(document.createTextNode(self._t.planApproved || 'Approved'));
            };
            this._onStreamDoneOnce = done;
            this._doStreamRequest(this._lastUserMessage, this._lastHistory, {
                of: String(plan.requestId || ''), round: Number(plan.round) || 0, depth: this._continuationDepth, tail: this._turnToolTail
            });
        }
        /** 서버 <!--XRCOMPARE:{candidates:[{key,code,reportCode,reportName,folderName,dataName,params,paramLabels,paramDisplay,keys,measures,needs,grain,match}],requestId,round,assistant,serverResults}--> →
         *  타 보고서 비교 후보 카드 한 장(행 N). [이 보고서로 비교] = compare(키 짝·집계 단위·측정값)를 붙여 _approvePlan 과 같은 continuation 재요청 ·
         *  [보고서 열기] = 기존 _openSourceReport(후보 행은 sourceBase 와 같은 꼴). 후보가 하나여도 카드를 거친다(사용자 확정 ③). 필수 조건이 비면(needs) 버튼 비활성.
         *  새 질문이 시작되면(턴 변경) 카드는 만료. 2026-10-29 데이터_코파일럿_타보고서비교분석_설계 D2. */
        private _processCompares(): void {
            if (!this.messagesEl) return;
            let payloads: any[] = this._pendingCompares;
            this._pendingCompares = [];
            if (payloads.length === 0) return;
            let last = this.messages[this.messages.length - 1];
            if (last && last.role === 'assistant') { last.transient = true; }
            let msgs = this.messagesEl.querySelectorAll('.chat-msg-assistant');
            let lastWrapper = msgs.length > 0 ? msgs[msgs.length - 1] : null;
            if (!lastWrapper) return;
            this._fillEmptyCardLead(lastWrapper, this._t.compareLead || '');
            let self = this;
            let turn = this._turnSeq;
            let unitOf = function (u: string): string {
                if (u === 'day') return self._t.grainDay || 'day';
                if (u === 'month') return self._t.grainMonth || 'month';
                if (u === 'year') return self._t.grainYear || 'year';
                return u;
            };
            for (let pi = 0; pi < payloads.length; pi++) {
                let payload = payloads[pi];
                let cands: any[] = Array.isArray(payload.candidates) ? payload.candidates : [];
                if (cands.length === 0) continue;
                let card = document.createElement('div');
                card.className = 'chat-plan chat-compare';
                card.style.cssText = 'align-self:stretch;width:100%;box-sizing:border-box;text-align:left;margin-top:8px;padding:8px 10px;border:1px solid #E1E1E5;border-radius:8px;background:#FFFFFF;font-size:0.82em;color:#333;';
                let title = document.createElement('div');
                title.style.cssText = 'text-align:left;font-weight:600;color:#18181B;margin-bottom:4px;';
                title.appendChild(this._icon('help'));
                title.appendChild(document.createTextNode(this._t.compareTitle || 'Which report should it be compared with?'));
                card.appendChild(title);
                let buttons: HTMLButtonElement[] = [];
                let statuses: HTMLElement[] = [];
                let disableAll = function (label: string) {
                    for (let b = 0; b < buttons.length; b++) { let btn = buttons[b]; btn.disabled = true; btn.style.opacity = '0.5'; btn.style.cursor = 'default'; }
                    if (label) { for (let s = 0; s < statuses.length; s++) { if (!statuses[s].textContent) statuses[s].textContent = label; } }
                };
                for (let i = 0; i < cands.length; i++) {
                    let cand = cands[i];
                    let row = document.createElement('div');
                    row.style.cssText = 'text-align:left;padding:6px 0 2px 0;' + (i > 0 ? 'border-top:1px solid #F1F1F3;margin-top:4px;' : '');
                    let head = document.createElement('div');
                    head.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;text-align:left;';
                    let name = document.createElement('span');
                    name.style.cssText = 'font-weight:600;';
                    let path = (cand.folderName ? String(cand.folderName) + ' › ' : '') + String(cand.reportName || cand.reportCode || '') + (cand.dataName ? ' › ' + String(cand.dataName) : '');
                    name.appendChild(this._icon('doc'));
                    name.appendChild(document.createTextNode(path));
                    head.appendChild(name);
                    let meta = document.createElement('span');
                    meta.style.cssText = 'color:#737377;';
                    let metaParts: string[] = [];
                    if (cand.match != null && cand.match !== '') metaParts.push((this._t.sourceMatch || 'match') + ' ' + String(cand.match) + '%');
                    if (cand.cached) metaParts.push(this._t.sourceCached || 'cached');
                    meta.textContent = metaParts.join(' · ');
                    head.appendChild(meta);
                    row.appendChild(head);
                    // 연결 키 — 화면 컬럼 ↔ 후보 컬럼, 소형 모델이 고른 짝은 (AI 추정)
                    let keys: any[] = Array.isArray(cand.keys) ? cand.keys : [];
                    let keyParts: string[] = [];
                    for (let k = 0; k < keys.length; k++) {
                        let kp = keys[k] || {};
                        keyParts.push(String(kp.screen || '') + ' ↔ ' + String(kp.target || '') + (String(kp.via || '') === 'llm' ? ' ' + (this._t.compareKeyGuess || '(AI guess)') : ''));
                    }
                    let keyLine = document.createElement('div');
                    keyLine.style.cssText = 'text-align:left;color:#555;margin:2px 0 0 18px;';
                    keyLine.textContent = (this._t.compareKeys || 'Join keys') + ': ' + keyParts.join(', ');
                    row.appendChild(keyLine);
                    // 화면 항목 중 이 보고서에 없는 것 — 그 단위로는 비교할 수 없다(예: 상품 단위 계획에 매장별 비교). 서버가 결정론으로 채운다 (2026-11-03)
                    let missing: any[] = Array.isArray(cand.missing) ? cand.missing : [];
                    if (missing.length > 0) {
                        let missLine = document.createElement('div');
                        missLine.style.cssText = 'text-align:left;color:#9A5B00;margin:2px 0 0 18px;';
                        missLine.textContent = String(this._t.compareMissing || 'Not in this report: {cols} - cannot compare at that level')
                            .replace('{cols}', missing.map(function (m: any) { return String(m); }).join(', '));
                        row.appendChild(missLine);
                    }
                    let measures: any[] = Array.isArray(cand.measures) ? cand.measures : [];
                    if (measures.length > 0) {
                        let mLine = document.createElement('div');
                        mLine.style.cssText = 'text-align:left;color:#555;margin:2px 0 0 18px;';
                        mLine.textContent = (this._t.compareMeasures || 'Values fetched') + ': ' + measures.map(function (m: any) { return String(m); }).join(', ');
                        row.appendChild(mLine);
                    }
                    // 적용 조건 — 화면 조건이 들어간 것은 그대로, 필수인데 빈 것은 (값 필요)
                    let needs: any[] = Array.isArray(cand.needs) ? cand.needs : [];
                    let condText = this._describeSourceParams(cand);
                    if (needs.length > 0) {
                        let labels = cand.paramLabels || {};
                        let needParts: string[] = [];
                        for (let n = 0; n < needs.length; n++) { let code = String(needs[n]); needParts.push((labels[code] ? String(labels[code]) : code) + '=' + (this._t.compareNeeds || '(value needed)')); }
                        condText = (condText ? condText + ' · ' : '') + needParts.join(' · ');
                    }
                    if (condText) {
                        let cond = document.createElement('div');
                        cond.style.cssText = 'text-align:left;color:#555;margin:2px 0 0 18px;';
                        cond.textContent = (this._t.sourceConditions || 'Conditions') + ': ' + condText;
                        let descText = this._describeSourceParamDescs(cand);
                        if (descText) { cond.title = descText; cond.style.cursor = 'help'; }
                        row.appendChild(cond);
                    }
                    // 집계 단위 문장 — 굵은 쪽으로 맞춘다(사용자 확정 ②). 같은 단위면 말하지 않는다
                    let grain = cand.grain || null;
                    let grainText = '';
                    if (grain && grain.unknown) grainText = this._t.compareGrainUnknown || 'The period unit could not be determined - compared as is';
                    else if (grain && grain.side === 'screen') grainText = String(this._t.compareGrainScreen || 'The current data is rolled up to {unit} totals before comparing').replace('{unit}', unitOf(String(grain.to || '')));
                    else if (grain && grain.side === 'target') grainText = String(this._t.compareGrainTarget || 'The fetched data is rolled up to {unit} totals before comparing').replace('{unit}', unitOf(String(grain.to || '')));
                    if (grainText) {
                        let gLine = document.createElement('div');
                        gLine.style.cssText = 'text-align:left;color:#3F3F46;margin:2px 0 0 18px;';
                        gLine.textContent = grainText;
                        row.appendChild(gLine);
                    }
                    let btnRow = document.createElement('div');
                    btnRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 0 18px;align-items:center;text-align:left;';
                    let runBtn = document.createElement('button');
                    runBtn.style.cssText = 'padding:4px 10px;border:1px solid #18181B;border-radius:6px;background:#18181B;color:#FFFFFF;font-size:0.95em;font-weight:600;cursor:pointer;';
                    runBtn.textContent = this._t.compareRun || 'Compare with this report';
                    if (needs.length > 0) { runBtn.disabled = true; runBtn.style.opacity = '0.5'; runBtn.style.cursor = 'default'; runBtn.title = this._t.compareNeeds || '(value needed)'; }
                    let openBtn = document.createElement('button');
                    openBtn.style.cssText = 'padding:4px 10px;border:1px solid #D4D4D8;border-radius:6px;background:#FFFFFF;color:#3F3F46;font-size:0.95em;cursor:pointer;';
                    openBtn.textContent = this._t.planOpenOnly || 'Open report';
                    let status = document.createElement('span');
                    status.style.cssText = 'color:#737377;';
                    buttons.push(runBtn);   // openBtn 은 비활성화 대상이 아니다 — 고른 뒤에도 보고서는 열 수 있어야 한다
                    statuses.push(status);
                    (function (pl: any, c: any, st: HTMLElement) {
                        runBtn.addEventListener('click', function () {
                            if (self.isStreaming) return;
                            if (self._turnSeq !== turn) { disableAll(self._t.planStale || ''); return; }   // 새 질문이 시작됐으면 옛 이력으로 재요청하지 않는다
                            disableAll('');
                            st.textContent = self._t.compareRunning || 'Selected · fetching and comparing…';
                            self._approveCompare(pl, c, st);
                        });
                        openBtn.addEventListener('click', function () { self._openSourceReport(c); });
                    })(payload, cand, status);
                    btnRow.appendChild(runBtn);
                    btnRow.appendChild(openBtn);
                    btnRow.appendChild(status);
                    row.appendChild(btnRow);
                    card.appendChild(row);
                }
                lastWrapper.appendChild(card);
            }
            this._scrollToBottom();
        }

        /** [이 보고서로 비교] — 후보 행을 승인 플랜 꼴로 바꿔(compare 동봉) _approvePlan 의 continuation 경로를 그대로 탄다.
         *  서버는 crossReportSources[].compare 로 [Join Keys] 섹션을 만들고, 꼬리의 {pending:true,compare:true} 결과를 실제 적재 결과로 치환한다 (2026-10-29). */
        private _approveCompare(payload: any, cand: any, status: HTMLElement): void {
            if (!cand || !cand.key || !payload || !payload.assistant) return;
            let plan: any = {
                key: cand.key, code: cand.code, reportCode: cand.reportCode, params: cand.params || {},
                compare: { keys: Array.isArray(cand.keys) ? cand.keys : [], grain: cand.grain || null, measures: Array.isArray(cand.measures) ? cand.measures : [] },
                assistant: payload.assistant, serverResults: payload.serverResults || [], requestId: payload.requestId, round: payload.round
            };
            this._approvePlan(plan, status);
        }

        /** 예약 파라미터 값을 읽는다 — 새 창(popupView → main.jsp) 경로의 VS_ 값은 뷰어가 **전역 쿼리 파라미터**(AUD.GlobalParam, Matrix.GetGlobalParamValue)에 올린다(보고서 변수 GetVariable 이 아니다 — 2026-10-24 HAR 로 확인).
         *  Dialog 경로는 GetDialogRequestParams([{KEY,VALUE}] 배열 또는 객체). 보내는 쪽이 붙인 'q:'·'ds:' 접두는 떼어 돌려준다. 없으면 '' */
        private _readIncomingParam(m: any, key: string): string {
            let v = '';
            try { if (typeof m.GetGlobalParamValue === 'function') { let g = m.GetGlobalParamValue(key); if (g != null && String(g) !== '') v = String(g); } } catch (e: any) { }
            if (!v) {
                try {
                    let gp: any = (typeof m.GetGlobalParams === 'function') ? m.GetGlobalParams() : null;
                    if (gp && typeof gp.GetValue === 'function') { let g2 = gp.GetValue(key); if (g2 != null && String(g2) !== '') v = String(g2); }
                } catch (e: any) { }
            }
            if (!v) try {
                if (typeof m.GetDialogRequestParams === 'function') {
                    let dp: any = m.GetDialogRequestParams();
                    if (dp && dp.length !== undefined) {
                        for (let i = 0; i < dp.length; i++) { let e = dp[i]; if (e && String(e.KEY || e.Key || e.key || '') === key) { v = String(e.VALUE != null ? e.VALUE : (e.Value != null ? e.Value : (e.value || ''))); break; } }
                    } else if (dp && typeof dp === 'object' && dp[key] != null) {
                        v = String(dp[key]);
                    }
                }
            } catch (e: any) { }
            if (!v) {
                try { if (typeof m.GetVariable === 'function') { let g = m.GetVariable(key); if (g != null) v = String(g); } } catch (e: any) { }
            }
            if (v.indexOf('q:') === 0 || v.indexOf('ds:') === 0) v = v.substring(v.indexOf(':') + 1);
            // popupView.jsp 가 파라미터 값을 HTML 엔티티로 바꿔 넘긴다 — replaceAll(' → &apos; 등) 뒤에 StringUtil.strFilter 가 & → &amp; 로 한 번 더 감싸고
            // ( → &#40; ) → &#41; / → &#x2F; 도 더한다(2026-10-29 matrix-portal StringUtil 확인). 브라우저가 한 겹 풀어도 &apos; · &#40; 같은 것이 글자로 남는다.
            // 받는 쪽에서 안정될 때까지(최대 3겹) 되돌린다. 숫자 엔티티(&#NN; · &#xHH;)는 일반 규칙으로 푼다 (2026-10-28 요청 4 → 2026-10-29 보강).
            if (v.indexOf('&') >= 0) v = ChatComponent._decodeEntities(v);
            return v;
        }

        /** HTML 엔티티 해제 — 이름 엔티티(quot·apos·lt·gt·amp) + 숫자 엔티티. 한 번 풀어 또 엔티티가 나오면(이중 인코딩) 다시 푼다. 최대 3겹 */
        private static _decodeEntities(s: string): string {
            let v = String(s == null ? '' : s);
            for (let pass = 0; pass < 3 && v.indexOf('&') >= 0; pass++) {
                let before = v;
                v = v.replace(/&(quot|apos|lt|gt|amp|#x[0-9a-fA-F]+|#[0-9]+);/g, function (all: string, name: string): string {
                    if (name === 'quot') return '"';
                    if (name === 'apos') return "'";
                    if (name === 'lt') return '<';
                    if (name === 'gt') return '>';
                    if (name === 'amp') return '&';
                    try {
                        let code = name.charAt(1) === 'x' || name.charAt(1) === 'X' ? parseInt(name.substring(2), 16) : parseInt(name.substring(1), 10);
                        return isNaN(code) ? all : String.fromCharCode(code);
                    } catch (e: any) { return all; }
                });
                if (v === before) break;
            }
            return v;
        }

        /** 뷰어의 DataGrid·OlapGrid 중 DATA_SERVICE_CODE 가 같은 것을 찾아 addGrid + 활성 전환. 코드가 없거나 못 찾으면 그리드가 정확히 하나일 때만 그것을 쓴다.
         *  DATA_SERVICE_CODE 는 데이터 학습(등록) 때 플랫폼이 그리드 모델에 남기는 값으로, 등록 데이터의 data_service_code 와 같다. */
        private _attachGridByDataServiceCode(m: any, dsCode: string): void {
            let viewer: any = (m && typeof m.getViewer === 'function') ? m.getViewer() : null;
            if (!viewer || typeof viewer.GetAllControls !== 'function') return;
            let grids: any[] = [];
            let dict: any = viewer.GetAllControls(function (ctl: any) { return ctl && (ctl.Type === 'DataGrid' || ctl.Type === 'OlapGrid'); });
            if (dict && typeof dict.ForEach === 'function') { dict.ForEach(function (idx: any, ctl: any) { grids.push(ctl); }); }
            let target: any = null;
            if (dsCode) { for (let i = 0; i < grids.length; i++) { if (String(grids[i].DATA_SERVICE_CODE || '') === dsCode) { target = grids[i]; break; } } }
            if (!target && grids.length === 1) target = grids[0];
            if (!target) { try { console.info('[chat] incoming data code ' + (dsCode || '(none)') + ' — no matching grid among ' + grids.length); } catch (e: any) { } return; }
            this.addGrid(target);
            if (this.gridCtl !== target) this._switchToGrid(target);
        }

        /** 넘어온 조회조건 — 뷰어 CUSTOM_PARAMS(전역 파라미터) + Dialog RequestParam 중 VS_·VN_ (예약 키 제외) */
        /** 넘어온 조건의 표시 이름(<키>__LABEL, 코드 순서 배열) — 콤보·멀티콤보 표시용 */
        private _incomingLabels: { [key: string]: string[] } = {};
        private _collectIncomingConditions(m: any): Array<{ KEY: string; VALUE: string }> {
            let out: Array<{ KEY: string; VALUE: string }> = []; let seen: any = {};
            let self = this;
            let push = function (k: any, v: any) {
                let key = String(k || ''); if (!key || seen[key]) return;
                let u = key.toUpperCase();
                if (u.indexOf('VS_') !== 0 && u.indexOf('VN_') !== 0) return;
                if (u === ChatComponent.PROMPT_PARAM || u === ChatComponent.DS_PARAM) return;
                seen[key] = true;
                let sfx = ChatComponent.LABEL_SUFFIX;
                if (key.length > sfx.length && key.substring(key.length - sfx.length) === sfx) {
                    let lv = v == null ? '' : String(v); if (lv.indexOf('l:') === 0) lv = lv.substring(2);
                    self._incomingLabels[key.substring(0, key.length - sfx.length)] = lv.split(ChatComponent.LABEL_SEP);
                    self._removeGlobalParam(key);   // 표시 이름은 조회 변수가 아니다 — 전역 파라미터에 남기지 않는다
                    return;
                }
                out.push({ KEY: key, VALUE: v == null ? '' : String(v) });
            };
            try { let cp: any = (AUD as any).CUSTOM_PARAMS; if (cp && cp.length) { for (let i = 0; i < cp.length; i++) push(cp[i].KEY, cp[i].VALUE); } } catch (e: any) { }
            try {
                let gp: any = (typeof m.GetGlobalParams === 'function') ? m.GetGlobalParams() : null;
                if (gp && gp.Items && typeof gp.Items.ForEach === 'function') gp.Items.ForEach(function (idx: any, item: any) { if (item) push(item.Name, item.Value); });
            } catch (e: any) { }
            try {
                if (typeof m.GetDialogRequestParams === 'function') {
                    let dp: any = m.GetDialogRequestParams();
                    if (dp && dp.length !== undefined) { for (let j = 0; j < dp.length; j++) { let e = dp[j]; if (e) push(e.KEY || e.Key || e.key, e.VALUE != null ? e.VALUE : (e.Value != null ? e.Value : e.value)); } }
                }
            } catch (e: any) { }
            return out;
        }

        /** FROM-TO 달력 계열인가 — 컨트롤 하나가 변수 둘(Name=시작, Name2=끝)을 가진다 */
        private static _isFromToCalendar(type: string): boolean {
            return type === 'CalendarFromTo' || type === 'CalendarYMFromTo' || type === 'CalendarYearFromTo' || type === 'CalendarWeeklyFromTo';
        }

        /** 날짜 문자열을 달력의 DataFormat 모양으로 — 숫자만 추려(2026-08-01 · 20260801 · 2026.08.01 · 2026/08/01) 포맷의 yyyy·MM·dd 자리에 넣는다.
         *  자릿수가 포맷과 맞지 않거나(연월 달력에 일자까지 온 경우 등) 포맷이 비면 원문 그대로 — 달력이 서식 검사로 판단한다. */
        private static _toCalendarDataFormat(value: string, dataFormat: string): string {
            let v = String(value || '').trim();
            let fmt = String(dataFormat || '');
            if (!v || !fmt) return v;
            let digits = v.replace(/[^0-9]/g, '');
            let need = (fmt.indexOf('yyyy') >= 0 ? 4 : 0) + (fmt.indexOf('MM') >= 0 ? 2 : 0) + (fmt.indexOf('dd') >= 0 ? 2 : 0);
            if (need === 0 || digits.length !== need) return v;
            let pos = 0;
            let out = fmt;
            if (fmt.indexOf('yyyy') >= 0) { out = out.replace('yyyy', digits.substring(pos, pos + 4)); pos += 4; }
            if (fmt.indexOf('MM') >= 0) { out = out.replace('MM', digits.substring(pos, pos + 2)); pos += 2; }
            if (fmt.indexOf('dd') >= 0) { out = out.replace('dd', digits.substring(pos, pos + 2)); pos += 2; }
            return out;
        }

        /** 조건 하나를 같은 이름의 컨트롤에 — MultiComboBox·PickList 는 쉼표 분리 배열, CheckBox 는 CheckedValue 비교, 그 외는 Value. 컨트롤이 없으면 false.
         *  FROM-TO 달력은 Name(시작)·Name2(끝) 두 변수가 한 컨트롤이라 Name2 로도 찾고 Value(시작)/Value2(끝) 로 넣는다.
         *  - SetValue(값 하나)는 시작만 바꾸고 기존 끝 날짜와 앞뒤 검사를 해 시작을 비워 버린다(2026-10-30 실측: 2026-08-01 을 넣자 끝 07-19 와 어긋나 시작이 지워짐).
         *  - FromDate/ToDate 세터도 Min/Max·시작>끝 검사(CheckDateRangeForSetter)를 하고, 기본 동작(Auto)이 어긋난 값을 상대 날짜로 바꿔 넣는다 —
         *    시작 08-01 을 넣을 때 끝이 아직 07-19 면 시작이 07-19 가 된다(2026-11-03 실측: 새 창 달력에 시작이 안 들어감).
         *  - Value/Value2 세터는 ignored=true 로 서식 검사만 하고 앞뒤 검사를 하지 않는다 — 시작·끝이 따로 와도 그 칸만 바뀐다.
         *  값은 달력의 DataFormat 으로 맞춰 넣는다 — 서식(구분자)이 다르면 달력이 값을 비운다. */
        private _applyConditionToControl(viewer: any, key: string, value: string): boolean {
            let ctl: any = null;
            let isTo = false;
            try {
                let dict: any = viewer.GetAllControls(function (c: any) {
                    if (!c) return false;
                    if (String(c.Name) === key) return true;
                    return ChatComponent._isFromToCalendar(String(c.Type || '')) && String(c.Name2 || '') === key;
                });
                if (dict && typeof dict.ForEach === 'function') dict.ForEach(function (idx: any, c: any) { if (!ctl) ctl = c; });
            } catch (e: any) { return false; }
            if (!ctl) return false;
            try {
                let t = String(ctl.Type || '');
                let labels: string[] = this._incomingLabels[key] || [];
                if (ChatComponent._isFromToCalendar(t)) {
                    isTo = String(ctl.Name) !== key && String(ctl.Name2 || '') === key;
                    let dv = ChatComponent._toCalendarDataFormat(String(value), String(ctl.DataFormat || ''));
                    if (isTo) ctl.Value2 = dv; else ctl.Value = dv;
                } else if (t === 'MultiComboBox' || t === 'PickList') {
                    let arr = String(value).split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; });
                    // 목록을 아직 조회하지 않았으면 코드만 보인다 — 표시 이름이 넘어왔으면 (값, 이름) 임시 목록을 바인딩해 이름이 보이게 한다 (2026-10-24).
                    // 보고서가 나중에 목록을 조회하면 그 목록으로 바뀐다
                    if (labels.length && !this._listHasValues(ctl, arr) && typeof ctl.SetDataSet === 'function') this._bindTempList(ctl, arr, labels);
                    if (typeof ctl.SetValue === 'function') ctl.SetValue(arr); else ctl.Value = arr;
                } else if (t === 'CheckBox') {
                    ctl.Checked = (String(value) === String(ctl.CheckedValue));
                } else if (t === 'ComboBox') {
                    let label = labels.length ? labels[0] : '';
                    if (label && !this._listHasValues(ctl, [String(value)]) && typeof ctl.AddItem === 'function') { try { ctl.AddItem(String(value), label); } catch (e: any) { } }
                    ctl.Value = String(value);
                } else if (typeof ctl.SetValue === 'function') {
                    ctl.SetValue(String(value));
                } else {
                    ctl.Value = String(value);
                }
                // 컨트롤에 넣었으면 전역 파라미터에서는 지운다 — 남겨 두면 컨트롤을 비우거나 바꿔도 해석 순서(컨트롤 → 변수 → 전역)에서 옛 전역 값이 다시 쓰인다 (2026-10-24 실측)
                this._removeGlobalParam(key);
                return true;
            } catch (e: any) { return false; }
        }

        /** 콤보·멀티콤보 목록(DataSet 첫 표)에 이 코드들이 모두 있는가 — 목록이 없거나 비면 false */
        private _listHasValues(ctl: any, codes: string[]): boolean {
            try {
                let ds: any = (typeof ctl.GetDataSet === 'function') ? ctl.GetDataSet() : null;
                let tbl: any = ds && typeof ds.GetTable === 'function' ? ds.GetTable(0) : null;
                if (!tbl || !tbl.Rows || !tbl.Rows.length) return false;
                let cols: string[] = [];
                if (tbl.Columns && typeof tbl.Columns.ForEach === 'function') tbl.Columns.ForEach(function (idx: any, col: any) { let nm = col && (col.Name || col.Caption); if (nm) cols.push(String(nm)); });
                let found: any = {};
                for (let r = 0; r < tbl.Rows.length; r++) {
                    let row: any = tbl.Rows[r];
                    for (let c = 0; c < cols.length; c++) { let cv = String(row.GetValue(cols[c])); if (codes.indexOf(cv) >= 0) found[cv] = true; }
                }
                for (let i = 0; i < codes.length; i++) if (!found[codes[i]]) return false;
                return true;
            } catch (e: any) { return false; }
        }

        /** (값, 이름) 임시 목록을 만들어 바인딩 — 컬럼 이름은 컨트롤의 ValueField/CaptionField(없으면 CODE/NAME) */
        private _bindTempList(ctl: any, codes: string[], labels: string[]): void {
            try {
                let m: any = this._matrix;
                if (!m || typeof m.CreateDataSet !== 'function') return;
                let vf = String(ctl.ValueField || 'CODE'); let cf = String(ctl.CaptionField || 'NAME');
                let rows: any[] = [];
                for (let i = 0; i < codes.length; i++) rows.push([codes[i], (labels[i] && labels[i].trim()) ? labels[i].trim() : codes[i]]);
                let ds: any = m.CreateDataSet('T1', [vf, cf], rows);
                ctl.SetDataSet(ds);
            } catch (e: any) { try { console.warn('[chat] temp list bind failed:', e); } catch (x: any) { } }
        }

        private _removeGlobalParam(key: string): void {
            try { let gp: any = (AUD as any).GlobalParam; if (gp && typeof gp.Contains === 'function' && gp.Contains(key)) gp.Delete(key); } catch (e: any) { }
            try { let m: any = this._matrix; let gp2: any = (m && typeof m.GetGlobalParams === 'function') ? m.GetGlobalParams() : null; if (gp2 && typeof gp2.Contains === 'function' && gp2.Contains(key)) gp2.Delete(key); } catch (e: any) { }
            try { let cp: any = (AUD as any).CUSTOM_PARAMS; if (cp && cp.length) { for (let i = cp.length - 1; i >= 0; i--) { if (cp[i] && String(cp[i].KEY) === key) cp.splice(i, 1); } } } catch (e: any) { }
        }

        /** 넘어온 조건을 컨트롤에 넣고(콤보 목록이 늦게 올 수 있어 0.6초 뒤 한 번 더) 등록 그리드들의 보고서 데이터소스를 다시 실행한다 */
        private _applyIncomingConditions(m: any): void {
            let viewer: any = (m && typeof m.getViewer === 'function') ? m.getViewer() : null;
            if (!viewer || typeof viewer.GetAllControls !== 'function') return;
            let conds = this._collectIncomingConditions(m);
            if (conds.length === 0) return;
            let self = this;
            let pass = function (): number { let n = 0; for (let i = 0; i < conds.length; i++) { if (self._applyConditionToControl(viewer, conds[i].KEY, conds[i].VALUE)) n++; } return n; };
            let applied = pass();
            setTimeout(function () {
                applied = Math.max(applied, pass());
                try { console.info('[chat] incoming conditions ' + conds.length + ', applied to controls ' + applied); } catch (e: any) { }
                if (applied === 0 || typeof m.doRefresh !== 'function') return;
                // 그리드 단위 재조회(Matrix.doRefresh) — 그리드의 서버 페이징·FetchSize 를 그대로 탄다.
                // Matrix.Execute(데이터소스) 는 금지: 페이징 없는 원시 실행이라 결과 전체를 받는다 (2026-10-25 실측: 215만 행 45초 스트리밍 → 브라우저 메모리 부족으로 종료).
                let gridNames: string[] = [];
                for (let i = 0; i < self._grids.length; i++) { let g = self._grids[i]; if (g && g.Name && g.DataSource) gridNames.push(String(g.Name)); }
                if (gridNames.length === 0) return;
                try { m.doRefresh(gridNames.join(',')); } catch (e: any) { try { console.warn('[chat] grid refresh failed: ' + gridNames.join(','), e); } catch (x: any) { } }
            }, 600);
        }

        /** 다음 finishStream 에서 한 번 부를 콜백 (승인 카드 상태 갱신) */
        private _onStreamDoneOnce: (() => void) | null = null;

        /** 출처의 바인딩 조건을 "라벨=값 · …" 로. 빈 값은 (전체). 값 사전으로 매칭된 값은 paramDisplay(이름 (코드)) 를 쓴다. */
        private _describeSourceParams(s: any): string {
            let params = s && s.params ? s.params : null;
            if (!params || Object.keys(params).length === 0) return '';
            let labels = s.paramLabels || {};
            let display = s.paramDisplay || {};
            let parts: string[] = [];
            for (let k in params) {
                if (!params.hasOwnProperty(k)) continue;
                let v = params[k] == null ? '' : String(params[k]);
                // '$groupBy' 는 조회조건이 아니라 "어떤 항목 단위로 가져오는가"(분석형) — 이름은 화면 언어로 (2026-11-18)
                let label = (k === ChatComponent.GROUP_BY_KEY && this._t.sourceGroupBy) ? String(this._t.sourceGroupBy) : (labels[k] ? String(labels[k]) : k);
                let shown = v === '' ? (this._t.sourceAll || '(all)') : (display[k] ? String(display[k]) : v);
                parts.push(label + '=' + shown);
            }
            return parts.join(' · ');
        }

        /** 조회조건 긴 설명(paramDescs) 을 툴팁 문장으로 — "라벨: 설명" 줄바꿈 나열. 없으면 ''. */
        private _describeSourceParamDescs(s: any): string {
            let descs = s && s.paramDescs ? s.paramDescs : null;
            if (!descs) return '';
            let labels = s.paramLabels || {};
            let lines: string[] = [];
            for (let k in descs) {
                if (!descs.hasOwnProperty(k) || !descs[k]) continue;
                lines.push((labels[k] ? String(labels[k]) : k) + ': ' + String(descs[k]));
            }
            return lines.join('\n');
        }

        /** "2026-10-17T09:12:03" → "10-17 09:12" */
        /** 이모지 대신 쓰는 아이콘 — Material Symbols Rounded(Fill, viewBox 0 -960 960 960). 12px 고정(작은 글자 안에서 1em 이면 10px 대라 흐려진다)·currentColor 를 따라 그린다.
         *  이모지는 OS 마다 모양·색이 달라 UI 아이콘으로 쓰지 않는다 (2026-10-26 사용자 지시) */
        private static ICON_PATHS: { [name: string]: string } = {
            chart: 'M680-160q-17 0-28.5-11.5T640-200v-200q0-17 11.5-28.5T680-440h80q17 0 28.5 11.5T800-400v200q0 17-11.5 28.5T760-160h-80Zm-240 0q-17 0-28.5-11.5T400-200v-560q0-17 11.5-28.5T440-800h80q17 0 28.5 11.5T560-760v560q0 17-11.5 28.5T520-160h-80Zm-240 0q-17 0-28.5-11.5T160-200v-360q0-17 11.5-28.5T200-600h80q17 0 28.5 11.5T320-560v360q0 17-11.5 28.5T280-160h-80Z',
            attach: 'M720-330q0 104-73 177T470-80q-104 0-177-73t-73-177v-370q0-75 52.5-127.5T400-880q75 0 127.5 52.5T580-700v350q0 46-32 78t-78 32q-46 0-78-32t-32-78v-330q0-17 11.5-28.5T400-720q17 0 28.5 11.5T440-680v330q0 13 8.5 21.5T470-320q13 0 21.5-8.5T500-350v-350q-1-42-29.5-71T400-800q-42 0-71 29t-29 71v370q-1 71 49 120.5T470-160q70 0 119-49.5T640-330v-350q0-17 11.5-28.5T680-720q17 0 28.5 11.5T720-680v350Z',
            doc: 'M360-240h240q17 0 28.5-11.5T640-280q0-17-11.5-28.5T600-320H360q-17 0-28.5 11.5T320-280q0 17 11.5 28.5T360-240Zm0-160h240q17 0 28.5-11.5T640-440q0-17-11.5-28.5T600-480H360q-17 0-28.5 11.5T320-440q0 17 11.5 28.5T360-400ZM240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h287q16 0 30.5 6t25.5 17l194 194q11 11 17 25.5t6 30.5v447q0 33-23.5 56.5T720-80H240Zm280-560q0 17 11.5 28.5T560-600h160L520-800v160Z',
            help: 'M513.5-254.5Q528-269 528-290t-14.5-35.5Q499-340 478-340t-35.5 14.5Q428-311 428-290t14.5 35.5Q457-240 478-240t35.5-14.5ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm4-572q25 0 43.5 16t18.5 40q0 22-13.5 39T502-525q-23 20-40.5 44T444-427q0 14 10.5 23.5T479-394q15 0 25.5-10t13.5-25q4-21 18-37.5t30-31.5q23-22 39.5-48t16.5-58q0-51-41.5-83.5T484-720q-38 0-72.5 16T359-655q-7 12-4.5 25.5T368-609q14 8 29 5t25-17q11-15 27.5-23t34.5-8Z'
        };
        private _icon(name: string): HTMLElement {
            let span: HTMLSpanElement = document.createElement('span');
            span.setAttribute('aria-hidden', 'true');
            span.style.cssText = 'display:inline-block;width:12px;height:12px;vertical-align:-2px;margin-right:4px;flex-shrink:0;';
            span.innerHTML = '<svg viewBox="0 -960 960 960" width="100%" height="100%" fill="currentColor" style="display:block"><path d="' + (ChatComponent.ICON_PATHS[name] || '') + '"/></svg>';
            return span;
        }

        private _shortTime(iso: string): string {
            if (!iso) return '';
            let t = iso.indexOf('T');
            if (t < 0) return iso;
            let d = iso.substring(0, t), tm = iso.substring(t + 1);
            return d.substring(5) + ' ' + tm.substring(0, 5);
        }

        /** 진짜 포털 탭 안인가. `top.fnCustomReportOpen` 만 보면 안 된다 — portal/popupView.jsp 도 extention/portal/customscript.jsp 를 로드해
         *  같은 이름의 함수를 정의하고, 그 함수는 팝업 창(ispopupView)에서는 새 창을 열지 않고 **현재 팝업의 보고서를 대상 보고서로 바꿔 버린다**
         *  (2026-10-20 실측). 팝업 창·단독 뷰어·다이얼로그 안은 모두 "탭 없음" 으로 본다. */
        private _hasPortalTab(): boolean {
            try {
                let t: any = window.top;
                if (!t || typeof t.fnCustomReportOpen !== 'function') return false;
                if (t.ispopupView === true) return false;
                let path: string = '';
                try { path = String(t.location && t.location.pathname || ''); } catch (e: any) { path = ''; }
                if (path.indexOf('/portal/popupView.jsp') >= 0 || path.indexOf('/AUD/popview.jsp') >= 0) return false;
                return true;
            } catch (e: any) { return false; }
        }

        /** 보고서를 portal/popupView.jsp 새 창으로 연다 (SYS_HYPERLINK · CallPopUpReport 와 같은 방식). 파라미터는 싣지 않는다. */
        /** 새 창(portal/popupView.jsp)으로 보고서 열기 — **POST 폼 제출** (2026-10-24 결정): 조건·질문이 URL·히스토리·접근 로그에 남지 않고 길이 한계가 없다.
         *  popupView 는 VS/VN 으로 시작하는 파라미터만 뷰어 폼에 넘긴다 — 조건은 보고서 변수명(VS_…) 그대로, 질문은 예약 변수 VS_AI_CHAT_PROMPT.
         *  클릭 핸들러 안에서 빈 창을 먼저 열어야 팝업 차단을 피한다. */
        private _openPopupView(reportCode: string, params?: Array<{ KEY: string; VALUE: string }>, prompt?: string, page?: string, features?: string): boolean {
            try {
                let ctxPath: string = '';
                try { ctxPath = String(((this._matrix && this._matrix.GetGlobalConfig && this._matrix.GetGlobalConfig()) || (AUD as any).GlobalConfig || {}).CONTEXT_PATH || ''); } catch (e: any) { ctxPath = ''; }
                let winName = 'audChatReport_' + Date.now().toString(36);
                let w = window.open('', winName, features || 'width=1200px,height=800px,toolbar=no,menubar=no,location=no,resizable=yes,scrollbars=yes');
                if (!w) return false;
                let form = document.createElement('form');
                form.method = 'post'; form.action = ctxPath + (page || '/portal/popupView.jsp'); form.target = winName; form.style.display = 'none';
                form.acceptCharset = 'UTF-8';
                let add = function (k: string, v: string) { let i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; form.appendChild(i); };
                add('id', reportCode);
                if (params) { for (let i = 0; i < params.length; i++) { if (params[i] && params[i].KEY && params[i].VALUE !== '') add(String(params[i].KEY), String(params[i].VALUE)); } }
                if (prompt) add(ChatComponent.PROMPT_PARAM, 'q:' + prompt);   // 'q:' 접두 — 짧은 영숫자 질문(예 TOP5)이 base64 로 오판되지 않게. 받는 쪽이 뗀다
                document.body.appendChild(form);
                try { form.submit(); } finally { if (form.parentNode) form.parentNode.removeChild(form); }
                return true;
            } catch (e: any) {
                try { console.warn('[chat] popupView open failed:', e); } catch (x: any) { }
                return false;
            }
        }

        /** [보고서 열기] — SourceOpenMode: Dialog(기본, Matrix.ShowReportDialog) | Popup(portal/popupView 새 창, POST; 'PortalTab' 은 옛 이름).
         *  파라미터는 하이퍼링크 엔진 RequestParam 과 같은 [{KEY, VALUE}] 꼴 — param_code 는 보고서 변수명 그대로다. 빈 값은 보내지 않는다.
         *  두 경로 모두 **현재 질문**을 예약 변수 VS_AI_CHAT_PROMPT 로 함께 넘긴다 — 열린 보고서의 챗이 입력창에 채우고 팝업을 연다(즉시 전송 금지, 2026-10-24 §12-5). */
        private _openSourceReport(s: any): void {
            let m: any = this._matrix;
            let reportCode = String(s.reportCode || '');
            if (!reportCode) { this.appendMessage('system', this._t.sourceOpenFailed || 'The report could not be opened.'); return; }
            let arr: Array<{ KEY: string; VALUE: string }> = [];
            let params = s.params || {};
            let display = s.paramDisplay || {};
            for (let k in params) {
                if (!params.hasOwnProperty(k)) continue;
                let v = params[k] == null ? '' : String(params[k]);
                if (v === '') continue;
                if (k.charAt(0) === '$') continue;   // 서버 예약 키('$groupBy' 등)는 보고서 변수가 아니다 — 열 때 넘기지 않는다 (2026-11-18)
                arr.push({ KEY: k, VALUE: v });
                // 값 사전으로 묶인 조건은 표시 이름도 함께 — 열린 보고서의 콤보·멀티콤보가 목록을 아직 조회하지 않아 코드만 보이는 것을 막는다 (2026-10-24).
                // 키는 VS_ 접두를 유지해야 popupView 가 넘긴다: <조건키>__LABEL. 값은 'l:' 접두(포털 base64 판별 회피) + 코드 순서대로 ' ;; ' 구분
                let labels = this._labelsForCodes(display[k], v.split(','));
                if (labels) arr.push({ KEY: k + ChatComponent.LABEL_SUFFIX, VALUE: 'l:' + labels });
            }
            // 서버가 카드에 실어 준 자립형 질문(연속 질의면 앞선 턴의 조건을 넣어 다시 쓴 한 문장)을 우선 — 없으면 마지막 메시지 원문 (2026-10-26)
            let prompt = String(s.question || this._lastUserMessage || '').trim();
            if (prompt.length > 2000) prompt = prompt.substring(0, 2000);
            // 열린 보고서가 어느 그리드에 챗을 붙일지 알 수 있게 데이터 코드도 넘긴다 — 그리드의 DATA_SERVICE_CODE 와 같다 (2026-10-24)
            // 값에 'ds:' 접두 — 32자리 16진수 코드는 포털의 base64 판별(영숫자 4의 배수)에 걸려 디코딩돼 깨진다(2026-10-24 HAR). 콜론이 들어가면 걸리지 않는다. 받는 쪽이 접두를 뗀다
            if (s.code) arr.push({ KEY: ChatComponent.DS_PARAM, VALUE: 'ds:' + String(s.code) });
            if (!m) {
                // Matrix 가 주입되지 않은 경우(setMatrix 누락) — 새 창(popupView)만은 Matrix 없이도 열 수 있다 (2026-10-22)
                try { console.warn('[chat] open source report: Matrix not set — falling back to popupView'); } catch (x: any) { }
                if (this._openPopupView(reportCode, arr, prompt)) return;
                this.appendMessage('system', this._t.sourceOpenFailed || 'The report could not be opened.'); return;
            }
            let mode = String(this.config.SourceOpenMode || 'Dialog').toLowerCase();
            try {
                if (mode === 'popup' || mode === 'portaltab') {
                    if (this._openPopupView(reportCode, arr, prompt)) return;
                }
                if (typeof m.ShowReportDialog === 'function') {
                    let title = (s.folderName ? String(s.folderName) + ' › ' : '') + String(s.reportName || reportCode);
                    let dialogParams = arr.slice();
                    if (prompt) dialogParams.push({ KEY: ChatComponent.PROMPT_PARAM, VALUE: 'q:' + prompt });
                    m.ShowReportDialog(reportCode, dialogParams, { Width: 1100, Height: 720, Center: true, IsModal: false, Title: title, Maximize: true, Resizable: true, Buttons: 1 }, function () { });
                    return;
                }
                if (this._openPopupView(reportCode, arr, prompt)) return;
            } catch (e: any) {
                try { console.warn('[chat] open source report failed:', e); } catch (x: any) { }
            }
            try { console.warn('[chat] open source report: all paths failed (mode=' + mode + ', ShowReportDialog=' + (typeof m.ShowReportDialog) + ')'); } catch (x: any) { }
            this.appendMessage('system', this._t.sourceOpenFailed || 'The report could not be opened.');
        }

        // ═══════════════════════════════════════
        //  스크립트 도구 실행 + 연속 요청 (CLIENT_CALL 마커)
        // ═══════════════════════════════════════

        /** 서버 <!--CLIENT_CALL:{requestId,round,assistant,serverResults[],calls[],actions[]}--> 처리 (§5.1).
         *  confirm 도구가 있으면 [실행]/[건너뛰기] 카드 후 진행, 없으면 즉시 실행 → 결과를 꼬리에 붙여 재요청. */
        private _processClientCall(call: any): void {
            let self = this;
            let calls: any[] = (call && call.calls && call.calls.length) ? call.calls : [];
            if (calls.length === 0 || !call.assistant) { try { console.warn('[chat] CLIENT_CALL without calls/assistant — ignored'); } catch (x: any) { } return; }
            if (call.actions && call.actions.length) { this._carriedActions = this._carriedActions.concat(call.actions); }

            if (this._continuationDepth >= ChatComponent.SCRIPT_MAX_DEPTH) {
                // 클라이언트 측 상한 — 서버(TUNING.MAX_CLIENT_CALL_DEPTH)와 이중 방어. 재요청하지 않고 종료.
                this._removeTrailingEmptyAssistant();
                this.appendMessage('system', this._t.scriptDepthExceeded || '보고서 함수 호출이 너무 깊어 중단했습니다. 질문을 나누어 다시 요청해 주세요.');
                return;
            }

            let needConfirm: any[] = [];
            for (let i = 0; i < calls.length; i++) {
                let def = this._scriptTools[calls[i].name];
                if (def && def.confirm) { needConfirm.push(calls[i]); }
            }
            if (needConfirm.length === 0) {
                // 도구가 도는 동안 진행 표시(점 3개 + 「보고서 함수 실행 중」/progressLabel)를 유지한다 — 종전엔 빈 버블을 지워 화면이 멈춘 듯 보였다 (2026-10-28 요청 3)
                this._showToolProgress(this._toolProgressLabel(calls));
                this._runClientCall(call, false);
                return;
            }
            // Turn 1 의 빈 assistant 버블 제거 — 승인 카드가 그 자리에 선다
            this._removeTrailingEmptyAssistant();
            // 승인 카드 — 서버 상태를 바꾸는 action 도구는 사용자가 [실행] 을 눌러야 실행된다 (§9A 대책 1)
            let card = document.createElement('div');
            card.style.cssText = 'margin:6px 0;padding:8px 10px;border:1px solid #DADADE;border-radius:8px;background:#F7F7F9;font-size:0.85em;';
            let title = document.createElement('div');
            title.style.cssText = 'font-weight:600;margin-bottom:4px;';
            title.textContent = this._t.scriptConfirmTitle || '보고서 함수 실행 승인';
            card.appendChild(title);
            for (let i = 0; i < needConfirm.length; i++) {
                let def = this._scriptTools[needConfirm[i].name];
                let line = document.createElement('div');
                line.style.cssText = 'margin:2px 0;color:#444;';
                let argsText = '';
                try { argsText = JSON.stringify(needConfirm[i].args || {}); } catch (e: any) { argsText = ''; }
                if (argsText.length > 120) argsText = argsText.substring(0, 119) + '…';
                line.textContent = '• ' + ((def && def.label) ? def.label : needConfirm[i].name) + (argsText && argsText !== '{}' ? '  ' + argsText : '');
                card.appendChild(line);
            }
            let btnRow = document.createElement('div');
            btnRow.style.cssText = 'display:flex;gap:6px;margin-top:8px;';
            let runBtn = document.createElement('button');
            runBtn.style.cssText = 'padding:4px 10px;border:1px solid #18181B;border-radius:6px;background:#FFFFFF;color:#18181B;font-size:0.95em;font-weight:500;cursor:pointer;';
            runBtn.textContent = this._t.scriptConfirmRun || '실행';
            let skipBtn = document.createElement('button');
            skipBtn.style.cssText = 'padding:4px 10px;border:1px solid #737377;border-radius:6px;background:#FFFFFF;color:#737377;font-size:0.95em;font-weight:500;cursor:pointer;';
            skipBtn.textContent = this._t.scriptConfirmSkip || '건너뛰기';
            let turn = this._turnSeq;
            let disable = function () {
                runBtn.disabled = true; skipBtn.disabled = true;
                runBtn.style.opacity = '0.5'; skipBtn.style.opacity = '0.5';
                runBtn.style.cursor = 'default'; skipBtn.style.cursor = 'default';
            };
            // 다른 질문이 이미 시작됐으면(턴 변경) 이 카드는 무효 — 옛 히스토리로 연속 요청을 보내지 않는다
            runBtn.addEventListener('click', function () { disable(); if (self._turnSeq !== turn) return; self._showToolProgress(self._toolProgressLabel(call.calls)); self._runClientCall(call, false); });
            skipBtn.addEventListener('click', function () { disable(); if (self._turnSeq !== turn) return; self._runClientCall(call, true); });
            btnRow.appendChild(runBtn);
            btnRow.appendChild(skipBtn);
            card.appendChild(btnRow);
            if (this.messagesEl) { this.messagesEl.appendChild(card); }
            this._scrollToBottom();
        }

        /** Turn 1 이 남긴 빈 assistant 메시지/버블 제거 (본문 없이 CLIENT_CALL 로 끝난 응답). */
        private _removeTrailingEmptyAssistant(): void {
            let last = this.messages[this.messages.length - 1];
            if (!last || last.role !== 'assistant' || last.content.trim() !== '') return;
            this.messages.pop();
            if (this.messagesEl) {
                let msgs = this.messagesEl.querySelectorAll('.chat-msg-assistant');
                if (msgs.length > 0) {
                    let wrapper = msgs[msgs.length - 1];
                    if (wrapper.parentNode) { wrapper.parentNode.removeChild(wrapper); }
                }
            }
        }

        /** 도구 실행(승인 결과 반영) → 히스토리 꼬리 구성 → 연속 요청. declined=true 면 confirm 도구는 USER_DECLINED 결과. */
        private _runClientCall(call: any, declined: boolean): void {
            let self = this;
            let calls: any[] = call.calls;
            let turn = this._turnSeq;   // 실행 중 사용자가 [중단]·대화 지우기·새 질문을 하면 턴이 바뀐다 — 그때는 결과를 버리고 재요청하지 않는다
            let promises: Promise<any>[] = [];
            for (let i = 0; i < calls.length; i++) {
                let c = calls[i];
                let def = this._scriptTools[c.name];
                if (!def) {
                    promises.push(Promise.resolve({ error: 'UNKNOWN_SCRIPT_TOOL', message: 'tool not registered: ' + c.name }));
                } else if (declined && def.confirm) {
                    promises.push(Promise.resolve({ error: 'USER_DECLINED', message: '사용자가 실행을 승인하지 않았습니다' }));
                } else {
                    promises.push(this._execScriptTool(def, c.args || {}));
                }
            }
            Promise.all(promises).then(function (results: any[]) {
                if (self._turnSeq !== turn) { try { console.info('[chat] script tool results discarded (turn changed)'); } catch (x: any) { } return; }
                // 결과 → 봉투 + 직렬화 상한 (§5.1-4, §9A 대책 4)
                let byId: { [id: string]: string } = {};
                for (let i = 0; i < calls.length; i++) {
                    let content = self._packScriptResult(calls[i].name, results[i]);
                    byId[calls[i].id] = content;
                    self._turnToolSummary.push(self._summarizeScriptCall(calls[i], results[i]));
                }
                let serverById: { [id: string]: any } = {};
                let sr: any[] = call.serverResults || [];
                for (let i = 0; i < sr.length; i++) { if (sr[i] && sr[i].tool_call_id) { serverById[sr[i].tool_call_id] = sr[i]; } }
                // 꼬리: assistant(tool_calls) 원문 + tool_calls 순서대로 tool 메시지 (서버 결과 우선, 없으면 클라 결과)
                let tail: any[] = [call.assistant];
                let tcs: any[] = (call.assistant && call.assistant.tool_calls) ? call.assistant.tool_calls : [];
                for (let i = 0; i < tcs.length; i++) {
                    let id = tcs[i].id;
                    if (serverById[id]) { tail.push({ role: 'tool', tool_call_id: id, content: String(serverById[id].content == null ? '' : serverById[id].content) }); }
                    else { tail.push({ role: 'tool', tool_call_id: id, content: byId[id] !== undefined ? byId[id] : JSON.stringify({ error: 'MISSING_RESULT' }) }); }
                }
                self._turnToolTail = self._turnToolTail.concat(tail);
                self._continuationDepth++;
                self._doStreamRequest(self._lastUserMessage, self._lastHistory, {
                    of: String(call.requestId || ''), round: Number(call.round) || 0, depth: self._continuationDepth, tail: self._turnToolTail
                });
            })["catch"](function (err: any) {
                try { console.warn('[chat] script tool run failed:', err); } catch (x: any) { }
                if (self._turnSeq !== turn) return;
                // 진행 버블을 닫고 오류를 알린다 — 재요청은 하지 않는다
                if (self.isStreaming) self.finishStream();
                self._removeTrailingEmptyAssistant();
                self.appendMessage('system', (self._t.scriptRunFailed || '보고서 함수 실행 중 오류가 발생했습니다: ') + (err && err.message ? err.message : String(err)));
            });
        }

        /** handler 실행 — 예외를 결과 객체로 변환 (§5.1-3). 시간 상한은 두지 않는다(2026-10-28 지시: 긴 도구는 onCancel 로 사용자가 끊는다).
         *  실행 중인 정의는 _runningTools 에 올려 두어 취소 때 onCancel 을 부른다. */
        private _execScriptTool(def: ScriptToolDef, args: any): Promise<any> {
            let self = this;
            this._runningTools.push(def);
            let release = function () { let i = self._runningTools.indexOf(def); if (i >= 0) self._runningTools.splice(i, 1); };
            return new Promise<any>(function (resolve: (v: any) => void) {
                let done = false;
                try {
                    Promise.resolve(def.handler(args)).then(function (v: any) {
                        if (done) return; done = true; release();
                        resolve(v === undefined ? { ok: true } : v);
                    })["catch"](function (e: any) {
                        if (done) return; done = true; release();
                        resolve({ error: 'CLIENT_TOOL_ERROR', message: (e && e.message) ? String(e.message) : String(e) });
                    });
                } catch (e: any) {
                    if (done) return; done = true; release();
                    resolve({ error: 'CLIENT_TOOL_ERROR', message: (e && e.message) ? String(e.message) : String(e) });
                }
            });
        }

        /** 실행 중인 스크립트 도구 정의 — 취소(onCancel) 대상 */
        private _runningTools: ScriptToolDef[] = [];
        /** 지금 보이는 도구 진행 표시의 기본 문구 — setProgress/clearProgress 가 되돌릴 때 쓴다 */
        private _toolProgressDefault: string = '';

        /** 도구 실행 구간의 진행 표시 — 빈 assistant 버블을 스트리밍 버블(점 3개 + 라벨)로 다시 열어 둔다. 연속 요청이 같은 버블을 이어 쓴다.
         *  isStreaming 이 켜져 입력창 버튼이 [중단] 이 되고, 그 사이 사용자가 보내는 것을 막는다 (2026-10-28 요청 3). */
        private _showToolProgress(label: string): void {
            this._removeTrailingEmptyAssistant();
            this.appendMessage('assistant', '');          // isStreaming=true · 새 스트리밍 버블(점 3개)
            this._toolProgressDefault = label || '';
            if (this._toolProgressDefault) this._setTypingLabel(this._toolProgressDefault);
            this._scrollToBottom();
        }

        /** 진행 문구 — 첫 도구의 progressLabel, 없으면 「보고서 함수 실행 중: label」(도구가 하나일 때만 이름을 붙인다) */
        private _toolProgressLabel(calls: any[]): string {
            let base = this._t.progressClientCall || 'Running report function';
            if (!calls || calls.length === 0) return base;
            for (let i = 0; i < calls.length; i++) {
                let d = this._scriptTools[calls[i].name];
                if (d && d.progressLabel) return d.progressLabel;
            }
            if (calls.length === 1) {
                let d = this._scriptTools[calls[0].name];
                return base + ': ' + ((d && d.label) ? d.label : String(calls[0].name));
            }
            return base;
        }

        /** 실행 중인 도구의 onCancel 을 부른다(기다리지 않음) — 입력창 [중단] · 대화 지우기 (2026-10-28 요청 2) */
        private _cancelRunningTools(): void {
            let running = this._runningTools.slice(0);
            this._runningTools = [];
            for (let i = 0; i < running.length; i++) {
                let d = running[i];
                if (!d || typeof d.onCancel !== 'function') continue;
                try { d.onCancel(); } catch (e: any) { try { console.warn('[chat] tool onCancel failed (' + d.name + '):', e && e.message); } catch (x: any) { } }
            }
            if (running.length > 0) { try { console.info('[chat] cancelled running tools: ' + running.length); } catch (e: any) { } }
        }

        /** 진행 표시 문구를 바꾼다 — 도구 handler 안에서 부른다("원인 조사 중 · 5초"). 도구가 돌고 있지 않으면 진행 버블을 새로 연다(clearProgress 로 닫는다). */
        setProgress(text: string): void {
            let t = String(text == null ? '' : text);
            if (this.isStreaming && this.typingEl) { this._setTypingLabel(t); return; }
            if (this.isStreaming) return;                 // 본문 수신 중 — 바꿀 자리가 없다
            this._showToolProgress(t);
        }

        /** 진행 표시를 기본 문구로 되돌리거나(도구 실행 중), setProgress 로 연 진행 버블을 닫는다(요청이 없을 때). */
        clearProgress(): void {
            if (this._runningTools.length > 0) {
                if (this.isStreaming && this.typingEl && this._toolProgressDefault) this._setTypingLabel(this._toolProgressDefault);
                return;
            }
            if (this.isStreaming && !this._abortCtl) {   // 서버 요청 없이 열린 진행 버블만 닫는다
                this.finishStream();
                this._removeTrailingEmptyAssistant();
            }
        }

        /** 결과를 봉투 {source:'client_script', tool, data} 로 감싸 직렬화. data 가 상한을 넘으면 앞부분만 두고 truncated 표시. */
        private _packScriptResult(name: string, result: any): string {
            let data: any = result;
            let dataText = '';
            try { dataText = JSON.stringify(data === undefined ? null : data); }
            catch (e: any) { data = { error: 'CLIENT_TOOL_ERROR', message: 'result is not JSON-serializable (circular reference or DOM/control object?)' }; dataText = JSON.stringify(data); }
            if (dataText === undefined) { dataText = 'null'; }
            let envelope: any = { source: 'client_script', tool: name };
            if (dataText.length > ChatComponent.SCRIPT_RESULT_MAX_BYTES) {
                envelope.truncated = true;
                envelope.originalLength = dataText.length;
                envelope.dataPreview = dataText.substring(0, ChatComponent.SCRIPT_RESULT_MAX_BYTES);
            } else {
                envelope.data = data === undefined ? null : data;
            }
            return JSON.stringify(envelope);
        }

        /** 히스토리 접두용 요약: name(args) → array(n) / {k1,k2,…} / 원시값 / error:CODE (§5.6) */
        private _summarizeScriptCall(c: any, result: any): string {
            let argsText = '';
            try { argsText = JSON.stringify(c.args || {}); } catch (e: any) { argsText = '{}'; }
            if (argsText.length > 60) argsText = argsText.substring(0, 59) + '…';
            let v = '';
            if (result && typeof result === 'object' && result.error) { v = 'error:' + String(result.error); }
            else if (Array.isArray(result)) { v = 'array(' + result.length + ')'; }
            else if (result && typeof result === 'object') {
                let keys = Object.keys(result);
                v = '{' + keys.slice(0, 5).join(',') + (keys.length > 5 ? ',…' : '') + '}';
            } else {
                v = String(result);
                if (v.length > 60) v = v.substring(0, 59) + '…';
            }
            return c.name + '(' + argsText + ') → ' + v;
        }

        /** 서버 <!--ROUTE:{"stream":"LLMHtmlReportStream"}--> 마커 — 채팅 스트림이 보고서 의도로
         *  분류한 턴을 LLMHtmlReportStream 으로 핸드오프한다 (2026-09-09). 제거된 '분석 보고서 생성'
         *  버튼의 수집(_collectReportPaths)·호출(_doReportRequest) 경로를 그대로 재사용. */
        private _processRoute(): void {
            // 마커는 updateStreamingMessage 가 저장 전에 _pendingRoute 로 캡처해 둔다
            // (content 는 히스토리 오염 방지를 위해 마커가 이미 제거된 상태)
            let route = this._pendingRoute;
            this._pendingRoute = null;
            if (!route) return;
            let stream = String(route.stream || '');
            if (stream !== 'LLMHtmlReportStream') return;
            // 원래 사용자 프롬프트 = 마지막 user 메시지 (서버 분류의 입력과 동일)
            let instruction = '';
            for (let i = this.messages.length - 1; i >= 0; i--) {
                if (this.messages[i].role === 'user') { instruction = this.messages[i].content; break; }
            }
            if (!instruction) instruction = this._t.reportPromptDefault || 'Analyze the current data into a report.';
            let self = this;
            this._collectReportPaths(function (paths: any[]) {
                if (!paths || paths.length === 0) {
                    self.appendMessage('system', self._t.reportNoData || 'No data to report.');
                    return;
                }
                self.appendMessage('assistant', '');   // 보고서 스트리밍 버블 시작
                self._doReportRequest(instruction, paths);
            });
        }

        /** 메시지 영역의 폭이 바뀔 때마다 차트를 그 폭에 맞춘다. ECharts 는 init 때 잰 px 폭을 유지하므로, 메시지가 쌓여 세로 스크롤바(8px)가 생기거나
         *  팝업을 줄이면 차트가 컨테이너보다 넓어져 메시지 영역에 가로 스크롤이 생겼다 (2026-10-26 사용자 지적). ResizeObserver 가 없는 브라우저면 건너뛴다. */
        private _observeMessagesWidth(): void {
            try {
                if (this._messagesRO) { this._messagesRO.disconnect(); this._messagesRO = null; }
                let RO: any = (window as any).ResizeObserver;
                if (!RO || !this.messagesEl) return;
                let self = this; let lastW = -1;
                this._messagesRO = new RO(function (entries: any[]) {
                    let w = (entries && entries[0] && entries[0].contentRect) ? Math.round(entries[0].contentRect.width) : 0;
                    if (w === lastW) return;
                    lastW = w;
                    if (self._chartRenderer) self._chartRenderer.scheduleResize();
                });
                this._messagesRO.observe(this.messagesEl);
            } catch (e: any) { }
        }

        clearChat(): void {
            this._cancelRunningTools();   // 대화를 지우면 돌고 있던 보고서 스크립트 도구도 취소 통보 (2026-10-28 요청 2)
            this._resetProgressState();
            if (this._chartRenderer) { this._chartRenderer.disposeAll(); }
            this.messages = []; this._tableSources = {}; this.isStreaming = false; this.streamingEl = null; this.typingEl = null;
            if (this.messagesEl) { this._clearElement(this.messagesEl); }
            this._welcomeEl = null; this._renderWelcome();   // 초기 화면 다시 (2026-11-03 시안 01)
            this._stick = true; if (this._jumpBtn) this._jumpBtn.style.display = 'none';
            // 이 대화에서 가져온 타 보고서 출처(승인 표식 포함)도 대화와 함께 끝난다 — 남겨 두면 새 대화의 첫 질문이 '이미 승인된 조건'으로 승인 카드 없이 실행된다 (2026-10-24 13:05 실로그: 이력 0건에 approved 출처 1건)
            this._crossSources = {};
        }

        setDataContext(data: string): void { this.dataContext = data; }
        getMessages(): ChatMessage[] { return this.messages.slice(); }
        setOnSend(callback: ((message: string, dataContext: string, history: ChatMessage[]) => void) | null): void { this.onSendCallback = callback; }

        /** Matrix 객체 주입 (보고서 스크립트에서 호출) */
        setMatrix(matrix: any): void {
            this._matrix = matrix; this._t = getI18N(matrix);
            this._lang = resolveLang(matrix);
            if (this._chartRenderer) { this._chartRenderer.setLang(this._lang); }
            // 레이아웃 기억은 사용자별 키다 — Create 때는 Matrix 가 없어 공용 키로 읽었으니 사용자 키로 다시 읽는다(열린 뒤면 건드리지 않는다)
            if (this.displayMode === 'popup' && !this.isOpen) { this._loadLayoutPrefs(); this._updateDockBtn(); }
            // 다른 보고서의 챗이 [보고서 열기] 로 넘긴 질문(VS_AI_CHAT_PROMPT) — UI 가 자리잡은 뒤 입력창에 채우고 팝업을 연다. 전송은 사용자가 (2026-10-24 §12-5)
            let self = this;
            setTimeout(function () { self._consumeIncomingPrompt(); }, 0);
            // 바스켓에 담아 둔 개수 — [+] 메뉴가 「바스켓」 항목을 낼지 정한다. 사용자를 알 수 있는 가장 이른 시점이 여기다. 응답 전에는 0 으로 본다
            if (this.displayMode !== 'inline') {
                this._basketRequest('count', {}, function (res: any) { if (res) { self._basketCount = Number(res.count) || 0; } });
            }
        }

        /** 보고서 열기 때 넘어오는 질문의 예약 변수명 — popupView 는 VS/VN 접두 파라미터만 뷰어에 넘긴다 */
        static readonly PROMPT_PARAM = 'VS_AI_CHAT_PROMPT';
        /** 함께 넘어오는 데이터 코드(data_service_code) — 열린 보고서에서 DATA_SERVICE_CODE 가 같은 그리드를 찾아 챗을 붙인다 */
        static readonly DS_PARAM = 'VS_AI_CHAT_DS';
        /** 조건의 표시 이름 동반 키 접미 — VS_매장_코드__LABEL = 'l:경기 남양주점 ;; 서울 관악구점' (코드 순서, ' ;; ' 구분) */
        static readonly LABEL_SUFFIX = '__LABEL';
        /** 출처 조건 묶음 안의 서버 예약 키 — 분석형 데이터를 어떤 항목 단위로 가져오는가 (서버 XrModel.GROUP_BY 와 같은 값) */
        static readonly GROUP_BY_KEY = '$groupBy';
        static readonly LABEL_SEP = ' ;; ';

        /** paramDisplay("이름1 (c1), 이름2 (c2)")에서 코드 순서대로 이름을 뽑아 ' ;; ' 로 잇는다. 하나도 못 찾으면 '' */
        private _labelsForCodes(disp: any, codes: string[]): string {
            let d = disp == null ? '' : String(disp);
            if (!d) return '';
            let out: string[] = []; let any = false;
            for (let i = 0; i < codes.length; i++) {
                let c = codes[i].trim(); let name = '';
                let tag = '(' + c + ')';
                let p = d.indexOf(tag);
                if (p > 0) {
                    let seg = d.substring(0, p);
                    let q = seg.lastIndexOf('), ');
                    name = (q >= 0 ? seg.substring(q + 3) : seg).trim();
                } else if (codes.length === 1 && d.indexOf('(') < 0) {
                    name = d.trim();   // 코드 표기 없이 이름만 온 경우
                }
                if (name && name !== c) any = true; else name = '';
                out.push(name);
            }
            return any ? out.join(ChatComponent.LABEL_SEP) : '';
        }
        private _incomingPromptConsumed: boolean = false;

        /** 열린 보고서 쪽: Dialog 경로(Matrix.GetDialogRequestParams — [{KEY,VALUE}] 배열 또는 객체)와 새 창 경로(보고서 변수 Matrix.GetVariable)를 모두 본다.
         *  값이 있으면 입력창에 채우고(팝업 모드면 팝업을 열어) 포커스만 — 즉시 전송 금지(ux-buttons-fill-input). 한 번만. */
        private _consumeIncomingPrompt(): void {
            if (this._incomingPromptConsumed) return;
            let m: any = this._matrix;
            if (!m) return;
            let prompt = this._readIncomingParam(m, ChatComponent.PROMPT_PARAM).trim();
            if (!prompt) return;
            this._incomingPromptConsumed = true;
            // 데이터 코드가 왔으면 DATA_SERVICE_CODE 가 같은 그리드를 찾아 챗에 붙인다 — 그리드가 없으면 팝업만 연다 (2026-10-24)
            let dsCode = this._readIncomingParam(m, ChatComponent.DS_PARAM).trim();
            this._removeGlobalParam(ChatComponent.PROMPT_PARAM); this._removeGlobalParam(ChatComponent.DS_PARAM);   // 예약 키는 읽은 뒤 바로 지운다
            try { this._attachGridByDataServiceCode(m, dsCode); } catch (e: any) { try { console.warn('[chat] attach grid by data service code failed:', e); } catch (x: any) { } }
            // 함께 넘어온 조회조건(VS_·VN_)은 같은 이름의 컨트롤 값으로 넣고 데이터소스를 다시 실행한다 — 전역 파라미터만으로는 컨트롤 기본값이 이겨 SQL 에 반영되지 않는다 (2026-10-24)
            try { this._applyIncomingConditions(m); } catch (e: any) { try { console.warn('[chat] apply incoming conditions failed:', e); } catch (x: any) { } }
            this.fillInput(prompt);
            try { console.info('[chat] incoming prompt filled from ' + ChatComponent.PROMPT_PARAM); } catch (e: any) { }
        }

        /** 입력창에 글을 채우고 포커스만 둔다 — 전송은 사용자가 (ux-buttons-fill-input). 팝업 모드면 팝업을 먼저 연다.
         *  자동 챗(ai-assist)이 다른 보고서에서 넘어온 질문을 넘길 때, 보고서 스크립트가 제안 문장을 채울 때 쓴다 (2026-10-24). */
        fillInput(text: string): void {
            let t = String(text == null ? '' : text);
            if (!t) return;
            if (this.displayMode !== 'inline' && !this.isOpen) { try { this.open(); } catch (e: any) { } }
            let input: any = (this.isOpen && this._popupInputEl) ? this._popupInputEl : this.inputEl;
            if (!input) return;
            input.value = t;
            try { input.focus(); input.setSelectionRange(t.length, t.length); } catch (e: any) { }
            this._updateSendBtnsUI();
        }

        // ═══════════════════════════════════════
        //  서버 모드/설정 런타임 변경
        // ═══════════════════════════════════════

        /** 서버 핸들러 클래스 변경 (예: 'LLMLiteChatStream' / 'LLMToolChatStream').
         *  빈 값이면 기본 LLMToolChatStream(Full 모드). */
        setServerHandler(handler: string): void {
            this.config.ServerHandler = handler || '';
        }
        getServerHandler(): string {
            return this.config.ServerHandler || 'LLMToolChatStream';
        }

        /** AI 답변 면책 메시지 설정. 빈 문자열이면 미출력. */
        setDisclaimer(text: string): void {
            this.config.Disclaimer = text || '';
            if (this.disclaimerEl) {
                this.disclaimerEl.textContent = text || '';
                this.disclaimerEl.style.display = text ? '' : 'none';
            }
        }
        getDisclaimer(): string {
            return this.config.Disclaimer || '';
        }

        /** LLM config 파일명 override (예: 'aud_llm_lite_config.json').
         *  빈 값이면 핸들러 기본값 사용. */
        setLLMConfigFile(fileName: string): void {
            this.config.LLMConfigFile = fileName || '';
        }
        getLLMConfigFile(): string {
            return this.config.LLMConfigFile || '';
        }

        /** LLM 프로필명 변경 */
        setLLMName(name: string): void {
            this.config.LLMName = name || '';
        }
        getLLMName(): string {
            return this.config.LLMName || '';
        }

        // ═══════════════════════════════════════
        //  추가 커스텀 파라미터 (서버 placeholder 치환용)
        // ═══════════════════════════════════════

        /** 서버로 전달할 커스텀 파라미터 추가. config 의 SYSTEM_PROMPT 내 {KEY} placeholder 로 치환됨.
         *  예: chat.addParam('userName', '홍길동') → 서버에서 "{userName}" → "홍길동"
         *  - 시스템 예약어(_WORK_TYPE_, #CLASS_NAME#)는 무시 (경고 출력)
         *  - 기본 파라미터(llmName/csvPath/userMessage/chatHistory 등)는 override 가능 */
        addParam(key: string, value: any): void {
            if (!key || typeof key !== 'string') return;
            // 시스템 예약어 보호
            if (key === '_WORK_TYPE_' || key === '#CLASS_NAME#') {
                try { console.warn('[chat] addParam: reserved key ignored:', key); } catch (e: any) { }
                return;
            }
            this._extraParams[key] = (value == null) ? '' : String(value);
        }

        /** 설정된 커스텀 파라미터 제거 */
        removeParam(key: string): void {
            if (key && this._extraParams[key] !== undefined) {
                delete this._extraParams[key];
            }
        }

        /** 모든 커스텀 파라미터 초기화 */
        clearParams(): void {
            this._extraParams = {};
        }

        /** 설정된 커스텀 파라미터 조회 (없으면 빈 문자열) */
        getParam(key: string): string {
            return (key && this._extraParams[key] !== undefined) ? this._extraParams[key] : '';
        }

        /** 전체 커스텀 파라미터 목록 반환 (복사본) */
        getParams(): { [key: string]: string } {
            let out: { [key: string]: string } = {};
            for (let k in this._extraParams) {
                if (this._extraParams.hasOwnProperty(k)) { out[k] = this._extraParams[k]; }
            }
            return out;
        }

        // ═══════════════════════════════════════
        //  보고서 지침 / 컨텍스트 (SYSTEM_PROMPT 에 덧붙이는 채널)
        // ═══════════════════════════════════════

        private static readonly INSTRUCTIONS_MAX_BYTES = 4096;
        private static readonly CONTEXT_MAX_BYTES = 8192;

        /** 보고서 전용 추가 지침. 서버가 config SYSTEM_PROMPT 를 교체하지 않고 뒤에 [Report Instructions] 섹션으로 붙인다.
         *  (systemPrompt 파라미터와 달리 도구 규칙·보안 규칙이 유지된다.) 4KB 초과분은 서버가 잘라낸다.
         *  빈 문자열/null 이면 스크립트 지침을 해제하고, 문서의 AI 옵션(「보고서 AI 설정 › AI Chat › AI 지침」)에 적힌 지침이 있으면 그것을 쓴다. */
        setInstructions(text: string | null): void {
            let t = (text == null) ? '' : String(text);
            if (t.length > ChatComponent.INSTRUCTIONS_MAX_BYTES) {
                try { console.warn('[chat] setInstructions: ' + t.length + ' chars exceeds ' + ChatComponent.INSTRUCTIONS_MAX_BYTES + ' — the server truncates the rest'); } catch (e: any) { }
            }
            this._instructions = t;
        }

        /** 실제로 보내는 지침 — 스크립트(setInstructions)가 준 값, 없으면 문서 AI 옵션의 AI 지침. 둘 다 없으면 ''. */
        getInstructions(): string { return this._effectiveInstructions(); }

        /** 스크립트 지침이 우선, 없으면 문서(Document.AIOption.Instructions). 상한을 넘는 문서 지침은 앞부분만 (서버와 같은 4KB) */
        private _effectiveInstructions(): string {
            if (this._instructions) return this._instructions;
            let opt: any = this._documentAiOption();
            let v = (opt && typeof opt.Instructions === 'string') ? opt.Instructions.replace(/^\s+|\s+$/g, '') : '';
            if (v.length > ChatComponent.INSTRUCTIONS_MAX_BYTES) v = v.substring(0, ChatComponent.INSTRUCTIONS_MAX_BYTES);
            return v;
        }

        /** 이 챗이 놓인 보고서 문서의 AI 옵션(Document.AIOption) — 디자이너 「보고서 AI 설정 › AI Chat」 이 저장한 블록. 못 찾으면 null */
        private _documentAiOption(): any {
            try {
                let viewer: any = this._resolveViewer();
                let opt: any = (viewer && viewer.Document) ? viewer.Document.AIOption : null;
                return (opt && typeof opt === 'object') ? opt : null;
            } catch (e: any) { return null; }
        }

        /** 이 챗이 놓인 보고서 뷰어 — setMatrix 로 받은 Matrix 의 뷰어 → 연결된 그리드·차트 컨트롤의 뷰어 → 챗 DOM 을 품은 뷰어(플랫폼 전역 AUD 의 뷰어 목록)
         *  → 활성 뷰어. 보고서 스크립트가 setMatrix 를 부르지 않아도 문서(AI 옵션 · 보고서 코드)를 찾을 수 있게 한다 (2026-10-28). 못 찾으면 null */
        private _resolveViewer(): any {
            try {
                let m: any = this._matrix;
                let viewer: any = (m && typeof m.getViewer === 'function') ? m.getViewer() : null;
                if (viewer) return viewer;
                let ctls: any[] = [this.gridCtl, this.chartCtl];
                for (let i = 0; i < ctls.length; i++) {
                    let ctl: any = ctls[i];
                    let hv: any = (ctl && typeof ctl.getViewer === 'function') ? ctl.getViewer() : null;
                    if (hv) return hv;
                }
                let aud: any = (typeof AUD !== 'undefined') ? (AUD as any) : null;
                if (!aud) return null;
                let el: any = this.container;
                let found: any = null;
                let all: any = (typeof aud.GetAllViewers === 'function') ? aud.GetAllViewers() : null;
                if (all && typeof all.ForEach === 'function' && el) {
                    all.ForEach(function (idx: number, v: any) {
                        if (!found && v && v.Element && typeof v.Element.contains === 'function' && v.Element.contains(el)) found = v;
                    });
                }
                if (found) return found;
                if (typeof aud.GetActiveViewer === 'function') return aud.GetActiveViewer() || null;
            } catch (e: any) { }
            return null;
        }

        /** 요청 시점 컨텍스트 공급자. 매 질문 전송 직전에 fn() 을 호출해 반환값(문자열 또는 JSON 직렬화 가능한 객체)을
         *  reportContext 로 동봉한다 — 서버는 [Report Context] 섹션에 '데이터'로 넣는다(지시로 따르지 않음).
         *  예외/직렬화 실패 시 그 요청에서는 생략하고 콘솔 경고. null 이면 해제. */
        setContextProvider(fn: (() => any) | null): void {
            if (fn != null && typeof fn !== 'function') {
                try { console.warn('[chat] setContextProvider: argument must be a function'); } catch (e: any) { }
                return;
            }
            this._contextProvider = fn;
        }

        /** 컨텍스트 공급자 실행 → 전송용 문자열. 없거나 실패하면 ''. */
        private _collectReportContext(): string {
            if (!this._contextProvider) return '';
            let v: any;
            try { v = this._contextProvider(); }
            catch (e: any) { try { console.warn('[chat] context provider threw — skipped for this request:', e); } catch (x: any) { } return ''; }
            if (v == null) return '';
            let text = '';
            if (typeof v === 'string') { text = v; }
            else {
                try { text = JSON.stringify(v); }
                catch (e: any) { try { console.warn('[chat] context provider result is not JSON-serializable — skipped:', e); } catch (x: any) { } return ''; }
                if (text === undefined) return '';
            }
            if (text.length > ChatComponent.CONTEXT_MAX_BYTES) {
                try { console.warn('[chat] reportContext ' + text.length + ' chars exceeds ' + ChatComponent.CONTEXT_MAX_BYTES + ' — the server truncates the rest'); } catch (e: any) { }
            }
            return text;
        }

        // ═══════════════════════════════════════
        //  보고서 스크립트 도구 등록 (Report Script Tools)
        // ═══════════════════════════════════════

        /** 최대 등록 수 / clientTools 직렬화 상한 / 결과 크기 상한 / 핸들러 타임아웃 / 연속 요청 깊이 상한 (설계 §3.2, §5.1, 합의 ②) */
        private static readonly SCRIPT_TOOL_MAX = 20;
        private static readonly SCRIPT_TOOL_MAX_BYTES = 16 * 1024;
        private static readonly SCRIPT_RESULT_MAX_BYTES = 32 * 1024;
        private static readonly SCRIPT_MAX_DEPTH = 3;
        private static readonly SCRIPT_RESERVED_PREFIXES: string[] = ['control', 'execute', 'search', 'load', 'render', 'query', 'find', 'calculate', 'validate', 'describe', 'script_'];

        /** 보고서 스크립트 함수를 코파일럿 도구로 등록한다. 검증 실패 시 예외 대신 콘솔 경고 + 등록 거부 (보고서 스크립트 전체가 죽지 않도록). */
        registerTool(def: ScriptToolDef): void {
            let reason = this._validateScriptTool(def);
            if (reason) {
                try { console.warn('[chat] registerTool rejected (' + reason + '):', def && def.name); } catch (e: any) { }
                return;
            }
            if (!this._scriptTools[def.name] && Object.keys(this._scriptTools).length >= ChatComponent.SCRIPT_TOOL_MAX) {
                try { console.warn('[chat] registerTool rejected (too many tools, max ' + ChatComponent.SCRIPT_TOOL_MAX + '):', def.name); } catch (e: any) { }
                return;
            }
            let kind: 'query' | 'action' = def.kind === 'action' ? 'action' : 'query';
            this._scriptTools[def.name] = {
                name: def.name,
                description: String(def.description).trim(),
                parameters: (def.parameters && typeof def.parameters === 'object') ? def.parameters : { type: 'object', properties: {} },
                kind: kind,
                // action 은 기본 승인 필요(§9A 대책 1 — 결정적 가드). query 는 기본 자동 실행(합의 ①). 개발자가 명시하면 그 값.
                confirm: (typeof def.confirm === 'boolean') ? def.confirm : (kind === 'action'),
                label: def.label ? String(def.label) : '',
                handler: def.handler,
                progressLabel: def.progressLabel ? String(def.progressLabel) : '',
                onCancel: (typeof def.onCancel === 'function') ? def.onCancel : undefined
            };
        }

        /** 등록 해제 */
        unregisterTool(name: string): void {
            if (name && this._scriptTools[name]) { delete this._scriptTools[name]; }
        }

        /** 등록된 도구 목록 (handler 제외 복사본) — 디버그/문서 생성용 */
        getRegisteredTools(): any[] {
            return this._scriptToolsForRequest();
        }

        private _validateScriptTool(def: ScriptToolDef): string {
            if (!def || typeof def !== 'object') return 'definition required';
            let name = def.name;
            if (typeof name !== 'string' || name.length < 3 || name.length > 48) return 'name length 3~48';
            let c0 = name.charAt(0);
            let isAlpha = function (c: string): boolean { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'); };
            if (!isAlpha(c0)) return 'name must start with a letter';
            for (let i = 1; i < name.length; i++) {
                let c = name.charAt(i);
                if (!(isAlpha(c) || (c >= '0' && c <= '9') || c === '_')) return 'name allows letters/digits/_ only';
            }
            let lower = name.toLowerCase();
            for (let i = 0; i < ChatComponent.SCRIPT_RESERVED_PREFIXES.length; i++) {
                if (lower.indexOf(ChatComponent.SCRIPT_RESERVED_PREFIXES[i]) === 0) return 'reserved prefix ' + ChatComponent.SCRIPT_RESERVED_PREFIXES[i];
            }
            if (typeof def.description !== 'string' || def.description.trim().length < 10) return 'description must be 10+ chars';
            if (def.parameters !== undefined && def.parameters !== null) {
                if (typeof def.parameters !== 'object' || def.parameters.type !== 'object') return 'parameters must be a JSON Schema with type "object"';
            }
            if (typeof def.handler !== 'function') return 'handler must be a function';
            return '';
        }

        /** 서버 전송용 도구 목록 (handler 제외). 직렬화 상한 초과 시 빈 배열 + 콘솔 사유 (§3.2). */
        private _scriptToolsForRequest(): any[] {
            let list: any[] = [];
            for (let k in this._scriptTools) {
                if (!this._scriptTools.hasOwnProperty(k)) continue;
                let d = this._scriptTools[k];
                list.push({ name: d.name, description: d.description, parameters: d.parameters, kind: d.kind, confirm: d.confirm, label: d.label });
            }
            if (list.length > 0 && JSON.stringify(list).length > ChatComponent.SCRIPT_TOOL_MAX_BYTES) {
                try { console.warn('[chat] clientTools exceeds ' + ChatComponent.SCRIPT_TOOL_MAX_BYTES + ' bytes — script tools disabled for this request. Shorten descriptions/parameters.'); } catch (e: any) { }
                return [];
            }
            return list;
        }

        // ═══════════════════════════════════════
        //  보고서 데이터소스 도구 등록 (Report DataSource Tools) — 서버가 실행한다
        //  설계: _AI_coding_guidelines/데이터_코파일럿_데이터소스도구_설계.md §2
        // ═══════════════════════════════════════

        private static readonly DS_TOOL_MAX = 10;
        private static readonly DS_TOOL_MAX_BYTES = 32 * 1024;
        private static readonly DS_RESERVED_PREFIXES: string[] = ['control', 'execute', 'search', 'load', 'render', 'query', 'find', 'calculate', 'validate', 'describe', 'script_', 'ds_'];

        /** 보고서 DataSource 를 코파일럿 도구로 등록한다. LLM 이 호출하면 **서버가** 그 DataSource SQL 을 파라미터 바인딩해 실행하고
         *  결과를 DuckDB 테이블(도구명)로 붙인다 — handler 없음, 승인 카드 없음(읽기 전용). 검증 실패 시 콘솔 경고 + 등록 거부. */
        registerDataSource(def: DataSourceToolDef): void {
            let reason = this._validateDataSourceTool(def);
            if (reason) {
                try { console.warn('[chat] registerDataSource rejected (' + reason + '):', def && def.name); } catch (e: any) { }
                return;
            }
            if (!this._dsTools[def.name] && Object.keys(this._dsTools).length >= ChatComponent.DS_TOOL_MAX) {
                try { console.warn('[chat] registerDataSource rejected (too many, max ' + ChatComponent.DS_TOOL_MAX + '):', def.name); } catch (e: any) { }
                return;
            }
            let params: DataSourceToolParam[] = [];
            let src = Array.isArray(def.params) ? def.params : [];
            for (let i = 0; i < src.length; i++) {
                let p = src[i];
                if (!p || typeof p.name !== 'string') continue;
                let t: 'string' | 'number' | 'date' = (p.type === 'number' || p.type === 'date') ? p.type : 'string';
                params.push({
                    name: p.name.trim(),
                    description: (typeof p.description === 'string') ? p.description.trim() : '',
                    required: p.required === true,
                    type: t,
                    example: (p.example !== undefined && p.example !== null) ? String(p.example) : '',
                    valueProvider: (typeof p.valueProvider === 'function') ? p.valueProvider : undefined
                });
            }
            let columns: any[] = [];
            let csrc = Array.isArray(def.columns) ? def.columns : [];
            for (let i = 0; i < csrc.length; i++) {
                let c = csrc[i];
                if (!c || typeof c.name !== 'string' || !c.name) continue;
                columns.push({ name: c.name, caption: c.caption ? String(c.caption) : '', description: c.description ? String(c.description) : '', key: c.key ? String(c.key) : '' });
            }
            this._dsTools[def.name] = {
                name: def.name,
                dataSource: String(def.dataSource).trim(),
                description: String(def.description).trim(),
                params: params,
                columns: columns,
                cacheTtlSec: (typeof def.cacheTtlSec === 'number' && def.cacheTtlSec >= 0) ? Math.floor(def.cacheTtlSec) : -1,
                maxRows: (typeof def.maxRows === 'number' && def.maxRows > 0) ? Math.floor(def.maxRows) : 0
            };
        }

        /** 등록 해제 */
        unregisterDataSource(name: string): void {
            if (name && this._dsTools[name]) { delete this._dsTools[name]; }
        }

        /** 등록 목록 (valueProvider 제외 복사본) — 디버그/문서 생성용 */
        getRegisteredDataSources(): any[] {
            return this._dsToolsForRequest(false);
        }

        private _validateDataSourceTool(def: DataSourceToolDef): string {
            if (!def || typeof def !== 'object') return 'definition required';
            let name = def.name;
            if (typeof name !== 'string' || name.length < 3 || name.length > 40) return 'name length 3~40';
            let isAlpha = function (c: string): boolean { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'); };
            if (!isAlpha(name.charAt(0))) return 'name must start with a letter';
            for (let i = 1; i < name.length; i++) {
                let c = name.charAt(i);
                if (!(isAlpha(c) || (c >= '0' && c <= '9') || c === '_')) return 'name allows letters/digits/_ only';
            }
            let lower = name.toLowerCase();
            if (lower === 'data') return 'name "data" is reserved (grid table)';
            for (let i = 0; i < ChatComponent.DS_RESERVED_PREFIXES.length; i++) {
                if (lower.indexOf(ChatComponent.DS_RESERVED_PREFIXES[i]) === 0) return 'reserved prefix ' + ChatComponent.DS_RESERVED_PREFIXES[i];
            }
            if (typeof def.dataSource !== 'string' || !def.dataSource.trim()) return 'dataSource (report DataSource name) required';
            if (typeof def.description !== 'string' || def.description.trim().length < 10) return 'description must be 10+ chars';
            if (def.params !== undefined && def.params !== null) {
                if (!Array.isArray(def.params)) return 'params must be an array';
                for (let i = 0; i < def.params.length; i++) {
                    let pn = def.params[i] && def.params[i].name;
                    if (typeof pn !== 'string' || !(pn.indexOf('VS_') === 0 || pn.indexOf('VN_') === 0) || pn.length < 4 || pn.length > 64) return 'param name must be VS_xxx / VN_xxx (' + pn + ')';
                    // 서버(DataSourceToolRegistry.isValidParamName)와 동일 규칙: 접두사 뒤는 문자/숫자/_ (한글 허용), 공백·기호 불가
                    for (let j = 3; j < pn.length; j++) {
                        let ch = pn.charAt(j);
                        let code = pn.charCodeAt(j);
                        let ok = ch === '_' || (ch >= '0' && ch <= '9') || isAlpha(ch) || code > 127;
                        if (!ok || ch === ' ' || ch === '　') return 'param name has an invalid character (' + pn + ')';
                    }
                }
            }
            return '';
        }

        /** 현재 보고서 코드 — ds_* 도구 실행 기준. Matrix(스크립트 객체)/Viewer/Document 순으로 탐색, 못 찾으면 ''. */
        private _resolveReportCode(): string {
            let pick = function (info: any): string {
                if (!info) return '';
                return info.CODE || info.Code || info.ReportCode || info.REPORT_CODE || '';
            };
            let m: any = this._matrix;
            try {
                if (m && typeof m.GetReportInfo === 'function') { let c = pick(m.GetReportInfo()); if (c) return c; }
                if (m && m.ReportInfo) { let c = pick(m.ReportInfo); if (c) return c; }
                let viewer: any = (m && typeof m.getViewer === 'function') ? m.getViewer() : null;
                if (viewer && typeof viewer.GetReportInfo === 'function') { let c = pick(viewer.GetReportInfo()); if (c) return c; }
                if (viewer && viewer.Document && viewer.Document.ReportInfo) { let c = pick(viewer.Document.ReportInfo); if (c) return c; }
                // 연결된 그리드/차트 컨트롤 → 뷰어 (Control.getViewer)
                let ctls: any[] = [this.gridCtl, this.chartCtl];
                for (let i = 0; i < ctls.length; i++) {
                    let ctl: any = ctls[i];
                    let hv: any = (ctl && typeof ctl.getViewer === 'function') ? ctl.getViewer() : null;
                    if (hv && typeof hv.GetReportInfo === 'function') { let c = pick(hv.GetReportInfo()); if (c) return c; }
                }
                // setMatrix 도 연결 컨트롤도 없는 챗(그리드 없는 화면에 직접 놓은 경우) — 챗 DOM 을 품은 뷰어에서 (2026-10-28)
                let rv: any = this._resolveViewer();
                if (rv && typeof rv.GetReportInfo === 'function') { let c = pick(rv.GetReportInfo()); if (c) return c; }
                if (rv && rv.Document && rv.Document.ReportInfo) { let c = pick(rv.Document.ReportInfo); if (c) return c; }
            } catch (e: any) { }
            return '';
        }

        /** 서버 전송용 목록. withDefaults=true 면 valueProvider 를 실행해 defaults 를 채운다(요청 직전). 직렬화 상한 초과 시 빈 배열. */
        private _dsToolsForRequest(withDefaults: boolean): any[] {
            let list: any[] = [];
            for (let k in this._dsTools) {
                if (!this._dsTools.hasOwnProperty(k)) continue;
                let d = this._dsTools[k];
                let params: any[] = [];
                let defaults: any = {};
                for (let i = 0; i < d.params.length; i++) {
                    let p = d.params[i];
                    params.push({ name: p.name, description: p.description, required: p.required, type: p.type, example: p.example });
                    if (withDefaults && p.valueProvider) {
                        try {
                            let v = p.valueProvider();
                            if (v !== undefined && v !== null && v !== '') defaults[p.name] = Array.isArray(v) ? v.join(',') : String(v);
                        } catch (e: any) { try { console.warn('[chat] valueProvider failed for ' + d.name + '.' + p.name + ':', e); } catch (x: any) { } }
                    }
                }
                let item: any = { name: d.name, dataSource: d.dataSource, description: d.description, params: params, columns: d.columns };
                if (d.cacheTtlSec >= 0) item.cacheTtlSec = d.cacheTtlSec;
                if (d.maxRows > 0) item.maxRows = d.maxRows;
                if (withDefaults) item.defaults = defaults;
                list.push(item);
            }
            if (list.length > 0 && JSON.stringify(list).length > ChatComponent.DS_TOOL_MAX_BYTES) {
                try { console.warn('[chat] clientDataSources exceeds ' + ChatComponent.DS_TOOL_MAX_BYTES + ' bytes — datasource tools disabled for this request.'); } catch (e: any) { }
                return [];
            }
            return list;
        }

        /** 서버 <!--DS_RESULT:{table,path,hash,rowCount,truncated,cached}--> 처리 — 결과 CSV 경로를 _uploadPaths 에 넣어
         *  다음 요청부터 기존 uploadPaths 로 자동 재attach 되게 한다(서버 대화 상태 없음, 설계 §2.4). */
        private _processDsResults(): void {
            let pending = this._pendingDsResults;
            this._pendingDsResults = [];
            for (let i = 0; i < pending.length; i++) {
                let r = pending[i];
                if (!r || !r.table || !r.path) continue;
                this._uploadPaths[String(r.table)] = { path: String(r.path), hash: String(r.hash || '') };
                try { console.info('[chat] datasource table attached: ' + r.table + ' rows=' + r.rowCount + (r.truncated ? ' (truncated)' : '') + (r.cached ? ' (cached)' : '')); } catch (e: any) { }
            }
        }

        // ═══════════════════════════════════════
        //  그리드 데이터 추출
        // ═══════════════════════════════════════

        private _extractGridData(ctl: any): string {
            if (!ctl) return '';
            let type: string = ctl.Type || '';
            if (type === 'OlapGrid') {
                return this._extractOlapData(ctl);
            } else if (type === 'DataGrid' || type === 'GroupGrid' || type === 'TreeGrid') {
                return this._extractTableData(ctl);
            }
            return '';
        }

        /** OlapGrid: getSummaryTable()로 피벗 결과 추출 */
        private _extractOlapData(olap: any): string {
            let sb = "## " + (olap.Name || 'OlapGrid') + " (피벗 데이터)\n";
            try {
                let rowFields: string[] = olap.getFieldNames(1) || []; // enArea.Row
                let colFields: string[] = olap.getFieldNames(2) || []; // enArea.Column
                let valFields: string[] = olap.getFieldNames(4) || []; // enArea.Data
                sb += "- 행 필드: " + (rowFields.length > 0 ? rowFields.join(", ") : "(없음)") + "\n";
                sb += "- 열 필드: " + (colFields.length > 0 ? colFields.join(", ") : "(없음)") + "\n";
                sb += "- 값 필드: " + (valFields.length > 0 ? valFields.join(", ") : "(없음)") + "\n";
                sb += "- 행 수: " + olap.RowCount + ", 열 수: " + olap.ColumnCount + "\n";
            } catch (e: any) { }

            try {
                let selection = olap.getSelection();
                selection.SelectAll();
                let dataTable: any = selection.getSummaryTable();
                if (dataTable) {
                    sb += this._dataTableToMarkdown(dataTable, 200);
                }
            } catch (e: any) { }

            return sb;
        }

        /** Chart 컴포넌트: GetDataSet().GetTable(0) → JSON 배열 문자열.
         *  서버 inline 전송용. 100행 초과 시 상위 50행으로 샘플링 (토큰 보호).
         *  반환: '{"rowCount":N,"sampled":bool,"columns":[...],"rows":[...]}' — 빈 문자열이면 데이터 없음. */
        private _extractChartData(chart: any): string {
            if (!chart) return '';
            const MAX_INLINE_ROWS = 100;
            const SAMPLE_ROWS = 50;
            try {
                let ds = chart.GetDataSet();
                if (!ds || ds.GetTableCount() === 0) return '';
                let dt = ds.GetTable(0);
                if (!dt) return '';
                let columns: string[] = dt.GetColumnNames() || [];
                let rowCount: number = dt.GetRowCount();
                if (columns.length === 0 || rowCount === 0) return '';
                let limit = rowCount > MAX_INLINE_ROWS ? SAMPLE_ROWS : rowCount;
                let rows: any[] = [];
                for (let r = 0; r < limit; r++) {
                    let row = dt.GetRow(r);
                    let obj: any = {};
                    for (let c = 0; c < columns.length; c++) {
                        obj[columns[c]] = row.GetValue(columns[c]);
                    }
                    rows.push(obj);
                }
                return JSON.stringify({
                    rowCount: rowCount,
                    sampled: rowCount > MAX_INLINE_ROWS,
                    columns: columns,
                    rows: rows
                });
            } catch (e: any) {
                try { console.warn('[chat] _extractChartData failed:', e && e.message); } catch (x: any) { }
                return '';
            }
        }

        /** 컨트롤의 가로 정렬 값 → 'left' | 'center' | 'right' | ''. DataGrid TextPosition(start/center/end 문자열) · OlapGrid TextAlignment(enHorizonAlign 0 Left/1 Right/2 Center) */
        private _alignOf(v: any): string {
            if (v === null || v === undefined || v === '') return '';
            if (typeof v === 'number') return v === 0 ? 'left' : (v === 1 ? 'right' : (v === 2 ? 'center' : ''));
            let t: string = String(v).toLowerCase();
            if (t === 'start' || t === 'left') return 'left';
            if (t === 'end' || t === 'right') return 'right';
            if (t === 'center' || t === 'middle') return 'center';
            return '';
        }

        /** 그리드 현재 레이아웃 추출 — LLM 이 후속 액션을 정확히 판단하기 위한 컨텍스트.
         *  - OlapGrid: 필드별 Area(Row/Column/Data/Hidden)/Category/Visible/Filter 상태, 정렬, TopFilter
         *  - DataGrid: 컬럼 Visible/Sort/Filter
         *  반환: JSON 문자열. 비어있으면 미동봉. */
        /** 화면 데이터 실행 규격 — 서버 loadScreenData 도구의 재료 (기간 비교 설계 2판 D1, 2026-10-28).
         *  그리드가 그 자리에서 만드는 내보내기 규격을 그대로 보낸다 — 데이터 학습 설정 창이 받는 묶음(InputXml·MetaXml·Params)과 같은 것.
         *  DataGrid 계열: 멀티헤더를 잠시 끄고 CreateCSVExportXML(화면 CSV 와 같은 모양) + CreateMetaXML · OlapGrid: CreateExecuteJSON(SummaryExport) + CreateMetaXml.
         *  데이터소스가 없는 그리드(스크립트 SetData)는 규격이 없다 → '' (도구가 병합되지 않는다). 실패해도 전송은 막지 않는다. */
        private _collectScreenSpec(): string {
            let ctl = this.gridCtl;
            if (!ctl || !ctl.DataSource) return '';
            try {
                let type = String(ctl.Type || '');
                let inputXml = '', metaXml = '';
                let params: any[] = [];
                if (type === 'OlapGrid') {
                    if (typeof ctl.CreateExecuteJSON !== 'function') return '';
                    let exec = ctl.CreateExecuteJSON(5 /* enOlapCommandType.SummaryExport */, {});
                    if (!exec) return '';
                    inputXml = JSON.stringify(exec);
                    try { if (typeof ctl.CreateMetaXml === 'function') metaXml = String(ctl.CreateMetaXml('Export', '') || ''); } catch (e: any) { metaXml = ''; }
                    params = this._paramsFromExecJson(exec);
                } else if (type === 'DataGrid' || type === 'GroupGrid' || type === 'TreeGrid') {
                    if (typeof ctl.CreateCSVExportXML !== 'function') return '';
                    let restore = false;
                    try {
                        if (ctl.UseMultiHeader === true) { ctl.UseMultiHeader = false; restore = true; }   // flatHeaderExport 와 같은 토글 — 화면 CSV 와 컬럼이 같아진다
                        inputXml = String(ctl.CreateCSVExportXML() || '');
                    } finally {
                        if (restore) { try { ctl.UseMultiHeader = true; } catch (e: any) { } }
                    }
                    try { if (typeof ctl.CreateMetaXML === 'function') metaXml = String(ctl.CreateMetaXML() || ''); } catch (e: any) { metaXml = ''; }
                    params = this._paramsFromExportXml(inputXml);
                } else {
                    return '';
                }
                if (!inputXml) return '';
                let spec = {
                    control: String(ctl.Name || ''),
                    controlType: type,
                    dataSource: String(ctl.DataSource || ''),
                    inputXml: inputXml,
                    metaXml: metaXml,
                    params: params,
                    fingerprint: this._fastHash(inputXml + '|' + metaXml)
                };
                try { console.debug('[chat] screenSpec kind=' + (type === 'OlapGrid' ? 'olap' : 'grid') + ' inputXml=' + inputXml.length + 'B metaXml=' + metaXml.length + 'B params=' + params.length); } catch (e: any) { }
                return JSON.stringify(spec);
            } catch (e: any) {
                try { console.warn('[chat] screenSpec skipped:', e && e.message); } catch (x: any) { }
                return '';
            }
        }

        /** OlapGrid 실행 JSON 의 조회조건 — DataSource.DataSources.Datas[0].Params [{Name, ParamType, Value[]}] → [{name, value, type}] */
        private _paramsFromExecJson(exec: any): any[] {
            let out: any[] = [];
            try {
                let ds = exec && exec.DataSource ? exec.DataSource : exec;
                let datas = ds && ds.DataSources && Array.isArray(ds.DataSources.Datas) ? ds.DataSources.Datas : null;
                let list = datas && datas.length > 0 && Array.isArray(datas[0].Params) ? datas[0].Params : [];
                for (let i = 0; i < list.length; i++) {
                    let p = list[i];
                    if (!p || !p.Name) continue;
                    let name = String(p.Name);
                    if (name.indexOf(':') === 0) name = name.substring(1);
                    let v = p.Value;
                    let value = Array.isArray(v) ? v.map(function (x: any) { return x == null ? '' : String(x); }).join(',') : (v == null ? '' : String(v));
                    out.push({ name: name, value: value, type: String(p.ParamType || '') });
                }
            } catch (e: any) { }
            return out;
        }

        /** 그리드 내보내기 XML 의 조회조건 — ParamGroups/ParamGroup[0]/Params/Param(Name, ParamType)/Value* → [{name, value, type}] */
        private _paramsFromExportXml(xml: string): any[] {
            let out: any[] = [];
            try {
                let doc = new DOMParser().parseFromString(xml, 'text/xml');
                if (doc.getElementsByTagName('parsererror').length > 0) return out;
                let groups = doc.getElementsByTagName('ParamGroup');
                if (!groups || groups.length === 0) return out;
                let paramsEl: Element | null = null;
                for (let n = groups[0].firstChild; n; n = n.nextSibling) {
                    if (n.nodeType === 1 && (n as Element).tagName === 'Params') { paramsEl = n as Element; break; }
                }
                if (!paramsEl) return out;
                for (let n = paramsEl.firstChild; n; n = n.nextSibling) {
                    if (n.nodeType !== 1 || (n as Element).tagName !== 'Param') continue;
                    let p = n as Element;
                    let name = String(p.getAttribute('Name') || '');
                    if (!name) continue;
                    if (name.indexOf(':') === 0) name = name.substring(1);
                    let values: string[] = [];
                    for (let v = p.firstChild; v; v = v.nextSibling) {
                        if (v.nodeType === 1 && (v as Element).tagName === 'Value') values.push(String((v as Element).textContent || ''));
                    }
                    out.push({ name: name, value: values.join(','), type: String(p.getAttribute('ParamType') || '') });
                }
            } catch (e: any) { }
            return out;
        }

        private _extractGridLayout(ctl: any): string {
            if (!ctl) return '';
            try {
                let out: any = { controlType: ctl.Type || '', name: ctl.Name || '' };
                if (ctl.Type === 'OlapGrid') {
                    let areaLabel: any = { 0: 'Hidden', 1: 'Row', 2: 'Column', 3: 'Filter', 4: 'Data' };
                    let categoryLabel: any = { 0: 'Dimension', 1: 'Attribute', 2: 'Measure', 4: 'Period' };
                    let fields = ctl.getFields() || [];
                    let fieldList: any[] = [];
                    // Write-Back 가능 여부는 두 조건의 AND — OlapGrid.Options.EnableWriteBack && 필드.EditMethod > 0.
                    // LLM 이 "어느 컬럼을 수정할 수 있나"에 답하고 controlWriteBack 대상 필드를 고르는 근거이므로 레이아웃에 실어 보낸다.
                    let wbEnabled: boolean = !!(ctl.Options && ctl.Options.EnableWriteBack === true);
                    let editMethodLabel: any = { 0: 'None', 1: 'Weighted', 2: 'Even', 3: 'WeightedForce', 4: 'EvenForce', 90: 'SameValue' };
                    let editable: any[] = [];
                    for (let i = 0; i < fields.length; i++) {
                        let f = fields[i];
                        let em: number = (typeof f.EditMethod === 'number') ? f.EditMethod : 0;
                        let isEditable: boolean = wbEnabled && em > 0;
                        let item: any = {
                            name: f.Name,
                            caption: this._shownCaption(f),   // 다국어 필드는 번역된 캡션 — [Data Schema] 헤더와 같은 글자여야 모델이 name 과 잇는다
                            area: areaLabel[f.Area] || ('Area' + f.Area),
                            category: categoryLabel[f.Category] || ('Category' + f.Category),
                            summaryType: f.SummaryType,
                            sort: f.SortType === 1 ? 'asc' : (f.SortType === 2 ? 'desc' : null),
                            hasFilter: !!(f.FilterInfo && f.FilterInfo.Values && f.FilterInfo.Values.length > 0),
                            filterValues: (f.FilterInfo && f.FilterInfo.Values) ? f.FilterInfo.Values : null
                        };
                        // 표시 포맷·정렬 — 서버 결과표({{table}})·차트 [데이터 보기]가 동명 컬럼에 상속한다 (2026-10-27 결과표 포맷·정렬 설계 §4-2). 저장값 그대로 — 기본값 추정 없음
                        if (typeof f.DataType === 'number') item.dataType = f.DataType;
                        if (f.Format) item.format = String(f.Format);
                        // TextAlignment 는 데이터부(값 영역) 정렬이고 기본이 Right — 행·열 영역의 차원 필드는 헤더부 정렬(HeaderAlignment)이 화면 정렬이다 (2026-10-28: 차원 컬럼이 오른쪽으로 상속되던 문제)
                        let olapAlign: string = this._alignOf(f.Area === 4 /* enArea.Data */ ? f.TextAlignment : f.HeaderAlignment);
                        if (olapAlign) item.align = olapAlign;
                        if (em > 0) {
                            item.editMethod = editMethodLabel[em] || ('EditMethod' + em);
                            if (f.EditMethodRef) item.editMethodRef = f.EditMethodRef;       // 가중치 배분 기준 필드
                            if (typeof f.EditPrecision === 'number') item.editPrecision = f.EditPrecision; // 배분 소수 자릿수
                            item.writeBackEditable = isEditable;
                        }
                        if (isEditable) editable.push(f.Name);
                        fieldList.push(item);
                    }
                    out.fields = fieldList;
                    out.writeBack = {
                        enabled: wbEnabled,
                        editableFields: editable,
                        manualUpdate: !!(ctl.Options && ctl.Options.ManualUpdate === true),
                        createRecord: !!(ctl.Options && ctl.Options.EnableCreateRecord === true)
                    };
                } else {
                    // DataGrid/GroupGrid/TreeGrid
                    let cols: any[] = [];
                    let colCount = ctl.GetColumnCount ? ctl.GetColumnCount() : 0;
                    for (let c = 0; c < colCount; c++) {
                        let fld: any = ctl.GetField ? ctl.GetField(c) : null;
                        if (!fld) continue;
                        let col: any = {
                            name: fld.Name,
                            caption: this._shownCaption(fld),
                            visible: fld.Visible !== false,
                            dataType: fld.DataType
                        };
                        // 표시 포맷·정렬 (2026-10-27 §4-2). 날짜 컬럼은 DataFormat 이 표기 포맷
                        let dgFmt: string = fld.Format ? String(fld.Format) : (fld.DataFormat ? String(fld.DataFormat) : '');
                        if (dgFmt) col.format = dgFmt;
                        let dgAlign: string = this._alignOf(fld.TextPosition);
                        if (dgAlign) col.align = dgAlign;
                        cols.push(col);
                    }
                    out.columns = cols;
                }
                return JSON.stringify(out);
            } catch (e: any) {
                try { console.warn('[chat] _extractGridLayout failed:', e && e.message); } catch (x: any) { }
                return '';
            }
        }

        /** DataGrid/GroupGrid/TreeGrid: GetDataSet()로 데이터 추출 */
        private _extractTableData(grid: any): string {
            let sb = "## " + (grid.Name || 'DataGrid') + " (표 데이터)\n";
            try {
                let ds = grid.GetDataSet();
                if (!ds || ds.GetTableCount() === 0) return sb;
                let dataTable = ds.GetTable(0);
                if (dataTable) {
                    sb += this._dataTableToMarkdown(dataTable, 200);
                }
            } catch (e: any) { }
            return sb;
        }

        /** DataTable → Markdown 테이블 변환 */
        private _dataTableToMarkdown(dataTable: any, maxRows: number): string {
            let columns: string[] = dataTable.GetColumnNames();
            let rowCount: number = dataTable.GetRowCount();
            if (!columns || columns.length === 0 || rowCount === 0) return '';

            let sb = "\n### 데이터 (" + rowCount + "건";
            if (rowCount > maxRows) { sb += ", 상위 " + maxRows + "건 표시"; }
            sb += ")\n\n";

            sb += "| " + columns.join(" | ") + " |\n";
            sb += "|" + columns.map(function () { return "---"; }).join("|") + "|\n";

            let limit = Math.min(rowCount, maxRows);
            for (let r = 0; r < limit; r++) {
                let row = dataTable.GetRow(r);
                let vals: string[] = [];
                for (let c = 0; c < columns.length; c++) {
                    let val = row.GetValue(columns[c]);
                    vals.push(val == null ? "" : String(val));
                }
                sb += "| " + vals.join(" | ") + " |\n";
            }
            return sb;
        }

        // ═══════════════════════════════════════
        //  내장 SSE 스트리밍 통신
        // ═══════════════════════════════════════

        /** 현재 요청의 실행키 — 서버 CancelManager 등록 키 (Packet.resolveCancelKey 의 'hashcode'). */
        private _cancelKey: string = "";

        /** 서버 취소 패킷 전송 (SID '#009' + hashcode — DataSet.ts ServiceCall Cancel 규약).
         *  서버는 CancelManager.ExecuteCancel(key) 로 등록된 ICancel(LLM 커넥션/DuckDB)을 끊는다. */
        private _sendServerCancel(key: string): void {
            if (!key) return;
            try {
                let params = new URLSearchParams();
                params.append("SID", "#009");
                params.append("ENC", "False");
                params.append("EXT", "");
                params.append("OUT", "1");
                params.append("hashcode", key);
                fetch((AUD as any).GlobalConfig.MATRIX_DATASET_MAF, {
                    method: "POST", body: params, credentials: "include"
                })["catch"](function () { /* 취소 실패 무시 — 서버 타임아웃이 정리 */ });
            } catch (e: any) { /* ignore */ }
        }

        /** 진행 중인 스트리밍 요청 취소 */
        cancelStream(): void {
            this._csvWait = false;
            // CSV 내보내기를 기다리던 중 취소 — 진행 중 내보내기 Promise 를 버리고 턴을 넘긴다. 안 버리면 콜백이 안 오는 내보내기(취소·오류)가
            // _exportPromise 에 남아 다음 질문도 그 Promise 를 영원히 기다린다 (2026-10-20 실측: 취소 뒤 아무 동작 없음)
            this._turnSeq++;
            this._exportPromise = null; this._exportGrid = null;
            if (this._abortCtl) {
                this._abortCtl.abort();
                this._abortCtl = null;
            }
            // 서버측 취소 (LLM 커넥션/DuckDB 자원 해제)
            let key = this._cancelKey;
            this._cancelKey = "";
            this._sendServerCancel(key);
            // 실행 중인 보고서 스크립트 도구에 취소를 알린다(기다리지 않음) — 입력창 [중단] 은 도구 실행 구간에도 보인다 (2026-10-28 요청 2)
            let hadTools = this._runningTools.length > 0;
            this._cancelRunningTools();
            let stoppedEl: HTMLDivElement | null = this.isStreaming ? this.streamingEl : null;
            if (this.isStreaming) {
                this.finishStream();
            }
            if (hadTools) this._removeTrailingEmptyAssistant();   // 도구 진행 버블(본문 없음)은 지운다
            // 받은 본문이 있는 답변은 옅게 두고 아래에 "중단됨 · [다시 보내기]" (2026-11-03 시안 03). 본문 없이 멈췼으면 종전대로 지워진다
            if (stoppedEl && stoppedEl.parentNode && (stoppedEl.textContent || '').trim() !== '') this._markStopped(stoppedEl);
        }

        /** 멈춘 답변 표시 — 버블을 옅게, 래퍼 끝에 .dc-aft(중단됨 + [다시 보내기]). 다시 보내기 = 마지막 질문을 그대로 다시 전송 */
        private _markStopped(bubble: HTMLElement): void {
            let self = this;
            bubble.classList.add('dc-fade');
            let aft = document.createElement('div'); aft.className = 'dc-aft';
            let st = document.createElement('span'); st.className = 'dc-hint'; st.textContent = this._t.stopped || 'Stopped'; aft.appendChild(st);
            let q = this._lastUserMessage;
            if (q) {
                let b = document.createElement('button') as HTMLButtonElement; b.type = 'button'; b.className = 'dc-gh dc-pk';
                b.innerHTML = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 11-1.6-3.9M13.5 2.5v2.6h-2.6"/></svg>';
                let sp = document.createElement('span'); sp.textContent = this._t.resend || 'Send again'; b.appendChild(sp);
                b.addEventListener('click', function () { if (self.isStreaming) return; b.disabled = true; self.sendMessage(q); });
                aft.appendChild(b);
            }
            if (bubble.parentNode) bubble.parentNode.appendChild(aft);
            this._scrollToBottom();
        }

        private _callLLMStream(userMessage: string): void {
            let self = this;
            this._pendingRoute = null;   // 이전 턴의 라우팅 잔여물 제거
            this._pendingReports = [];   // 이전 턴의 보고서 마커 잔여물 제거
            this._pendingPlans = [];     // 이전 턴의 승인 플랜 잔여물 제거
            this._pendingCompares = [];  // 이전 턴의 비교 후보 카드 잔여물 제거 (2026-10-29)
            this._pendingTransient = false;
            // 새 턴 — 스크립트 도구 연속 요청 상태 초기화
            this._pendingClientCall = null;
            this._pendingDsResults = [];
            this._turnToolTail = [];
            this._turnToolSummary = [];
            this._continuationDepth = 0;
            this._carriedActions = [];
            this._turnSeq++;

            // 이전 요청이 진행 중이면 취소
            if (this._abortCtl) {
                this._abortCtl.abort();
                this._abortCtl = null;
                if (this.isStreaming) {
                    this.finishStream();
                }
            }

            // 대화 이력 구성 (system 메시지 제외, 마지막 사용자 메시지 제외 — userMessage로 별도 전송)
            let historyForLLM = this.messages
                .filter(function (m: ChatMessage) { return m.role !== "system" && !m.transient; });

            // 마지막 메시지가 현재 사용자 입력이면 제거 (userMessage 파라미터로 별도 전송되므로 중복 방지)
            if (historyForLLM.length > 0 && historyForLLM[historyForLLM.length - 1].content === userMessage) {
                historyForLLM = historyForLLM.slice(0, -1);
            }

            // 최근 N턴만 전송
            let max: number = this.config.MaxHistory || 20;
            if (historyForLLM.length > max) {
                historyForLLM = historyForLLM.slice(-max);
            }
            // 이력은 사용자 질문으로 시작한다 — 잘린 자리가 답이면 그 답도 뺀다(짝 없는 답이 맨 앞이면 무엇에 대한 답인지 모른다, 2026-11-03 P2-3)
            while (historyForLLM.length > 0 && historyForLLM[0].role !== 'user') { historyForLLM = historyForLLM.slice(1); }
            // 스크립트 도구 요약 줄을 content 앞에 접두 (§5.6 — 값 보존이 아니라 재호출 힌트). 저장본은 그대로 두고 전송본만 바꾼다.
            historyForLLM = historyForLLM.map(function (m: ChatMessage): ChatMessage {
                // 표 출처 앵커(<!--TBL:id-->)는 화면 전용 — 서버 history 에 싣지 않는다 (2026-10-27)
                let body = m.content ? m.content.replace(/<!--TBL:[A-Za-z0-9_-]+-->/g, '') : m.content;
                if (m.role === 'assistant' && m.toolSummary) { return { role: m.role, content: m.toolSummary + '\n' + body }; }
                return { role: m.role, content: body };
            });
            this._lastUserMessage = userMessage;
            this._lastHistory = historyForLLM;


            // CSV Export 후 서버에 csvPath 전달 (Tool Use 방식)
            // csvPath가 캐시되어 있으면 바로 사용, 없으면 Export 실행
            if (this._csvPath && this.gridCtl) {
                this._doStreamRequest(userMessage, historyForLLM);
            } else if (this.gridCtl) {
                this._exportCSVThenStream(userMessage, historyForLLM);
            } else {
                // 그리드 미연결 — csvPath 없이 LLMToolChatStream 으로 (서버 "데이터 없음" 모드, 2026-10-20).
                // 종전의 Phase 1 fallback(LLMChatStream) 은 도구·타 보고서 데이터·근거 카드가 전혀 없어 코파일럿이 동작하지 않는 것처럼 보였다.
                this._doStreamRequest(userMessage, historyForLLM);
            }
        }

        /** 그리드에서 CSV Export → csvPath 획득 → 서버 호출 */
        private _exportCSVThenStream(userMessage: string, history: ChatMessage[]): void {
            let self = this;
            if (!this.gridCtl) return;

            // 스트리밍 버블 + "데이터 준비 중" 표시. 포커스 때 선행 내보내기가 시작돼 있으면 그 Promise 를 그대로 기다린다 (2026-10-20)
            this.appendMessage("assistant", "");
            this.updateStreamingMessage(this._t.preparingData);
            let turn = this._turnSeq;
            this._csvWait = true; this._updateSendBtnsUI();   // 전송 버튼 자리에 점 3개 (시안 02e)
            this._ensureCsvExport().then(function (p: string) {
                self._csvWait = false; self._updateSendBtnsUI();
                if (self._turnSeq !== turn) return;   // 기다리는 동안 취소되었거나 새 질문이 왔다 — 이 턴은 버린다
                if (!p) {
                    // 프로그레스 바에서 취소한 경우는 오류가 아니다 — 취소 안내만 보이고 턴을 닫는다
                    self.updateStreamingMessage(self._exportCancelled ? self._t.exportCancelled : "**오류:** CSV 내보내기 실패");
                    self.finishStream();
                    return;
                }
                self.updateStreamingMessage("");
                self._doStreamRequest(userMessage, history);
            });
        }

        /** LLMToolChatStream 호출 (csvPath 기반 — Tool Use) */
        /** @param cont 연속 요청(2-턴) 정보 — 스크립트 도구 실행 결과를 chatHistory 꼬리에 붙여 재요청할 때만 전달 */
        private _doStreamRequest(userMessage: string, history: ChatMessage[], cont?: { of: string; round: number; depth: number; tail: any[] }): void {
            let self = this;

            this._abortCtl = new AbortController();
            let signal = this._abortCtl.signal;

            // 스트리밍 버블이 아직 없으면 추가
            if (!this.isStreaming) {
                this.appendMessage("assistant", "");
            }

            let servletUrl: string =  (AUD as any).GlobalConfig.MATRIX_DATASET_MAF;

            let formData = new FormData();
            formData.append("_WORK_TYPE_", "STREAM");
            // 서버 핸들러: 보고서 옵션으로 override 가능 (기본 LLMToolChatStream = Full 모드)
            let serverHandler: string = this.config.ServerHandler || "LLMToolChatStream";
            formData.append("#CLASS_NAME#", serverHandler);
            // 서버 취소 등록 키 (CancelManager) — cancelStream() 이 #009 패킷으로 취소
            this._cancelKey = "chat_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 10);
            formData.append("hashcode", this._cancelKey);
            // LLM config 파일명 (비우면 핸들러 기본값 사용)
            if (this.config.LLMConfigFile) {
                formData.append("llmConfigFile", this.config.LLMConfigFile);
            }
            // 보고서 제목 — Lite 모드의 {reportTitle} placeholder 치환용
            let reportTitle: string = '';
            try {
                if (this._matrix && this._matrix.ReportInfo) {
                    reportTitle = this._matrix.ReportInfo.Description || this._matrix.ReportInfo.Name || '';
                }
            } catch (e: any) { }
            if (reportTitle) { formData.append("reportTitle", reportTitle); }

            formData.append("llmName", this.config.LLMName || '');
            formData.append("csvPath", this._csvPath || '');
            // 차트 컨트롤 등록 여부 — 서버가 controlChart 유효성을 결정적으로 판별 (uploadPaths 근사보다 정확)
            formData.append("hasChartControl", this.chartCtl ? "true" : "false");
            formData.append("userMessage", userMessage);
            if (cont) {
                // 연속 요청: 히스토리 = 원 히스토리 + user(원 질문) + assistant(tool_calls)/tool 꼬리. 서버는 userMessage 를 다시 넣지 않는다 (§5.2).
                let contHistory: any[] = (history as any[]).concat([{ role: 'user', content: userMessage }], cont.tail);
                formData.append("chatHistory", JSON.stringify(contHistory));
                formData.append("continuation", "true");
                formData.append("continuationOf", cont.of);
                formData.append("roundOffset", String(cont.round + 1));
                formData.append("continuationDepth", String(cont.depth));
            } else {
                formData.append("chatHistory", JSON.stringify(history));
            }
            if (this._metaInfo) { formData.append("metaInfo", this._metaInfo); }
            // 보고서 스크립트 도구 목록(handler 제외) — 서버가 script_<name> 도구로 병합. 없으면 기능 비활성 (§4.1)
            let scriptTools = this._scriptToolsForRequest();
            if (scriptTools.length > 0) { formData.append("clientTools", JSON.stringify(scriptTools)); }
            // 보고서 데이터소스 도구 — 서버가 실행 (설계: 데이터_코파일럿_데이터소스도구_설계.md). valueProvider 는 여기서 실행해 defaults 로 동봉.
            let dsTools = this._dsToolsForRequest(true);
            let reportCodeSent = false;
            if (dsTools.length > 0) {
                formData.append("clientDataSources", JSON.stringify(dsTools));
                // ds_* 실행용 보고서 코드 — 메타 미사용 보고서는 metaInfo.metaCode 가 없으므로 별도 동봉 (서버가 읽기 권한 재검증)
                let reportCode = this._resolveReportCode();
                if (reportCode) { formData.append("reportCode", reportCode); reportCodeSent = true; }
                else { console.warn('[ChatComponent] reportCode could not be resolved — ds_* tools will fail with NO_REPORT_CONTEXT'); }
            }
            // 화면 데이터 실행 규격 — 활성 그리드의 inputXml/metaXml + 조건 현재 값. 서버가 [Current Conditions] 와 loadScreenData 도구를 켠다 (연속 요청에도 동봉)
            let screenSpec = this._collectScreenSpec();
            if (screenSpec) {
                formData.append('screenSpec', screenSpec);
                if (!reportCodeSent) {
                    let rc = this._resolveReportCode();
                    if (rc) { formData.append('reportCode', rc); reportCodeSent = true; }
                }
            }
            // 타 보고서 참조 — 가져올 데이터(CrossReportCodes) 또는 보고서 안내(FindReportScope/Codes)가 켜져 있을 때만 crossReport*/findReport* 동봉 (실패해도 전송은 계속)
            this._appendCrossReportParams(formData, reportCodeSent);
            // 보고서 지침 / 요청 시점 컨텍스트 — SYSTEM_PROMPT 뒤에 덧붙는다 (연속 요청에도 동일하게 동봉)
            let reportInstructions = this._effectiveInstructions();   // 스크립트 지침 → 없으면 문서 AI 옵션의 AI 지침
            if (reportInstructions) { formData.append("reportInstructions", reportInstructions); }
            // 진단용 — 서버 로그 [REPORT_PROMPT] 와 짝. 지침이 안 가는 이유가 클라이언트(빈 값)인지 서버인지 콘솔에서 가른다 (2026-10-28)
            try { console.debug('[chat] reportInstructions ' + (reportInstructions ? reportInstructions.length + ' chars (' + (this._instructions ? 'script' : 'document') + ')' : 'none')); } catch (e: any) { }
            let reportContext = this._collectReportContext();
            if (reportContext) { formData.append("reportContext", reportContext); }
            // 재조회 뒤 첫 질문 — 서버가 시스템 프롬프트에 "이전 답의 숫자는 옛 데이터" 를 적는다. 한 번만 보낸다
            if (this._dataRefreshedPending) { formData.append("dataRefreshed", "true"); this._dataRefreshedPending = false; }

            // 업로드된 컨트롤 데이터 경로 동봉 — 서버가 DuckDB 에 attach 하여 queryUploadData 도구로 조회
            let uploads: any[] = [];
            for (let k in this._uploadPaths) {
                if (this._uploadPaths.hasOwnProperty(k) && this._uploadPaths[k] && this._uploadPaths[k].path) {
                    uploads.push({ name: k, path: this._uploadPaths[k].path });
                }
            }
            if (uploads.length > 0) {
                formData.append("uploadPaths", JSON.stringify(uploads));
            }

            // 그리드 현재 레이아웃 동봉 — LLM 이 후속 액션(피벗/필터/정렬 등)을 정확히 판단하기 위한 컨텍스트
            if (this.gridCtl) {
                let layout = this._extractGridLayout(this.gridCtl);
                if (layout) { formData.append("gridLayout", layout); }
            }

            // 사용자가 addParam 으로 설정한 커스텀 파라미터 반영
            // — 시스템 예약어는 addParam 에서 이미 차단, 기본 파라미터는 여기서 override 가능
            for (let key in this._extraParams) {
                if (this._extraParams.hasOwnProperty(key)) {
                    formData.set(key, this._extraParams[key]);
                }
            }

            let accumulated = "";
            let buffer = "";    // 청크 경계에서 잘린 미완성 줄 보관 — 다음 청크 앞에 이어붙인다

            fetch(servletUrl, {
                method: "POST",
                credentials: "include",
                body: formData,
                signal: signal
            }).then(function (response: any) {
                if (!response.ok) {
                    self.updateStreamingMessage(self._buildHttpErrorMessage(response.status));
                    self.finishStream();
                    self._abortCtl = null;
                    return;
                }
                let reader = response.body.getReader();
                let decoder = new TextDecoder();

                /** SSE 한 줄 처리. [DONE] 을 만나면 true 반환(스트림 종료 신호). */
                function handleLine(line: string): boolean {
                    if (line.indexOf("data: ") !== 0) return false;
                    let data = line.substring(6);
                    if (data.trim() === "[DONE]") return true;
                    data = data.replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\\\/g, "\\");
                    if (data.indexOf("{\"message\":") === 0 || data.indexOf("{\"code\":") === 0) {
                        try {
                            let errObj = JSON.parse(data);
                            accumulated += "\n\n**오류:** " + self._mapServerError(errObj);
                        } catch (e: any) { accumulated += data; }
                    } else {
                        accumulated += data;
                    }
                    self.updateStreamingMessage(accumulated);
                    return false;
                }

                function read(): void {
                    reader.read().then(function (result: any) {
                        if (result.done) {
                            // 잔여 멀티바이트 flush + 개행 없이 끝난 마지막 줄 처리
                            buffer += decoder.decode();
                            if (buffer.length > 0) { handleLine(buffer); buffer = ""; }
                            self.finishStream(); self._abortCtl = null; return;
                        }
                        // 이전 청크의 미완성 줄에 이어붙인 뒤 개행 단위로 분리.
                        //   read() 는 SSE 라인이 아니라 임의의 네트워크 패킷 단위로 끊기므로,
                        //   마지막 조각은 아직 완결되지 않았다고 보고 다음 청크까지 보류한다.
                        //   (보류하지 않으면 뒷조각이 "data: " 로 시작하지 않아 통째로 유실됨)
                        buffer += decoder.decode(result.value, { stream: true });
                        let lines: string[] = buffer.split("\n");
                        buffer = lines.pop() || "";
                        for (let i = 0; i < lines.length; i++) {
                            if (handleLine(lines[i])) { self.finishStream(); self._abortCtl = null; return; }
                        }
                        read();
                    })["catch"](function (err: any) {
                        if (err.name === 'AbortError') return; // 취소된 요청은 무시
                        self.updateStreamingMessage(accumulated + "\n\n**연결 오류:** " + err.message);
                        self.finishStream();
                        self._abortCtl = null;
                    });
                }
                read();
            })["catch"](function (err: any) {
                if (err.name === 'AbortError') return; // 취소된 요청은 무시
                self.updateStreamingMessage("**연결 실패:** " + err.message);
                self.finishStream();
                self._abortCtl = null;
            });
        }

        /** Phase 1 fallback — 그리드 미연결 시 원본 데이터 직접 전달 */
        private _doStreamRequestLegacy(userMessage: string, history: ChatMessage[]): void {
            let self = this;

            this._abortCtl = new AbortController();
            let signal = this._abortCtl.signal;

            let isFirstQuestion = (history.length === 0);
            if (isFirstQuestion && this.gridCtl) {
                this.dataContext = this._extractGridData(this.gridCtl);
            }
            let sendContext = isFirstQuestion ? this.dataContext : '';

            this.appendMessage("assistant", "");

            let servletUrl: string =  (AUD as any).GlobalConfig.MATRIX_DATASET_MAF;
            let formData = new FormData();
            formData.append("_WORK_TYPE_", "STREAM");
            formData.append("#CLASS_NAME#", "LLMChatStream");
            formData.append("llmName", this.config.LLMName || '');
            formData.append("userMessage", userMessage);
            formData.append("dataContext", sendContext);
            formData.append("chatHistory", JSON.stringify(history));

            let accumulated = "";
            let buffer = "";    // 청크 경계에서 잘린 미완성 줄 보관 — 다음 청크 앞에 이어붙인다

            fetch(servletUrl, {
                method: "POST", credentials: "include", body: formData, signal: signal
            }).then(function (response: any) {
                if (!response.ok) { self.updateStreamingMessage(self._buildHttpErrorMessage(response.status)); self.finishStream(); self._abortCtl = null; return; }
                let reader = response.body.getReader();
                let decoder = new TextDecoder();
                /** SSE 한 줄 처리. [DONE] 을 만나면 true 반환(스트림 종료 신호). */
                function handleLine(line: string): boolean {
                    if (line.indexOf("data: ") !== 0) return false;
                    let data = line.substring(6);
                    if (data.trim() === "[DONE]") return true;
                    data = data.replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\\\/g, "\\");
                    if (data.indexOf("{\"message\":") === 0 || data.indexOf("{\"code\":") === 0) {
                        try { accumulated += "\n\n**오류:** " + self._mapServerError(JSON.parse(data)); } catch (e: any) { accumulated += data; }
                    } else { accumulated += data; }
                    self.updateStreamingMessage(accumulated);
                    return false;
                }
                function read(): void {
                    reader.read().then(function (result: any) {
                        if (result.done) {
                            // 잔여 멀티바이트 flush + 개행 없이 끝난 마지막 줄 처리
                            buffer += decoder.decode();
                            if (buffer.length > 0) { handleLine(buffer); buffer = ""; }
                            self.finishStream(); self._abortCtl = null; return;
                        }
                        buffer += decoder.decode(result.value, { stream: true });
                        let lines: string[] = buffer.split("\n");
                        buffer = lines.pop() || "";   // 미완성 줄은 보류 → 다음 청크와 합쳐서 처리
                        for (let i = 0; i < lines.length; i++) {
                            if (handleLine(lines[i])) { self.finishStream(); self._abortCtl = null; return; }
                        }
                        read();
                    })["catch"](function (err: any) { if (err.name === 'AbortError') return; self.updateStreamingMessage(accumulated + "\n\n**연결 오류:** " + err.message); self.finishStream(); self._abortCtl = null; });
                }
                read();
            })["catch"](function (err: any) { if (err.name === 'AbortError') return; self.updateStreamingMessage("**연결 실패:** " + err.message); self.finishStream(); self._abortCtl = null; });
        }

        // ═══════════════════════════════════════
        //  드래그/리사이즈
        // ═══════════════════════════════════════

        private _startDrag(e: MouseEvent): void {
            if (!this.mPopUpElement) return;
            if ((e.target as HTMLElement).closest('.chat-popup-btn,.chat-popup-btn-clear,.chat-popup-btn-close,.chat-popup-btn-dock')) return;
            if (this._layout === 'docked') {
                // 도킹 중 헤더를 끌면 그 자리에서 떠 있는 창으로 바뀌어 계속 끌린다 — 디자이너 코파일럿의 toFloating 과 같은 규약.
                // 떠 있던 크기로 돌아가되 헤더가 커서 아래에 오도록 위치를 잡는다.
                let dRect = this.mPopUpElement.getBoundingClientRect();
                let fw = this._floatRect ? this._floatRect.width : 460;
                let fh = this._floatRect ? this._floatRect.height : 500;
                let offX = Math.max(40, Math.min(e.clientX - dRect.left, fw - 60));
                this._floatRect = { left: e.clientX - offX, top: Math.max(0, dRect.top), width: fw, height: fh };
                this._applyFloating();
            }
            this.isDragging = true;
            this._dragLastRightGap = -1;
            let rect = this.mPopUpElement.getBoundingClientRect();
            this.dragOffsetX = e.clientX - rect.left;
            this.dragOffsetY = e.clientY - rect.top;
            this._addGlobalListeners();
            e.preventDefault();
        }

        /** 도킹 상태의 왼쪽 가장자리 핸들 — 폭만 바꾼다 */
        private _startDockResize(e: MouseEvent): void {
            if (!this.mPopUpElement || this._layout !== 'docked') return;
            this._isDockResizing = true;
            this._dockResizeStartX = e.clientX;
            this._dockResizeStartW = this.mPopUpElement.offsetWidth;
            if (this._dockHandle) { this._dockHandle.classList.add('active'); }
            this._addGlobalListeners();
            e.preventDefault();
            e.stopPropagation();
        }

        private _startResize(e: MouseEvent, dir: 'se' | 'sw'): void {
            if (!this.mPopUpElement) return;
            this.isResizing = true;
            this.resizeDir = dir;
            this.resizeStartX = e.clientX;
            this.resizeStartY = e.clientY;
            this.resizeStartW = this.mPopUpElement.offsetWidth;
            this.resizeStartH = this.mPopUpElement.offsetHeight;
            this.resizeStartL = this.mPopUpElement.offsetLeft;
            this._addGlobalListeners();
            e.preventDefault();
            e.stopPropagation();
        }

        private _addGlobalListeners(): void {
            this._boundMouseMove = (e: MouseEvent) => { this._onMouseMove(e); };
            this._boundMouseUp = () => { this._onMouseUp(); };
            document.addEventListener('mousemove', this._boundMouseMove);
            document.addEventListener('mouseup', this._boundMouseUp);
        }

        private _removeGlobalListeners(): void {
            if (this._boundMouseMove) { document.removeEventListener('mousemove', this._boundMouseMove); }
            if (this._boundMouseUp) { document.removeEventListener('mouseup', this._boundMouseUp); }
            this._boundMouseMove = null; this._boundMouseUp = null;
        }

        private _onMouseMove(e: MouseEvent): void {
            if (!this.mPopUpElement) return;
            if (this.isDragging) {
                // fixed 좌표계 — viewport 기준, scroll 가산 불필요
                let popW = this.mPopUpElement.offsetWidth;
                let popH = this.mPopUpElement.offsetHeight;
                let vw = document.documentElement.clientWidth || window.innerWidth;
                let vh = document.documentElement.clientHeight || window.innerHeight;
                let x = e.clientX - this.dragOffsetX;
                let y = e.clientY - this.dragOffsetY;
                // 팝업이 viewport보다 크면 좌상단 고정
                let maxX = Math.max(0, vw - popW);
                let maxY = Math.max(0, vh - popH);
                x = Math.max(0, Math.min(maxX, x));
                y = Math.max(0, Math.min(maxY, y));
                this.mPopUpElement.style.left = x + 'px';
                this.mPopUpElement.style.top = y + 'px';
                this._dragLastRightGap = vw - (x + popW);   // 놓을 때 오른쪽 가장자리 스냅 판정용
            }
            if (this._isDockResizing) {
                let vwD = document.documentElement.clientWidth || window.innerWidth;
                let w = this._dockResizeStartW + (this._dockResizeStartX - e.clientX);   // 왼쪽으로 끌면 넓어진다
                w = Math.max(ChatComponent.DOCK_MIN_WIDTH, Math.min(this._maxDockWidth(vwD), Math.round(w)));
                this._dockWidth = w;
                this.mPopUpElement.style.width = w + 'px';
                this._detailPanel.place(false);
                if (this._chartRenderer) { this._chartRenderer.scheduleResize(); }
                this._notifyLayout('docked', false);   // 끄는 동안은 묶어서(보고서 재배치는 가벼운 일이 아니다)
                return;
            }
            if (this.isResizing) {
                let dx = e.clientX - this.resizeStartX;
                let h = Math.max(280, this.resizeStartH + (e.clientY - this.resizeStartY));
                if (this.resizeDir === 'sw') {
                    // 왼쪽으로 끌면 폭이 커지면서 left도 같이 이동 — 오른쪽 모서리는 고정
                    // Math.min으로 left가 0 미만이 되지 않도록 폭 상한 제한
                    let w = Math.max(320, Math.min(this.resizeStartL + this.resizeStartW, this.resizeStartW - dx));
                    this.mPopUpElement.style.left = (this.resizeStartL + this.resizeStartW - w) + 'px';
                    this.mPopUpElement.style.width = w + 'px';
                } else {
                    this.mPopUpElement.style.width = Math.max(320, this.resizeStartW + dx) + 'px';
                }
                this.mPopUpElement.style.height = h + 'px';
                if (this._chartRenderer) { this._chartRenderer.scheduleResize(); }
            }
        }

        private _onMouseUp(): void {
            let wasResizing: boolean = this.isResizing;
            let wasDragging: boolean = this.isDragging;
            let wasDockResizing: boolean = this._isDockResizing;
            this.isDragging = false; this.isResizing = false; this._isDockResizing = false;
            this._removeGlobalListeners();
            if (this._dockHandle) { this._dockHandle.classList.remove('active'); }
            // 리사이즈 종료 시 차트 방향(가로/세로) 재평가 — resize()만으로는 방향이 안 바뀐다
            if ((wasResizing || wasDockResizing) && this._chartRenderer) { this._chartRenderer.resize(true); }
            if (wasDockResizing) { this._saveLayoutPrefs(); this._notifyLayout('docked', true); }
            if (wasDragging) {
                // 오른쪽 가장자리에 바짝 붙여 놓으면 도킹 — 명시 경로는 헤더 버튼, 이건 끌어다 붙이는 손맛용
                let gap = this._dragLastRightGap; this._dragLastRightGap = -1;
                if (gap >= 0 && gap <= ChatComponent.DOCK_SNAP_PX) { this.dock(); }
                else { this._saveLayoutPrefs(); this._notifyLayout('floating', true); }
            }
        }

        // ═══════════════════════════════════════
        //  도킹 — 팝업 창을 오른쪽 가장자리에 붙이기/되돌리기 (2026-10-30)
        // ═══════════════════════════════════════

        /** 현재 레이아웃 (popup 모드에서만 의미) */
        getLayout(): 'floating' | 'docked' { return this._layout; }

        /** 레이아웃 변화를 받을 콜백 — 호스트 페이지(ai-assist 등)가 보고서 영역을 도크 폭만큼 밀 때 쓴다.
         *  컴포넌트는 자기 창만 움직이고 어느 요소를 밀지는 모른다(포털 메인 뷰어·새 창·대화상자 보고서가 모두 다르다).
         *  콜백이 없으면 도킹된 창이 오른쪽을 덮기만 한다. */
        setLayoutListener(fn: ((info: ChatLayoutInfo) => void) | null): void {
            this._layoutListener = fn;
            if (fn && this.isOpen && this._layout === 'docked') { this._notifyLayout('docked', true); }
        }

        toggleDock(): void {
            if (this._layout === 'docked') { this.undock(); } else { this.dock(); }
        }

        dock(): void {
            if (this.displayMode === 'inline' || !this.mPopUpElement) return;
            if (this._layout === 'docked') return;
            if (this.isOpen) { this._floatRect = this._currentRect(); }
            this._layout = 'docked';
            this._applyDockedStyle();
            this._bindWinResize();
            this._saveLayoutPrefs();
            if (this.isOpen) { this._notifyLayout('docked', true); }
            if (this._chartRenderer) { this._chartRenderer.resize(true); }
            this._scrollToBottom();
        }

        undock(): void {
            if (this.displayMode === 'inline' || !this.mPopUpElement) return;
            if (this._layout !== 'docked') return;
            this._applyFloating();
            this._saveLayoutPrefs();
            if (this.isOpen) { this._notifyLayout('floating', true); }
            if (this._chartRenderer) { this._chartRenderer.resize(true); }
        }

        /** 도킹 스타일 — right/top/bottom 고정, 폭은 _dockWidth. left/height 는 비워 둔다 */
        private _applyDockedStyle(): void {
            if (!this.mPopUpElement) return;
            let vw = document.documentElement.clientWidth || window.innerWidth;
            this._dockWidth = Math.max(ChatComponent.DOCK_MIN_WIDTH, Math.min(this._maxDockWidth(vw), this._dockWidth));
            let s = this.mPopUpElement.style;
            s.left = 'auto'; s.right = '0px'; s.top = '0px'; s.bottom = '0px';
            s.width = this._dockWidth + 'px'; s.height = 'auto';
            this.mPopUpElement.classList.add('chat-popup-docked');
            this._updateDockBtn();
        }

        /** 떠 있는 스타일로 복원 — _floatRect(없으면 오른쪽 위 기본 자리)를 뷰포트 안으로 클램프 */
        private _applyFloating(): void {
            if (!this.mPopUpElement) return;
            if (this._detailPanel.isOpen()) { this._detailAutoDocked = false; this._closeDetailPanel(); }   // 옆 패널은 고정된 창에만 붙는다
            this._layout = 'floating';
            this._unbindWinResize();
            let vw = document.documentElement.clientWidth || window.innerWidth;
            let vh = document.documentElement.clientHeight || window.innerHeight;
            let r = this._floatRect || { left: vw - 460 - 8, top: 8, width: 460, height: 500 };
            let w = Math.max(320, Math.min(vw - 8, r.width));
            let h = Math.max(280, Math.min(vh - 8, r.height));
            let left = Math.max(4, Math.min(vw - w - 4, r.left));
            let top = Math.max(4, Math.min(vh - h - 4, r.top));
            let s = this.mPopUpElement.style;
            s.right = 'auto'; s.bottom = 'auto';
            s.left = left + 'px'; s.top = top + 'px'; s.width = w + 'px'; s.height = h + 'px';
            this.mPopUpElement.classList.remove('chat-popup-docked');
            this._updateDockBtn();
        }

        private _updateDockBtn(): void {
            if (!this._dockBtn) return;
            let docked = this._layout === 'docked';
            this._dockBtn.innerHTML = docked ? ChatComponent.SVG_UNDOCK : ChatComponent.SVG_DOCK;
            this._dockBtn.title = docked ? this._t.undock : this._t.dock;
        }

        private _currentRect(): { left: number; top: number; width: number; height: number } {
            let r = this.mPopUpElement ? this.mPopUpElement.getBoundingClientRect() : { left: 0, top: 0, width: 460, height: 500 };
            return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
        }

        private _maxDockWidth(vw: number): number {
            return Math.max(ChatComponent.DOCK_MIN_WIDTH, Math.floor(vw * 0.6));
        }

        /** 옆 패널을 열기 전에 — 떠 있던 창은 오른쪽 고정으로 넘긴다. 이 고정은 배치 저장에 넣지 않고(_saveLayoutPrefs), 패널을 닫으면 되돌린다 */
        private _dockForDetailPanel(): void {
            if (this._detailPanel.isOpen() || this._layout === 'docked') return;
            let from: any = this.mPopUpElement ? this.mPopUpElement.getBoundingClientRect() : null;
            this._detailAutoDocked = true;
            this.dock();
            this._flipPopup(from);
        }

        /** 바스켓 요청(DetailBasketStream, 2026-11-20 데이터_코파일럿_바스켓_설계 §5) — op: count · list · save · delete · state.
         *  응답은 <!--BASKET:(JSON 을 base64 로 바꾼 글자)--> 마커 한 번이다. done(결과 | null, 오류 문구) */
        private _basketRequest(op: string, fields: any, done: (res: any, err: string) => void): void {
            let self = this;
            let failText: string = this._t.basketFailed || 'The basket request could not be completed.';
            let formData = new FormData();
            formData.append('_WORK_TYPE_', 'STREAM');
            formData.append('#CLASS_NAME#', 'DetailBasketStream');
            formData.append('op', op);
            for (let k in fields) { if (fields.hasOwnProperty(k)) { formData.append(k, String(fields[k])); } }
            // 담을 때 보고 있던 보고서 — 이름은 카드의 둘째 줄, 코드는 로그와 정보 파일에 남는다.
            // 이름은 보고서 스크립트 API(Matrix.GetReportInfo().NAME)로 읽는다 — 주입받은 Matrix 에 ReportInfo 속성은 없다(2026-11-20 화면에서 확인)
            let reportName: string = '';
            try { let ri: any = (this._matrix && typeof this._matrix.GetReportInfo === 'function') ? this._matrix.GetReportInfo() : null; reportName = ri ? String(ri.NAME || '') : ''; } catch (e: any) { reportName = ''; }
            formData.append('reportName', reportName);
            formData.append('reportCode', this._resolveReportCode() || '');
            // 챗의 LLM 프로필 — 담을 때 서버가 제목을 지으려고 그 표의 데이터 파일을 읽는데, 읽는 방식(내장 DuckDB / 엔진 창구)을 프로필이 정한다([상세 보기] 요청과 같은 두 칸)
            if (this.config.LLMConfigFile) { formData.append('llmConfigFile', this.config.LLMConfigFile); }
            formData.append('llmName', this.config.LLMName || '');
            fetch((AUD as any).GlobalConfig.MATRIX_DATASET_MAF, { method: 'POST', credentials: 'include', body: formData }).then(function (response: any) {
                if (!response.ok) { done(null, self._buildHttpErrorMessage(response.status)); return; }
                return response.text().then(function (text: string) {
                    let result: any = null, error: string = '';
                    let lines = text.split('\n');
                    for (let i = 0; i < lines.length; i++) {
                        if (lines[i].indexOf('data: ') !== 0) continue;
                        let data = lines[i].substring(6);
                        if (data.indexOf('{"message":') === 0 || data.indexOf('{"code":') === 0) {
                            try { let eo = JSON.parse(data.replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\\\/g, '\\')); error = eo && eo.message ? String(eo.message) : ''; } catch (e: any) { error = ''; }
                            continue;
                        }
                        let m = /<!--BASKET:([A-Za-z0-9+\/=]+)-->/.exec(data);
                        if (m) {
                            try {
                                let bin = atob(m[1]);
                                let bytes = new Uint8Array(bin.length);
                                for (let j = 0; j < bin.length; j++) { bytes[j] = bin.charCodeAt(j); }
                                result = JSON.parse(new TextDecoder().decode(bytes));
                            } catch (e: any) { try { console.warn('[chat] BASKET marker parse failed:', e); } catch (x: any) { } }
                        }
                    }
                    done(result, result ? '' : (error || failText));
                });
            }).catch(function (e: any) { done(null, failText); });
        }

        /** [상세 보기] 옆 패널 닫기 — 패널 때문에 고정했던 창은 떠 있던 자리로 되돌린다 */
        private _closeDetailPanel(): void {
            if (!this._detailPanel.isOpen()) return;
            this._detailPanel.close();
            if (this._detailAutoDocked) {
                this._detailAutoDocked = false;
                let from: any = (this.mPopUpElement && this.isOpen) ? this.mPopUpElement.getBoundingClientRect() : null;
                this.undock();
                this._flipPopup(from);
            }
        }

        /** 바스켓 화면 닫기 (2026-12-01 데이터_코파일럿_챗_바스켓_연결 §2-2) — 뷰어를 해제하면 바스켓 보고서의 OnDestroy 가 마지막 조작 저장 · 만들던 문서 그만두기 ·
         *  안쪽 상세 보기 해제를 한다. 바스켓 보고서의 닫기 요청(OnClose — `← 보고서 이름` · Esc)과 컴포넌트 해제(Dispose)가 부른다 */
        private _closeBasket(): void {
            let b = this._basket;
            if (!b) return;
            this._basket = null;
            window.removeEventListener('resize', b.onResize); document.removeEventListener('keydown', b.onEsc, true);
            try { let v: any = (AUD as any).GetViewer(ChatComponent.BASKET_VIEWER_ID); if (v) { (AUD as any).RemoveViewer(v); } }
            catch (e: any) { try { console.warn('[chat] basket viewer dispose failed:', e); } catch (x: any) { } }
            if (b.el.parentNode) { b.el.parentNode.removeChild(b.el); }
            try { if (b.prevActive) { (AUD as any).ActiveViewerId = b.prevActive; } } catch (e: any) { }
            if (this._popupHost) { this._popupHost.style.position = ''; this._popupHost.style.zIndex = ''; }   // 내려 뒀던 챗 창을 원래 층으로
        }

        /** 창이 from 자리에서 지금 자리로 미끄러지듯 넘어가게 한다 — 떠 있기 ↔ 고정을 [상세 보기] 가 바꿀 때만 쓴다 */
        private _flipPopup(from: any): void {
            if (!from || !from.width || !from.height || !this.mPopUpElement) return;
            let to = this.mPopUpElement.getBoundingClientRect();
            if (!to.width || !to.height) return;
            try {
                (this.mPopUpElement as any).animate([
                    { transformOrigin: '0 0', transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + (from.width / to.width) + ',' + (from.height / to.height) + ')' },
                    { transformOrigin: '0 0', transform: 'none' }], { duration: 220, easing: 'ease-out' });
            } catch (e: any) { }
        }

        /** 호스트 알림 — immediate 가 아니면 150ms 로 묶는다(도크 폭을 끄는 동안 보고서 재배치를 매 픽셀마다 하지 않게).
         *  콜백이 없으면 기본 동작으로 이 챗이 속한 뷰어의 루트 요소를 민다(_pushViewer) — 보고서에 직접 놓은 챗도 보고서를 덮지 않게 (2026-10-30 지적). */
        private _notifyLayout(mode: 'floating' | 'docked' | 'closed', immediate: boolean): void {
            let fire = () => {
                this._layoutNotifyTimer = null;
                let info: ChatLayoutInfo = { mode: mode, width: mode === 'docked' ? this._dockWidth : 0 };
                if (this._layoutListener) {
                    try { this._layoutListener(info); }
                    catch (e: any) { try { console.warn('[chat] layout listener failed:', e && e.message); } catch (x: any) { } }
                } else {
                    this._pushViewer(info);
                }
            };
            if (this._layoutNotifyTimer) { clearTimeout(this._layoutNotifyTimer); this._layoutNotifyTimer = null; }
            if (immediate) { fire(); } else { this._layoutNotifyTimer = setTimeout(fire, 150); }
        }

        /** 기본 밀기 — 뷰어 루트(viewer.Element: main.jsp 의 #AudViewer, 디자이너 미리보기의 #dvViewer)의 right 를 도크 폭으로 두고 ViewerSizeChanged().
         *  루트가 absolute/fixed 가 아니면 right 가 듣지 않으므로 건드리지 않는다(덮기만). DockPush=false 면 항상 덮기만. */
        private _pushViewer(info: ChatLayoutInfo): void {
            if (!this._dockPush) return;
            let viewer: any = null;
            try { viewer = this._resolveViewer(); } catch (e: any) { viewer = null; }
            let el: HTMLElement | null = viewer && viewer.Element ? viewer.Element : null;
            if (!el || !el.style) return;
            let pos = '';
            try { pos = window.getComputedStyle(el).position; } catch (e: any) { pos = ''; }
            if (pos !== 'absolute' && pos !== 'fixed') return;
            let w = info.mode === 'docked' ? Math.max(0, Math.round(info.width)) : 0;
            let cur = parseInt(el.style.right, 10) || 0;
            if (cur === w && el.style.width === 'auto') return;
            if (w > 0 && !this._pushedViewerEl) {
                // 처음 밀 때 원래 인라인 값을 기억해 두고, 되돌릴 때 그대로 복원한다 (main.jsp 는 width:100% 인라인)
                this._pushedViewerEl = el;
                this._pushedViewerStyle = { width: el.style.width, right: el.style.right };
            }
            if (w > 0) {
                el.style.width = 'auto';     // width:100% + right 는 넘친다 — left:0 + right:w 로 폭을 정한다
                el.style.right = w + 'px';
            } else if (this._pushedViewerEl === el && this._pushedViewerStyle) {
                el.style.width = this._pushedViewerStyle.width;
                el.style.right = this._pushedViewerStyle.right;
                this._pushedViewerEl = null; this._pushedViewerStyle = null;
            } else {
                el.style.width = 'auto';
                el.style.right = '0px';
            }
            if (this._pushResizeTimer) { clearTimeout(this._pushResizeTimer); }
            this._pushResizeTimer = setTimeout(() => {
                this._pushResizeTimer = null;
                try { if (viewer && typeof viewer.ViewerSizeChanged === 'function') { viewer.ViewerSizeChanged(); } }
                catch (e: any) { try { console.warn('[chat] ViewerSizeChanged failed:', e && e.message); } catch (x: any) { } }
            }, 120);
        }

        /** 도킹 시 보고서 영역을 밀지(true) 덮기만 할지(false). 옵션 DockPush 또는 런타임에 바꾼다 */
        setDockPush(push: boolean): void {
            this._dockPush = !!push;
            if (this.isOpen && this._layout === 'docked') { this._notifyLayout(push ? 'docked' : 'closed', true); }
        }

        /** 창 크기가 바뀌면 도크 폭 상한(뷰포트 60%)만 다시 맞춘다. 높이는 top/bottom 고정이라 따라간다 */
        private _bindWinResize(): void {
            if (this._boundWinResize) return;
            this._boundWinResize = () => {
                if (this._layout !== 'docked' || !this.mPopUpElement) return;
                let vw = document.documentElement.clientWidth || window.innerWidth;
                let w = Math.max(ChatComponent.DOCK_MIN_WIDTH, Math.min(this._maxDockWidth(vw), this._dockWidth));
                if (w !== this._dockWidth) {
                    this._dockWidth = w;
                    this.mPopUpElement.style.width = w + 'px';
                    if (this.isOpen) { this._notifyLayout('docked', false); }
                }
                this._detailPanel.place(true);
                if (this._chartRenderer) { this._chartRenderer.scheduleResize(); }
            };
            window.addEventListener('resize', this._boundWinResize);
        }

        private _unbindWinResize(): void {
            if (!this._boundWinResize) return;
            window.removeEventListener('resize', this._boundWinResize);
            this._boundWinResize = null;
        }

        /** 사용자별 레이아웃 기억 — 편의 기능이라 저장소가 막혀 있으면 조용히 건너뛴다 */
        private _layoutStorageKey(): string {
            let user = '';
            try { let u = this._matrix && this._matrix.GetUserInfo ? this._matrix.GetUserInfo() : null; user = u ? String(u.UserCode || u.UserId || u.Code || '') : ''; } catch (e: any) { }
            return ChatComponent.LAYOUT_STORAGE_PREFIX + user;
        }

        private _saveLayoutPrefs(): void {
            if (this._detailAutoDocked) return;   // [상세 보기] 때문에 잠깐 고정한 상태 — 사용자가 고른 배치가 아니다
            try {
                let rect = (this._layout === 'floating' && this.isOpen) ? this._currentRect() : this._floatRect;
                if (this._layout === 'floating' && this.isOpen) { this._floatRect = rect; }
                localStorage.setItem(this._layoutStorageKey(), JSON.stringify({ mode: this._layout, dockWidth: this._dockWidth, floatRect: rect }));
            } catch (e: any) { }
        }

        private _loadLayoutPrefs(): void {
            try {
                let raw = localStorage.getItem(this._layoutStorageKey());
                if (!raw) return;
                let p = JSON.parse(raw);
                if (p && typeof p.dockWidth === 'number' && p.dockWidth >= ChatComponent.DOCK_MIN_WIDTH) { this._dockWidth = Math.round(p.dockWidth); }
                if (p && p.floatRect && typeof p.floatRect.width === 'number') { this._floatRect = p.floatRect; }
                if (p && p.mode === 'docked') { this._layout = 'docked'; this._updateDockBtn(); }
            } catch (e: any) { }
        }

        // ═══════════════════════════════════════
        //  DOM helpers
        // ═══════════════════════════════════════

        /** 입력 textarea 를 한 줄(rows=1)로 시작하게 한다. 박스의 크기 범위는 CSS 가 정한다
         *  (.chat-bar-input / .chat-popup-input 의 min-height ≈ 전송 버튼보다 살짝 큰 32px, max-height = 5줄).
         *  그 사이에서 내용만큼 자라는 것은 CSS field-sizing:content 가 맡고, 이를 지원하지 않는 브라우저에서만
         *  input 이벤트로 높이를 맞춘다(_fitInput). inline 모드용 — bar 모드는 컨트롤 높이에 stretch 되므로 rows=1 만 두고,
         *  popup 모드는 고정 크기(기본 2줄)라 호출하지 않는다 */
        private _initAutoGrow(el: HTMLTextAreaElement): void {
            el.rows = 1;
            if (ChatComponent._supportsFieldSizing()) return;
            el.setAttribute('data-autogrow', '1');   // _fitInput 대상 표시 (bar 모드 입력창은 stretch 라 제외)
            el.addEventListener('input', () => { this._fitInput(el); });
        }

        private static _fieldSizingSupported: boolean | null = null;
        private static _supportsFieldSizing(): boolean {
            if (ChatComponent._fieldSizingSupported === null) {
                let ok = false;
                try { ok = !!(window.CSS && CSS.supports && CSS.supports('field-sizing', 'content')); } catch (e: any) { ok = false; }
                ChatComponent._fieldSizingSupported = ok;
            }
            return ChatComponent._fieldSizingSupported;
        }

        /** field-sizing 미지원 브라우저용: 높이를 내용(scrollHeight)에 맞춘다. 상·하한은 CSS min/max-height 가 잘라 준다.
         *  (지원 브라우저에서는 아무것도 하지 않아 CSS 가 그대로 크기를 결정한다) */
        private _fitInput(el: HTMLTextAreaElement | null): void {
            if (!el || !el.hasAttribute('data-autogrow')) return;
            el.style.height = 'auto';
            // scrollHeight 는 padding 까지만 포함하므로 box-sizing:border-box 높이에는 테두리를 더한다
            let border: number = el.offsetHeight - el.clientHeight;
            el.style.height = (el.scrollHeight + border) + 'px';
        }

        private _handleSend(): void {
            // 팝업 열려있으면 팝업 입력바, 아니면 컨테이너 입력바
            let activeInput = (this.isOpen && this._popupInputEl) ? this._popupInputEl : this.inputEl;
            if (!activeInput) return;
            let text: string = activeInput.value;
            if (!text.trim()) return;
            activeInput.value = '';
            this._fitInput(activeInput);
            this.sendMessage(text);
        }

        /** 스트리밍 중이면 중단, 아니면 전송. send 버튼 click 핸들러용. */
        private _handleSendOrStop(): void {
            if (this.isStreaming) { this.cancelStream(); return; }
            this._handleSend();
        }

        // ═══ 입력창(알약) · + 메뉴 · 색상 옵션 (2026-11-03 시안 02·09) ═══
        private static SVG_NEW = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>';
        private static SVG_DOCK = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M10 2.5v11"/></svg>';
        private static SVG_UNDOCK = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2" y="4.5" width="9" height="9" rx="1.5"/><path d="M6 2.5h7.5V10"/></svg>';
        private static SVG_CLOSE = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
        private static SVG_PLUS = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>';
        private static SVG_SEND = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5"/></svg>';
        private static SVG_CHAT = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M3 12.5V3.5a1 1 0 011-1h8a1 1 0 011 1v6a1 1 0 01-1 1H5.5z"/></svg>';
        private static SVG_REPORT = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M2.5 13V9M6.5 13V5M10.5 13V7M14.5 13V3"/></svg>';
        private static SVG_BASKET = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M2 6.5h12l-1.2 6.5H3.2L2 6.5zM5 6.5L7 2.5M11 6.5L9 2.5"/></svg>';
        private static SVG_EXPORT = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M3 13h10"/></svg>';

        /** 입력창 공통 빌더 — popup 패널 하단 · inline 하단 · 보고서 위 바(bar 는 팝업 토글 포함).
         *  .dc-barw > .dc-bar > [+ 메뉴][textarea.dc-tx 한 줄][(bar) 팝업 토글][전송/멈춤/준비 중]. 메뉴(.dc-menu)는 .dc-barw 에 띄운다. */
        private _buildDcBar(kind: 'popup' | 'inline' | 'bar', host?: HTMLElement): HTMLDivElement {
            let self = this;
            let wrap = document.createElement('div'); wrap.className = 'dc-barw';
            if (kind !== 'bar' && this.messagesEl) {
                // 긴 대화 스크롤 (2026-11-11 시안 03e) — 본문이 바닥에서 떨어지면 따라 내려가기를 멈추고 [맨 아래로] 를 띄운다
                let msgs = this.messagesEl;
                let jump = document.createElement('button') as HTMLButtonElement;
                jump.type = 'button'; jump.className = 'dc-jump'; jump.style.display = 'none';
                jump.title = this._t.jumpBottom || 'Jump to bottom'; jump.setAttribute('aria-label', jump.title);
                jump.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 3v10M3.5 8.5L8 13l4.5-4.5"></path></svg>';
                jump.addEventListener('click', function () { self._scrollToBottom(true); });
                msgs.addEventListener('scroll', function () {
                    // 바닥에서 떨어졌을 때: 본문 크기가 직전 기록 그대로면 사용자가 올린 것 → 고정 해제.
                    // 크기가 달라졌으면 레이아웃 변화(도킹·창 크기 조절·차트 렌더)로 밀려난 것 → 고정 중이었다면 다시 바닥으로.
                    let sig = msgs.scrollHeight + '/' + msgs.clientHeight;
                    if (msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 24) self._stick = true;
                    else if (sig === self._scrollSig) self._stick = false;
                    else if (self._stick) msgs.scrollTop = msgs.scrollHeight;
                    self._scrollSig = sig;
                    jump.style.display = self._stick ? 'none' : '';
                });
                wrap.appendChild(jump);
                this._jumpBtn = jump;
            }
            let bar = document.createElement('div'); bar.className = 'dc-bar';
            let plus = document.createElement('button') as HTMLButtonElement;
            plus.type = 'button'; plus.className = 'dc-rb dc-plus'; plus.title = this._t.menuMore || 'More';
            plus.setAttribute('aria-expanded', 'false');
            plus.innerHTML = ChatComponent.SVG_PLUS;
            plus.addEventListener('click', function (e: MouseEvent) { e.stopPropagation(); self._togglePlusMenu(wrap, plus); });
            bar.appendChild(plus); this._plusBtns.push(plus);
            let input = document.createElement('textarea');
            input.className = 'dc-tx'; input.rows = 1; input.wrap = 'off';
            input.placeholder = this.config.Placeholder || this._t.placeholder;
            input.addEventListener('keydown', function (e: KeyboardEvent) { if (e.key === 'Enter') { e.preventDefault(); self._handleSend(); } });   // 한 줄 입력 — Shift+Enter 줄바꿈 없음
            input.addEventListener('focus', function () { self._prefetchCsv(); });   // 질문 의도 → CSV 선행 내보내기 (포커스 모양은 CSS :focus-within)
            input.addEventListener('input', function () { self._updateSendBtnsUI(); });
            bar.appendChild(input);
            if (kind === 'bar') {
                this.toggleBtn = document.createElement('button') as HTMLButtonElement;
                this.toggleBtn.type = 'button';
                this.toggleBtn.className = 'dc-rb dc-tg';
                this.toggleBtn.innerHTML = ChatComponent.SVG_CHAT;
                this.toggleBtn.title = this._t.toggleOpen;
                this.toggleBtn.addEventListener('click', function () { self.toggle(); });
                bar.appendChild(this.toggleBtn);
            }
            let send = document.createElement('button') as HTMLButtonElement;
            send.type = 'button'; send.className = 'dc-rb dc-go dc-off'; send.innerHTML = ChatComponent.SVG_SEND; send.title = this._t.send;
            (send as any)._dcInput = input;
            send.addEventListener('click', function () { self._handleSendOrStop(); });
            bar.appendChild(send); this._sendBtns.push(send);
            wrap.appendChild(bar);
            if (kind === 'popup') this._popupInputEl = input; else this.inputEl = input;
            if (host) host.appendChild(wrap);
            return wrap;
        }

        /** EnableReport 옵션(기본 true) — + 메뉴의 「분석 보고서 만들기」 표시 여부 */
        private _isReportEnabled(): boolean {
            let v: any = this.config.EnableReport;
            return v === undefined || v === null || String(v) !== 'false';
        }

        /** + 메뉴 항목 — 현행 기능만: 분석 보고서(_handleReport) · 현재 데이터 내보내기(export 액션 직접 실행, 그리드의 Excel 내보내기 옵션이 켜져 있을 때) */
        private _plusItems(): { label: string; sub: string; svg: string; run: () => void; sep?: boolean }[] {
            let self = this;
            let items: { label: string; sub: string; svg: string; run: () => void; sep?: boolean }[] = [];
            if (this._isReportEnabled()) {
                items.push({ label: this._t.menuReport || 'Create analysis report', sub: this._t.menuReportSub || '', svg: ChatComponent.SVG_REPORT,
                    run: function () { self._handleReport(); } });
            }
            // 그리드의 Excel 내보내기 옵션(OlapGrid: EtcExportExcel, DataGrid: UseExcelExport)이 꺼져 있으면 넣지 않는다 —
            // OlapGrid.ExportExcel() 은 옵션이 꺼져 있으면 요청 없이 끝난다(메타 파일 보기의 OlapGrid 가 그렇다, 2026-11-11 재현)
            if (this.gridCtl && (this.gridCtl.Type === 'OlapGrid' ? this.gridCtl.EtcExportExcel : this.gridCtl.UseExcelExport)) {
                items.push({ label: this._t.menuExport || 'Export current data', sub: this._t.menuExportSub || '', svg: ChatComponent.SVG_EXPORT,
                    run: function () { self._executeAction({ type: 'export', params: { format: 'xlsx' } }); } });
            }
            // 바스켓 — 담아 둔 것이 있을 때만 낸다(0개면 항목 자체가 없다). 앞에 구분선(sep). 창을 띄우지 않는 배치(inline)에는 내지 않는다(1차 범위에서 뺐다, 2026-11-13)
            if (this._basketCount > 0 && this.displayMode !== 'inline') {
                items.push({ label: this._t.menuBasket || 'Basket', sub: this._t.menuBasketSub || '', svg: ChatComponent.SVG_BASKET, sep: true,
                    run: function () {
                        // 바스켓 화면을 연다 (2026-12-01 데이터_코파일럿_챗_바스켓_연결 §2-2) — 옆 패널이 아니라 보고서와 대화창을 덮는 화면 전체에.
                        // 챗은 자리를 만들어 바스켓 보고서(aud7.chatBasket)를 열고 닫기만 한다. 제목 줄을 포함해 그 안은 전부 보고서가 그린다
                        if (self._basket) return;
                        self._closeDetailPanel();   // 옆 패널(상세 보기)이 열려 있으면 닫는다 — 바스켓을 닫아도 다시 열지 않는다. 떠 있던 창을 고정으로 넘기지도 않는다
                        if (self._popupInputEl) { self._popupInputEl.blur(); }   // 가려진 입력칸에 글자가 들어가지 않게
                        // 자리 — document.body 아래, 화면 네 변에 붙는다. 층은 옆 패널과 같은 4990: 대화상자(5000~)와 컨텍스트 메뉴(10000)보다 아래라야
                        // 바스켓 안의 보고서가 띄우는 창 · 메뉴가 가려지지 않는다. 바탕은 바스켓 화면의 바탕(시안 06 의 보드 색)과 같다 — 보고서가 뜨기 전에 다른 색이 비치지 않게
                        let el = document.createElement('div');
                        el.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:4990;background:#E8E9EB;overflow:hidden';
                        let viewerEl = document.createElement('div');
                        viewerEl.id = ChatComponent.BASKET_VIEWER_ID;
                        viewerEl.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;opacity:0';   // 내용은 준비될 때까지 감춰 둔다(아래 reveal)
                        el.appendChild(viewerEl);
                        document.body.appendChild(el);
                        // 챗 창(층 10000)이 바스켓 위에 뜨지 않게, 창을 담은 호스트에 그 아래 층을 줘서 가둔다. 닫을 때 되돌린다(_closeBasket)
                        if (self._popupHost) { self._popupHost.style.position = 'relative'; self._popupHost.style.zIndex = '4980'; }
                        // 창 크기가 바뀌면 뷰어에 알린다 — 자리는 화면을 따라 커지고 줄지만 뷰어는 알려 줘야 안을 다시 맞춘다(플랫폼의 창 크기 처리 AUD.Resize 는 시스템 보고서 뷰어를 건너뛴다)
                        let onResize = function () {
                            try { let v: any = (AUD as any).GetViewer(ChatComponent.BASKET_VIEWER_ID); if (v && typeof v.ViewerSizeChanged === 'function') { v.ViewerSizeChanged(); } } catch (e: any) { }
                        };
                        window.addEventListener('resize', onResize);
                        // 움직임 (시안 06 의 규격) — 열기: 바탕(자리)이 먼저 깔리고, 내용은 준비된 순간 20px 올라오며 나타난다 240ms 감속(2026-12-01 사용자 결정 —
                        // 누르자마자 자리 전체를 올리면 아직 빈 판이 움직여 보이지 않는다) · 닫기: 12px 내려가며 사라짐 170ms 가속 · 움직임 줄이기 설정이면 움직임 없이 바로
                        let still = false;
                        try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e: any) { }
                        if (!still) { try { (el as any).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); } catch (e: any) { } }
                        // 내용이 준비된 때 = 바스켓 보고서가 목록을 읽어 OnCountChanged 를 처음 부른 때(보고서는 그 호출에 이어 화면을 그린다). 목록을 읽지 못해 그 알림이 오지 않아도 2초 뒤에는 보이게 한다
                        let revealed = false;
                        let reveal = function () {
                            if (revealed) return;
                            revealed = true; viewerEl.style.opacity = '';
                            if (!still) { try { (viewerEl as any).animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); } catch (e: any) { } }
                        };
                        setTimeout(reveal, 2000);
                        // 닫기 — 닫는 움직임(있으면)이 끝난 뒤에 자리를 치운다. 부르는 곳은 둘: 바스켓 보고서의 닫기 요청(OnClose — `← 보고서 이름` · Esc)과 아래의 챗 Esc.
                        // 보고서가 부른 그 호출 안에서 바로 치우지 않는 것은, 보고서의 스크립트가 도는 도중에 자기 뷰어가 없어지지 않게 하기 위해서다
                        let closing = false;
                        let close = function () {
                            if (closing) return;
                            closing = true;
                            if (!still) { try { (el as any).animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px)' }], { duration: 170, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }); } catch (e: any) { } }
                            setTimeout(function () { if (self._basket === basket) { self._closeBasket(); } }, still ? 0 : 170);
                        };
                        // 바스켓 보고서를 불러오지 못하면(세션 만료 · 서버 오류) 닫는 길이 없다 — `← 보고서 이름` 과 Esc 듣기가 전부 그 보고서 안에 있다.
                        // 그래서 보고서가 살아 있다고 알리기(OnCountChanged) 전까지는 챗이 Esc 를 듣고 닫는다. 알린 뒤에는 보고서의 Esc 규칙(선택 풀기 · 요청 중 · 떠 있는 창)에 맡긴다
                        let alive = false;
                        let onEsc = function (e: KeyboardEvent) { if (e.key === 'Escape' && !alive) { close(); } };
                        document.addEventListener('keydown', onEsc, true);
                        let basket = { el: el, prevActive: String((AUD as any).ActiveViewerId || ''), onResize: onResize, onEsc: onEsc };   // 활성 뷰어는 새 뷰어가 가져가므로 닫을 때 되돌린다
                        self._basket = basket;
                        let params: any = {
                            ReportCode: self._resolveReportCode() || '', ReportName: self._resolveReportName(), CopilotTitle: self._t.title || '',
                            LlmName: self.config.LLMName || '', LlmConfigFile: self.config.LLMConfigFile || '', ReportTemplate: self.config.ReportTemplate || 'executive',
                            // 개수가 바뀌었다(목록을 읽었을 때 · 지웠을 때) — [+] 메뉴가 「바스켓」 항목을 낼지 정하는 값만 고친다. 제목 줄의 n / 10 은 보고서가 그린다.
                            // 처음 불린 때가 내용이 준비된 때다 — 보고서가 화면을 그린 뒤(이 호출이 끝난 뒤)에 내용을 올린다. 보고서가 살아 있다는 표시이기도 하다(위의 챗 Esc 를 끈다)
                            OnCountChanged: function (response: any) { alive = true; self._basketCount = Number(response && response.Count) || 0; setTimeout(reveal, 0); },
                            // 닫아 달라는 요청(`← 보고서 이름` · Esc)
                            OnClose: close
                        };
                        // 2 = enViewerMode.View, 5 = enDocumentMode.System. 마지막 인자는 보고서가 Matrix.getViewerParams() 로 받는다
                        // (인터페이스: aud_mcp_service/_AI_coding_guidelines/데이터_코파일럿_바스켓_인터페이스_2026-11-24.ts 묶음 1)
                        (AUD as any).LoadDocument(ChatComponent.BASKET_VIEWER_ID, 'aud7.chatBasket', 2, false, null, 5, params);
                    } });
            }
            return items;
        }

        private _togglePlusMenu(wrap: HTMLElement, plus: HTMLButtonElement): void {
            if (this._menuEl) { this._closePlusMenu(); return; }
            if (this.isStreaming) return;
            let items = this._plusItems();
            if (items.length === 0) return;
            let self = this;
            let menu = document.createElement('div'); menu.className = 'dc-menu'; menu.setAttribute('role', 'menu');
            for (let i = 0; i < items.length; i++) {
                (function (it: { label: string; sub: string; svg: string; run: () => void; sep?: boolean }) {
                    if (it.sep && menu.childNodes.length > 0) {   // 앞에 구분선 — 메뉴의 첫 항목이면 넣지 않는다
                        let hr = document.createElement('div');
                        hr.style.cssText = 'height:1px;margin:4px 6px;background:var(--dc-line)';
                        menu.appendChild(hr);
                    }
                    let b = document.createElement('button') as HTMLButtonElement;
                    b.type = 'button'; b.className = 'dc-mi'; b.setAttribute('role', 'menuitem');
                    let ic = document.createElement('span'); ic.className = 'dc-ic'; ic.innerHTML = it.svg;
                    let tx = document.createElement('span'); tx.textContent = it.label;
                    if (it.sub) { let sm = document.createElement('small'); sm.textContent = it.sub; tx.appendChild(sm); }
                    b.appendChild(ic); b.appendChild(tx);
                    b.addEventListener('click', function (e: MouseEvent) { e.stopPropagation(); self._closePlusMenu(); it.run(); });
                    menu.appendChild(b);
                })(items[i]);
            }
            wrap.appendChild(menu);
            this._menuEl = menu;
            plus.classList.add('dc-on'); plus.setAttribute('aria-expanded', 'true');
            // 바깥 클릭·Esc 로 닫기 — Shadow DOM 안(inline)에서는 document 의 target 이 호스트로 재지정되므로 composedPath 로 판정
            this._menuCloser = function (e: Event) {
                if (!self._menuEl) return;
                let path: any[] = (e as any).composedPath ? (e as any).composedPath() : [];
                if (path.indexOf(self._menuEl) >= 0 || path.indexOf(plus) >= 0) return;
                if ((e as KeyboardEvent).type === 'keydown' && (e as KeyboardEvent).key !== 'Escape') return;
                self._closePlusMenu();
            };
            setTimeout(function () {
                if (self._menuCloser) { document.addEventListener('mousedown', self._menuCloser, true); document.addEventListener('keydown', self._menuCloser, true); }
            }, 0);
        }

        private _closePlusMenu(): void {
            if (this._menuEl && this._menuEl.parentNode) this._menuEl.parentNode.removeChild(this._menuEl);
            this._menuEl = null;
            for (let i = 0; i < this._plusBtns.length; i++) { this._plusBtns[i].classList.remove('dc-on'); this._plusBtns[i].setAttribute('aria-expanded', 'false'); }
            if (this._menuCloser) {
                document.removeEventListener('mousedown', this._menuCloser, true); document.removeEventListener('keydown', this._menuCloser, true);
                this._menuCloser = null;
            }
        }

        private static SVG_GRID = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 7h12M6 3v10"/></svg>';
        private static SVG_OLAP = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M2 6.5h12M6 2.5v11M2 10h12"/></svg>';
        private static SVG_BARS = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M2.5 13V9M6.5 13V5M10.5 13V7M14.5 13V3"/></svg>';
        private static SVG_CHEV = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>';

        // ═══ 초기 화면 (2026-11-03 시안 01) — 제목 · 추천 질문 · 연결된 컨트롤 ═══

        /** 대화가 비어 있을 때 messagesEl 맨 위에 초기 화면을 그린다(이미 있으면 다시 그림). 대화가 시작되면 지운다. */
        private _renderWelcome(): void {
            if (!this.messagesEl) return;
            if (this.messages.length > 0) { this._removeWelcome(); return; }
            let self = this;
            let el = this._welcomeEl;
            if (!el || el.parentNode !== this.messagesEl) {
                el = document.createElement('div'); el.className = 'dc-welcome';
                this._welcomeEl = el;
                this.messagesEl.insertBefore(el, this.messagesEl.firstChild);
            }
            this._clearElement(el);
            let h = document.createElement('h2'); h.textContent = this._t.welcomeTitle || 'Ask about the data you are viewing'; el.appendChild(h);

            // 추천 질문 — 질문만 목록으로, 누르면 입력창에 담긴다
            if (this._isSuggestionsEnabled() && (this._welcomeSug.loading || this._welcomeSug.lines.length > 0)) {
                let g = document.createElement('div'); g.className = 'dc-grp';
                let sec = document.createElement('div'); sec.className = 'dc-sec'; sec.textContent = this._t.secSuggest || 'Suggested questions'; g.appendChild(sec);
                let box = document.createElement('div'); box.className = 'dc-sugs';
                if (this._welcomeSug.loading) {
                    let ld = document.createElement('div'); ld.className = 'dc-si dc-fade'; ld.textContent = this._t.preparing || ''; box.appendChild(ld);
                } else {
                    for (let i = 0; i < this._welcomeSug.lines.length; i++) {
                        (function (q: string) {
                            let b = document.createElement('button') as HTMLButtonElement; b.type = 'button'; b.className = 'dc-si';
                            b.innerHTML = ChatComponent.SVG_CHEV; let sp = document.createElement('span'); sp.textContent = q; b.appendChild(sp);
                            b.title = q;
                            b.addEventListener('click', function () { self.fillInput(q); });
                            box.appendChild(b);
                        })(this._welcomeSug.lines[i]);
                    }
                }
                g.appendChild(box); el.appendChild(g);
            }

            // 연결된 컨트롤 — 아이콘만, 분석 대상은 파란 채움. 한 줄 고정(8개 + N)
            let ctls: any[] = [];
            for (let i = 0; i < this._grids.length; i++) { let c = this._resolveCtl(this._grids[i]); if (c && ctls.indexOf(c) < 0) ctls.push(c); }
            if (this.gridCtl && ctls.indexOf(this.gridCtl) < 0) ctls.unshift(this.gridCtl);
            if (this.chartCtl && ctls.indexOf(this.chartCtl) < 0) ctls.push(this.chartCtl);
            if (ctls.length > 0) {
                // 분석 대상이 맨 앞
                if (this.gridCtl && ctls.indexOf(this.gridCtl) > 0) { ctls.splice(ctls.indexOf(this.gridCtl), 1); ctls.unshift(this.gridCtl); }
                let g = document.createElement('div'); g.className = 'dc-grp';
                let sec = document.createElement('div'); sec.className = 'dc-sec'; sec.textContent = this._t.secControls || 'Connected controls'; g.appendChild(sec);
                let row = document.createElement('div'); row.className = 'dc-ctls';
                let MAX = 8, hidden: string[] = [];
                for (let i = 0; i < ctls.length; i++) {
                    let c = ctls[i]; let type = String(c.Type || ''); let name = String(c.Description || c.Name || '');
                    let isChart = c === this.chartCtl && !(type === 'OlapGrid' || /Grid$/.test(type));
                    let label = name + (type ? ' · ' + type : '') + (c === this.gridCtl ? ' · ' + (this._t.ctlActive || 'Analysis target') : '');
                    if (i >= MAX) { hidden.push(label); continue; }
                    let s = document.createElement('span'); s.className = 'dc-ci' + (c === this.gridCtl ? ' dc-on' : ''); s.title = label;
                    s.innerHTML = isChart ? ChatComponent.SVG_BARS : (type === 'OlapGrid' ? ChatComponent.SVG_OLAP : ChatComponent.SVG_GRID);
                    row.appendChild(s);
                }
                if (hidden.length > 0) { let m = document.createElement('span'); m.className = 'dc-more-chip'; m.textContent = '+' + hidden.length; m.title = hidden.join('\n'); row.appendChild(m); }
                g.appendChild(row); el.appendChild(g);
            }
        }

        private _removeWelcome(): void {
            if (this._welcomeEl && this._welcomeEl.parentNode) this._welcomeEl.parentNode.removeChild(this._welcomeEl);
            this._welcomeEl = null;
        }

        /** 등록 항목이 이름 문자열이면 Matrix 객체로 */
        private _resolveCtl(g: any): any {
            if (!g) return null;
            if (typeof g === 'string') { try { return this._matrix && typeof this._matrix.getObject === 'function' ? this._matrix.getObject(g) : null; } catch (e: any) { return null; } }
            return g;
        }

        /** 추천 질문 준비 시작 — 초기 화면이 있으면 그 안의 자리표시, 없으면(대화 중) 종전 system 메시지 */
        private _welcomeSuggestLoading(): void {
            this._welcomeSug = { loading: true, lines: [] };
            if (this._welcomeEl && this.messages.length === 0) { this._renderWelcome(); return; }
            this.appendMessage("system", this._t.preparing);
        }

        /** 추천 질문 도착 — 초기 화면이 있으면 목록 버튼, 없으면 종전처럼 system 텍스트. 빈 결과면 자리표시만 지운다 */
        private _welcomeSetSuggestions(lines: string[]): void {
            this._welcomeSug = { loading: false, lines: lines.slice(0) };
            if (this._welcomeEl && this.messages.length === 0) { this._renderWelcome(); return; }
            if (lines.length > 0) this.appendMessage("system", this._t.suggestions + lines.join('\n'));
            else this._removePreparingMessage();
        }

        /** 서버 추천 텍스트(• / - / 1. 접두 한 줄 한 질문) → 질문 배열, 최대 6개 */
        private _parseSuggestions(text: string): string[] {
            let out: string[] = [];
            let lines = String(text || '').split('\n');
            for (let i = 0; i < lines.length; i++) {
                let q = lines[i].replace(/^\s*(?:[\u2022\-\*\u00b7\u30fb>]+|\d+[.)])\s*/, '').trim();
                if (!q || out.indexOf(q) >= 0) continue;
                out.push(q);
                if (out.length >= 6) break;
            }
            return out;
        }

        // ═══ 카드 공통 (2026-11-03 시안 05~08) — .dc-card / .dc-row / .dc-ic / .dc-bd ═══

        /** 16-viewBox 선 아이콘. 액션 type 24종(시안 05e) + 카드 공통(data·report·grid·folder·fn·download·check·warn·info) */
        private static DC_ICONS: { [name: string]: string } = {
            filter: '<path d="M2 3h12L9.5 9v4l-3 1V9z"/>',
            clearFilter: '<path d="M2 3h12L9.5 9v4l-3 1V9z"/><path d="M11 11l3 3M14 11l-3 3"/>',
            topFilter: '<path d="M2 3h12L9.5 9v4l-3 1V9z"/><path d="M12.5 2v4M10.5 4l2-2 2 2"/>',
            preFilter: '<path d="M2 3h12L9.5 9v4l-3 1V9z"/><path d="M11 12.5h4M11 14.5h4"/>',
            sort: '<path d="M4 3v10M4 13l-2.5-2.5M4 13l2.5-2.5M9 4h5M9 8h4M9 12h3"/>',
            export: '<path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 13h11"/>',
            refresh: '<path d="M13 8a5 5 0 11-1.5-3.5M13 2.5V5h-2.5"/>',
            metaSetting: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 7h12M6 7v6"/><path d="M9.5 10h2"/>',
            toggleColumn: '<path d="M2 8s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z"/><circle cx="8" cy="8" r="1.8"/>',
            setColumnFormat: '<path d="M3 11.5V4.5M3 11.5h3M6 4.5h7M6 8h7M6 11.5h7"/><text x="2" y="14" font-size="6" fill="currentColor" stroke="none">#</text>',
            addCalculatedField: '<path d="M12 3H4l4 5-4 5h8"/>',
            updateFormula: '<path d="M11 3H5l3 5-3 5h6"/><path d="M12.5 3.5l1 1-2.5 2.5-1.5.5.5-1.5z"/>',
            setVariation: '<path d="M3 13L13 3M5 3.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM11 9.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/>',
            pivotField: '<path d="M2 8h12M5 5L2 8l3 3M11 5l3 3-3 3"/>',
            addCustomDimension: '<rect x="2" y="3" width="8" height="10" rx="1.5"/><path d="M2 7h8M12 5v4M10 7h4"/>',
            removeCustomDimension: '<rect x="2" y="3" width="8" height="10" rx="1.5"/><path d="M2 7h8M10 7h4"/>',
            clearCustomDimensions: '<rect x="2" y="3" width="8" height="10" rx="1.5"/><path d="M2 7h8M11 5l3 3M14 5l-3 3"/>',
            addDimensionGroup: '<rect x="2" y="2.5" width="5" height="4" rx="1"/><rect x="2" y="9.5" width="5" height="4" rx="1"/><path d="M7 4.5h3v7H7M10 8h4"/>',
            removeDimensionGroup: '<rect x="2" y="2.5" width="5" height="4" rx="1"/><rect x="2" y="9.5" width="5" height="4" rx="1"/><path d="M7 4.5h3v7H7M11 8h3"/>',
            clearDimensionGroups: '<rect x="2" y="2.5" width="5" height="4" rx="1"/><rect x="2" y="9.5" width="5" height="4" rx="1"/><path d="M7 4.5h3v7H7M11 6.5l3 3M14 6.5l-3 3"/>',
            setTotalsVisibility: '<path d="M12 3H4l4 5-4 5h8"/>',
            setFieldSubTotal: '<path d="M10 3H4l3 5-3 5h6"/><path d="M12 9.5v4M10.5 11h3"/>',
            setTotalsLocation: '<path d="M10 3H4l3 5-3 5h6"/><path d="M13 5v6M11.5 9.5L13 11l1.5-1.5"/>',
            writeBackByRule: '<path d="M3 12.5l1-3.5L11.5 1.5l2.5 2.5L6.5 11.5z"/>',
            changeChartType: '<path d="M2.5 13V8M6.5 13V4M10.5 13V9"/><path d="M13 3l1.5 1.5L13 6M14.5 4.5h-3"/>',
            data: '<ellipse cx="8" cy="4" rx="5" ry="2"/><path d="M3 4v8c0 1.1 2.2 2 5 2s5-.9 5-2V4"/>',
            report: '<path d="M3 12.5V3.5a1 1 0 011-1h8a1 1 0 011 1v6a1 1 0 01-1 1H5.5z"/>',
            grid: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 7h12M6 3v10"/>',
            folder: '<path d="M1.5 4.5a1 1 0 011-1H6l1.5 1.5h6a1 1 0 011 1v6.5a1 1 0 01-1 1h-11a1 1 0 01-1-1z"/>',
            fn: '<path d="M6 4L2.5 8 6 12M10 4l3.5 4-3.5 4"/>',
            download: '<path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 13h11"/>',
            check: '<path d="M3 8.5l3 3 7-7"/>',
            warn: '<path d="M8 4.5v4M8 11h.01"/><circle cx="8" cy="8" r="6"/>',
            info: '<circle cx="8" cy="8" r="6"/><path d="M8 7.5V11M8 5h.01"/>',
            err: '<circle cx="8" cy="8" r="6"/><path d="M8 5v3.5M8 11h.01"/>'
        };

        /** 24px 네모 안 13px 선 아이콘(.dc-ic). 모르는 이름은 빈 네모 */
        private _dcIcon(name: string, extraCls?: string): HTMLSpanElement {
            let s = document.createElement('span');
            s.className = 'dc-ic' + (extraCls ? ' ' + extraCls : '');
            s.setAttribute('aria-hidden', 'true');
            s.innerHTML = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (ChatComponent.DC_ICONS[name] || '') + '</svg>';
            return s;
        }

        /** 띠 아이콘(오류·안내) — 14px */
        private static dcBandSvg(name: string): string {
            return '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">' + (ChatComponent.DC_ICONS[name] || '') + '</svg>';
        }

        /** 흰 카드 + 머리글 띠(제목 · 보조 글 · 배지) */
        private _dcCard(title: string, sub?: string): { card: HTMLDivElement; head: HTMLDivElement; sub: HTMLSpanElement } {
            let card = document.createElement('div'); card.className = 'dc-card';
            let head = document.createElement('div'); head.className = 'dc-card-h';
            head.appendChild(document.createTextNode(title));
            let subEl = document.createElement('span'); subEl.className = 'dc-sub'; subEl.textContent = sub || '';
            if (!sub) subEl.style.display = 'none';
            head.appendChild(subEl);
            card.appendChild(head);
            return { card: card, head: head, sub: subEl };
        }

        /** 머리글 배지(.dc-bd) 설정 — 있으면 교체 */
        private _dcBadge(head: HTMLElement, text: string, cls: string): void {
            let old = head.querySelector('.dc-bd'); if (old && old.parentNode) old.parentNode.removeChild(old);
            let b = document.createElement('span'); b.className = 'dc-bd' + (cls ? ' ' + cls : ''); b.textContent = text; head.appendChild(b);
        }

        /** 카드 행 — [아이콘 24][제목/부제 .dc-d][우측 .dc-a] */
        private _dcRow(icon: string, iconCls: string, title: Node | string, small?: string): { row: HTMLDivElement; d: HTMLSpanElement; a: HTMLSpanElement; b: HTMLElement; small: HTMLElement | null } {
            let row = document.createElement('div'); row.className = 'dc-row';
            row.appendChild(this._dcIcon(icon, iconCls));
            let d = document.createElement('span'); d.className = 'dc-d';
            let b = document.createElement('b');
            if (typeof title === 'string') b.textContent = title; else b.appendChild(title);
            d.appendChild(b);
            let sm: HTMLElement | null = null;
            if (small) { sm = document.createElement('small'); sm.textContent = small; d.appendChild(sm); }
            row.appendChild(d);
            let a = document.createElement('span'); a.className = 'dc-a'; row.appendChild(a);
            return { row: row, d: d, a: a, b: b, small: sm };
        }

        /** "폴더 › 보고서 › 데이터" — 구분자는 옅게(em) */
        private _dcPath(folder: any, report: any, data: any): DocumentFragment {
            let f = document.createDocumentFragment();
            let parts: string[] = [];
            if (folder) parts.push(String(folder));
            if (report) parts.push(String(report));
            if (data) parts.push(String(data));
            for (let i = 0; i < parts.length; i++) {
                if (i > 0) { let em = document.createElement('em'); em.textContent = ' › '; f.appendChild(em); }
                f.appendChild(document.createTextNode(parts[i]));
            }
            return f;
        }

        /** 라벨/값 2열(.dc-kv) 한 줄 추가 */
        private _dcKv(kv: HTMLElement, label: string, value: string | Node): void {
            let l = document.createElement('span'); l.textContent = label; kv.appendChild(l);
            let v = document.createElement('span'); if (typeof value === 'string') v.textContent = value; else v.appendChild(value); kv.appendChild(v);
        }

        /** .dc-btn 버튼 */
        private _dcBtn(label: string, cls?: string, iconName?: string): HTMLButtonElement {
            let b = document.createElement('button') as HTMLButtonElement; b.type = 'button';
            b.className = 'dc-btn' + (cls ? ' ' + cls : '');
            if (iconName) b.innerHTML = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ChatComponent.DC_ICONS[iconName] || '') + '</svg>';
            let sp = document.createElement('span'); sp.textContent = label; b.appendChild(sp);
            return b;
        }

        /** 상태 글(.dc-st) — ok 면 초록 점 */
        private _dcStatus(text: string, ok: boolean): HTMLSpanElement {
            let s = document.createElement('span'); s.className = 'dc-st' + (ok ? ' dc-ok' : '');
            if (ok) s.appendChild(document.createElement('i'));
            s.appendChild(document.createTextNode(text));
            return s;
        }

        /** 액션 실행 결과 system 문구가 오류인가 — 현행 문구(필드 없음·OlapGrid 전용·필요합니다·지원하지 않음…)를 글자로 가른다 (i18n 키가 없는 리터럴이 많다) */
        private _isActionErrorText(text: string): boolean {
            let s = String(text || '');
            if (!s) return false;
            let t = this._t;
            let keys = ['actionFieldNotFound', 'actionMeasureFilterLimit', 'actionFilterOpUnknown', 'actionFilterOpUnsupported', 'actionCustomDimOlapOnly', 'actionDimGroupOlapOnly', 'writeBackOlapOnly', 'writeBackDisabled', 'writeBackBusy', 'writeBackFailed', 'writeBackPreviewFailed'];
            for (let i = 0; i < keys.length; i++) { let v = t[keys[i]]; if (v && s.indexOf(String(v).replace(/[:：]\s*$/, '')) >= 0) return true; }
            return /찾을 수 없|필요합니다|지원하지|전용|지정되지 않|유효한 .* 아닙|생성할 수 없|일치하지 않|이미 정렬|오류|실패|error|Error|not found|required|only|unsupported|not supported|failed|エラー|失敗/.test(s);
        }

        /** system 안내가 오류인가(빨강 띠) — 서버/함수/열기 오류 문구 */
        private _isErrorText(text: string): boolean {
            return /오류|실패|Error|error|failed|HTTP \d|エラー|失敗/.test(String(text || ''));
        }

        /** 액션 type → 아이콘 이름 (DC_ICONS 에 없는 type 은 빈 네모) */
        private _actionIconName(type: string): string {
            return ChatComponent.DC_ICONS[type] ? type : '';
        }

        /** 색 옵션 4개(#RRGGBB) → 루트 요소의 --dc-* 토큰 (2026-11-04 규칙).
         *  기본 색의 원천은 chatComponent-theme.css(4색). 보고서 저장값이 내장 기본값(DC_BUILTIN)과 같으면 "안 바꾼 것"으로 보고 테마 css 값을
         *  쓰고, 다르면 보고서 값이 이긴다. 최종 색이 내장 기본값이면 아무것도 넣지 않아(손으로 맞춘 파생 토큰 유지), 다르면 그 색에서 파생값을
         *  만들어 inline 변수로 덮는다. 테마 css 가 아직 안 왔으면 도착 뒤 한 번 더 돈다.
         *  라이트 전용 — Theme=dark 는 고정 팔레트. 헤더·버블 글자색은 배경 명도(0.5)로 네이비/흰색 자동. */
        private _applyThemeTokens(roots: (HTMLElement | null)[]): void {
            if (this.theme === 'dark') return;
            let c: any = this.config;
            let self = this;
            if (dcThemeCss === null) { dcThemeWaiters.push(function () { self._applyThemeTokens(roots); }); loadDcTheme(); }
            let probe: HTMLElement | null = null;
            for (let i = 0; i < roots.length; i++) {
                let r = roots[i]; if (!r) continue;
                for (let k = 0; k < DC_THEME_VARS.length; k++) r.style.removeProperty(DC_THEME_VARS[k]);   // CSS 값만으로 다시 판단
                if (!probe) probe = r;
            }
            let cs: CSSStyleDeclaration | null = null;
            try { cs = probe ? getComputedStyle(probe) : null; } catch (e: any) { cs = null; }
            let pick = function (optVal: any, token: string): string | null {
                let builtin = DC_BUILTIN[token];
                let v = dcHex(optVal);
                if (!v || v === builtin) { let t = cs ? dcHex(cs.getPropertyValue(token)) : null; v = t || builtin; }   // 안 바꿈 → 테마 css
                return v === builtin ? null : v;   // null = 내장 기본 그대로(inline 없음)
            };
            let accent = pick(c.AccentColor, '--dc-accent'), header = pick(c.HeaderBackColor, '--dc-hd-bg'), panel = pick(c.PanelBackColor, '--dc-panel'), bubble = pick(c.UserBubbleColor, '--dc-bubble');
            let NAVY = '#18181B';   // 파생 기준 글자색 — 2026-11-11 모노크롬 시안부터 남색이 아니라 잉크색
            let vars: { [k: string]: string } = {};
            if (accent) {
                vars['--dc-accent'] = accent;
                vars['--dc-focus'] = accent;   // 보고서가 고른 강조색이면 입력창 포커스도 그 색
                vars['--dc-focus-ring'] = '0 0 0 3px ' + dcMix(accent, '#FFFFFF', 0.1);
                vars['--dc-accent-ink'] = dcMix(accent, '#000000', 0.75);
                vars['--dc-accent-soft'] = dcMix(accent, '#FFFFFF', 0.14);
                vars['--dc-accent-deep'] = dcMix(accent, '#000000', 0.8);
                vars['--dc-ring'] = dcMix(accent, '#FFFFFF', 0.1);
                vars['--dc-sec'] = dcMix(accent, '#52525B', 0.45);
            }
            if (header) {
                let light = dcLuma(header) > 0.5;
                vars['--dc-hd-bg'] = header;
                vars['--dc-hd-fg'] = light ? NAVY : '#FFFFFF';
                vars['--dc-hb'] = light ? '#71717A' : dcMix(header, '#FFFFFF', 0.3);
                vars['--dc-hb-hover'] = light ? dcMix(header, '#000000', 0.94) : dcMix(header, '#FFFFFF', 0.88);
                vars['--dc-hd-border'] = light ? dcMix(header, NAVY, 0.88) : dcMix(header, '#FFFFFF', 0.85);
            }
            if (panel) {
                let light = dcLuma(panel) > 0.5;
                let card = light ? '#FFFFFF' : dcMix(panel, '#FFFFFF', 0.94);
                vars['--dc-panel'] = panel; vars['--dc-panel-bg'] = panel;
                vars['--dc-panel-border'] = dcMix(panel, NAVY, 0.85);
                vars['--dc-card'] = card; vars['--dc-input-bg'] = card;
                vars['--dc-card-border'] = dcMix(panel, NAVY, 0.8);
                vars['--dc-line'] = dcMix(panel, '#FFFFFF', 0.7);
                vars['--dc-card-h'] = dcMix(panel, '#FFFFFF', 0.6);
                vars['--dc-bar-border'] = dcMix(panel, NAVY, 0.7);
            }
            if (bubble) {
                vars['--dc-bubble'] = bubble;
                vars['--dc-bubble-ink'] = dcLuma(bubble) > 0.5 ? NAVY : '#FFFFFF';
            }
            for (let i = 0; i < roots.length; i++) {
                let r = roots[i]; if (!r) continue;
                for (let k in vars) { if (vars.hasOwnProperty(k)) r.style.setProperty(k, vars[k]); }
            }
        }

        /** 전송 버튼 상태 — 응답 중: 멈춤(검정 사각) · 데이터 준비 중: 점 3개 · 그 외: 전송(비어 있으면 회색). + 버튼은 항목이 없으면 숨기고 응답 중엔 비활성. */
        private _updateSendBtnsUI(): void {
            for (let i = 0; i < this._sendBtns.length; i++) {
                let b: any = this._sendBtns[i];
                if (!b) continue;
                let input: HTMLTextAreaElement | null = b._dcInput || null;
                if (this.isStreaming && this._csvWait) {
                    b.className = 'dc-rb dc-wait'; b.innerHTML = '<span class="dc-dots"><i></i><i></i><i></i></span>';
                    b.title = this._t.preparingShort || this._t.preparingData || '';
                } else if (this.isStreaming) {
                    b.className = 'dc-rb dc-stop'; b.innerHTML = '<i></i>'; b.title = this._t.stop || '중단';
                } else {
                    let empty = !input || !input.value || !input.value.trim();
                    b.className = 'dc-rb dc-go' + (empty ? ' dc-off' : ''); b.innerHTML = ChatComponent.SVG_SEND; b.title = this._t.send;
                }
            }
            let hasItems = this._plusItems().length > 0;
            for (let j = 0; j < this._plusBtns.length; j++) {
                let p = this._plusBtns[j];
                p.style.display = hasItems ? '' : 'none';
                p.disabled = this.isStreaming;
            }
            if (this.isStreaming && this._menuEl) this._closePlusMenu();
        }

        private _restoreMessages(parsed: ChatMessage[]): void {
            this.messages = []; this._tableSources = {};
            if (this.messagesEl) { this._clearElement(this.messagesEl); }
            for (let i: number = 0; i < parsed.length; i++) {
                this._addMessageToDOM(parsed[i]);
                this.messages.push(parsed[i]);
            }
            this._scrollToBottom();
        }

        private _addMessageToDOM(msg: ChatMessage): void {
            if (!this.messagesEl) return;
            if (msg.role === 'user') this._stick = true;   // 새 질문은 항상 바닥으로 — 위로 올려 보던 중이어도 (2026-11-11 시안 03e). sendMessage·appendMessage 공통 경로
            let wrapper: HTMLDivElement = document.createElement('div');
            wrapper.className = 'chat-msg chat-msg-' + msg.role;
            let bubble: HTMLDivElement = document.createElement('div');
            bubble.className = 'chat-bubble chat-bubble-' + msg.role;
            if (msg.role === 'assistant') { this._renderMarkdownInto(bubble, msg.content); }
            else { bubble.textContent = msg.content; }
            wrapper.appendChild(bubble);
            this.messagesEl.appendChild(wrapper);
        }

        private _addStreamingBubble(): void {
            if (!this.messagesEl) return;
            let wrapper: HTMLDivElement = document.createElement('div');
            wrapper.className = 'chat-msg chat-msg-assistant';
            let bubble: HTMLDivElement = document.createElement('div');
            bubble.className = 'chat-bubble chat-bubble-assistant';
            this.streamingEl = bubble;
            wrapper.appendChild(bubble);
            // 로딩 점 3개를 bubble 박스 안에 배치 — 응답 도착 시 자연스럽게 텍스트로 대체됨
            this.typingEl = document.createElement('div');
            this.typingEl.className = 'chat-typing';
            this.typingEl.innerHTML = '<span></span><span></span><span></span>';
            bubble.appendChild(this.typingEl);
            this.messagesEl.appendChild(wrapper);
        }

        private _renderMarkdownInto(el: HTMLElement, md: string): void {
            this._clearElement(el);
            if (!md) return;
            // 서버 마커(<!--PROGRESS:...-->, <!--REQID:...-->)가 누적 텍스트 앞에 붙으면
            // GFM 테이블 헤더 줄이 '|'로 시작하지 않아 marked가 테이블로 인식하지 못함 → 렌더링 전 제거.
            md = md.replace(/<!--(?:PROGRESS|REQID|ROUTE):[\s\S]*?-->/g, '').trim();
            // REPORT_FILE 마커는 스트리밍 중 표시 억제 (finishStream 의 _processReportFiles 가 버튼으로 렌더)
            md = md.replace(/<!--REPORT_FILE:[\s\S]*?-->/g, '').trim();
            // 표 출처 앵커 → span (주석도 span 도 _sanitize 를 통과하지만 span 은 querySelector 로 바로 찾는다 — 결정 1). 툴바는 DOM 조립 뒤에 붙인다 (2026-10-27)
            md = md.replace(/<!--TBL:([A-Za-z0-9_-]+)-->/g, '<span class="chat-tbl-anchor" data-tbl="$1"></span>');
            if (!md) return;
            if (typeof marked !== 'undefined') {
                // marked breaks:true 환경에서 인라인 HTML(SVG 등) 안의 줄바꿈은
                // <br> 로 바뀌거나 인라인 HTML 인식이 깨져 태그가 그대로 텍스트로 출력됨.
                // → 시각화 태그(<svg>, <span style=...>) 내부 줄바꿈/연속 공백을 단일 공백으로 정규화.
                let pre: string = this._normalizeInlineHtml(this._fixBoldFlanking(md));
                let html: string = marked.parse(pre);
                html = this._sanitize(html);
                let doc: Document = new DOMParser().parseFromString(html, 'text/html');
                let nodes: NodeList = doc.body.childNodes;
                while (nodes.length > 0) { el.appendChild(nodes[0]); }
                // 컬럼이 많은 표({{table}} 결과 등)는 표 자신이 가로 스크롤을 갖는다 — 메시지 영역(overflow-x:hidden)에서 잘리지 않게 (2026-10-26)
                let tables = el.querySelectorAll('table');
                for (let ti = 0; ti < tables.length; ti++) {
                    let tb = tables[ti] as HTMLElement;
                    if (tb.parentElement && tb.parentElement.classList.contains('chat-table-wrap')) continue;
                    let tw = document.createElement('div');
                    tw.className = 'chat-table-wrap dc-table-wrap';   // 흰 카드 + 머리글 띠 (2026-11-03 시안 04). 가로 스크롤은 안쪽 .dc-sc 가 맡는다
                    let sc = document.createElement('div');
                    sc.className = 'dc-sc';
                    tw.appendChild(sc);
                    if (tb.parentNode) { tb.parentNode.insertBefore(tw, tb); sc.appendChild(tb); }
                }
                // 표 아래 [Excel 다운로드]·[상세 보기] 툴바 — 앵커 바로 앞의 표(래퍼) 뒤에 붙이고 앵커는 지운다. 토큰이 없으면(복원된 내용 등) 앵커만 지운다 (2026-10-27)
                let anchors = el.querySelectorAll('span.chat-tbl-anchor');
                for (let ai = 0; ai < anchors.length; ai++) {
                    let an = anchors[ai] as HTMLElement;
                    let id = an.getAttribute('data-tbl') || '';
                    let src = this._tableSources[id];
                    let holder: HTMLElement = an.parentElement && an.parentElement !== el ? an.parentElement : an;   // marked 가 <p> 로 감싼다
                    // 표와 앵커 사이에는 서버가 붙이는 "전체 N행 중 M행 표시" 한 줄만 올 수 있다 — 그 줄을 건너 2칸 안에서 표 래퍼를 찾는다
                    // (2026-10-28 00:02 실측: 150행 결과에서 이 줄 때문에 표를 못 찾아 버튼이 빠짐). 툴바는 앵커 자리(그 줄 아래)에 둔다.
                    let prev: Element | null = holder.previousElementSibling;
                    let hops: number = 0;
                    while (prev && !prev.classList.contains('chat-table-wrap') && hops < 2) { prev = prev.previousElementSibling; hops++; }
                    if (src && prev && prev.classList.contains('chat-table-wrap') && holder.parentNode) {
                        holder.parentNode.insertBefore(this._buildTableTools(id, src), holder);
                    }
                    if (holder !== an && (holder.textContent || '').trim() === '' && holder.children.length === 1) {
                        if (holder.parentNode) { holder.parentNode.removeChild(holder); }
                    } else if (an.parentNode) { an.parentNode.removeChild(an); }
                }
                // 글 블록을 흰 카드(.dc-ans)로 묶는다 — 표·차트와 같은 '영역' (2026-11-11 사용자 결정: 모든 글 답변).
                // 표 카드 · 표 아래 버튼 줄은 이미 제 영역이라 묶지 않고, 그 사이의 연속된 글만 카드 하나로 만든다.
                let run: HTMLElement | null = null;
                let kids: Node[] = Array.prototype.slice.call(el.childNodes);
                for (let ki = 0; ki < kids.length; ki++) {
                    let k = kids[ki] as HTMLElement;
                    if (k.nodeType !== 1) { if (run && (k.textContent || '').trim()) run.appendChild(k); continue; }
                    let cl = k.classList;
                    if (cl.contains('chat-table-tools') && run && run.children.length === 1 && run.previousElementSibling && run.previousElementSibling.classList.contains('dc-table-wrap')) {
                        // 표와 버튼 줄 사이의 한 줄("전체 N행 중 M행 표시")은 카드로 만들지 않는다
                        el.insertBefore(run.firstChild as Node, run); el.removeChild(run);
                    }
                    if (cl.contains('dc-table-wrap') || cl.contains('chat-table-tools')) { run = null; continue; }
                    if (!run) { run = document.createElement('div'); run.className = 'dc-ans'; el.insertBefore(run, k); }
                    run.appendChild(k);
                }
            } else {
                let pre2: HTMLPreElement = document.createElement('pre');
                pre2.textContent = md;
                el.appendChild(pre2);
            }
        }

        /**
         * `**굵게**` 를 마크다운 해석 전에 `<strong>` 으로 바꾼다 (2026-10-26 사용자 지적: 어떤 답은 굵게 보이고 어떤 답은 별표가 그대로 보임).
         * 원인은 CommonMark 의 강조 구분 규칙이다 — 닫는 `**` 바로 앞이 구두점이고 바로 뒤가 글자이면 닫는 표시로 인정되지 않는다.
         * 한국어는 조사가 바로 붙으므로 `**경기 성남분당가맹점(ST031)**의` · `**41.5%**를` · `**"냉동 볶음밥"**이` · `**보고서 ›**에서` 가 모두 별표 그대로 나왔다.
         * (`**성남분당가맹점**의` 처럼 앞이 글자인 경우만 굵게 보여서 "어떨 때는 되고 어떨 때는 안 되는" 것처럼 보였다.)
         * 코드 블록(```)과 인라인 코드(`)는 건드리지 않는다. 한 줄 안에서 짝이 맞는 것만 바꾸므로 스트리밍 중 닫히지 않은 `**` 는 그대로 둔다.
         */
        private _fixBoldFlanking(md: string): string {
            if (!md || md.indexOf('**') < 0) return md;
            let parts: string[] = md.split(/(```[\s\S]*?```|`[^`\n]*`)/g);   // 홀수 칸 = 코드
            for (let i = 0; i < parts.length; i += 2) {
                parts[i] = parts[i].replace(/(^|[^*])\*\*([^\s*](?:[^*\n]*?[^\s*])?)\*\*(?!\*)/g, '$1<strong>$2</strong>');   // 별표 3개 이상(***굵은 기울임***)은 건드리지 않는다
            }
            return parts.join('');
        }

        /** 인라인 HTML 시각화 태그 내부 줄바꿈을 공백으로 정규화하여 marked 의 breaks:true 와 충돌 방지 */
        private _normalizeInlineHtml(md: string): string {
            // LLM 이 SVG 를 ```svg / ```html 코드블록으로 감싸 보내면 marked 가 escape 한다.
            // 코드블록 내부가 <svg>...</svg> 단독이면 코드블록 표시를 제거하고 인라인 HTML 로 변환.
            md = md.replace(/```(?:svg|html|xml)?[ \t]*\r?\n([\s\S]*?)\r?\n```/gi, (full: string, body: string) => {                
                let trimmed = body.trim();
                if (this._isInlineVisualTag(trimmed)) {
                    return trimmed;
                }
                return full;
            });
            // <svg ...>...</svg> 블록 (여러 줄 가능) → 한 줄로
            md = md.replace(/<svg\b[\s\S]*?<\/svg>/gi, function (m: string) {
                return m.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ');
            });
            // <span style=...>...</span> 도 같은 처리 (그라데이션 게이지)
            md = md.replace(/<span\s[^>]*style=[\s\S]*?<\/span>/gi, function (m: string) {
                return m.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ');
            });
            return md;
        }
        /**
         * trimmed 가 <svg>...</svg> 또는 <span style=...>...</span> 단독 블록인지 판별.
         * 정규식의 `[\s\S]*...$` 백트래킹(폴리노미얼 ReDoS)을 피하려고 문자열 메서드로 검사한다.
         */
        private _isInlineVisualTag(s: string): boolean {
            let lower: string = s.toLowerCase();
            // <svg ...>...</svg> 단독
            if (this._startsWithTag(lower, 'svg') && this._endsWithTag(lower, 'svg')) {
                return true;
            }
            // <span ...style=...>...</span> 단독 (여는 태그에 style 속성 포함)
            if (this._startsWithTag(lower, 'span') && this._endsWithTag(lower, 'span')) {
                let gt: number = lower.indexOf('>');
                if (gt > 0 && lower.substring(0, gt).indexOf('style=') > 0) {
                    return true;
                }
            }
            return false;
        }

        /** lower 가 "<tag" 로 시작하고 그 다음 문자가 단어경계(공백/'>'/'/' 등)인지 */
        private _startsWithTag(lower: string, tag: string): boolean {
            let open: string = '<' + tag;
            if (lower.indexOf(open) !== 0) return false;
            let after: string = lower.charAt(open.length);
            return after === '' || after === '>' || after === '/' || after === ' ' || after === '\t' || after === '\n' || after === '\r';
        }

        /** lower 가 "</tag>" 로 끝나는지 */
        private _endsWithTag(lower: string, tag: string): boolean {
            let close: string = '</' + tag + '>';
            return lower.length >= close.length && lower.lastIndexOf(close) === lower.length - close.length;
        }

        private _sanitize(html: string): string {
            return html
                .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
                .replace(/\bon\w+\s*=/gi, 'data-removed=');
        }

        /** 본문을 바닥으로 — 사용자가 위로 올려 보고 있으면(_stick=false) 끌어내리지 않는다. force 는 새 질문 전송·[맨 아래로] (2026-11-11 시안 03e).
         *  바닥에 닿았는지·[맨 아래로] 표시는 _buildDcBar 가 건 scroll 리스너가 맞춘다. */
        private _scrollToBottom(force?: boolean): void {
            if (!this.messagesEl) return;
            if (force) this._stick = true;
            if (this._stick) { this.messagesEl.scrollTop = this.messagesEl.scrollHeight; }
            this._scrollSig = this.messagesEl.scrollHeight + '/' + this.messagesEl.clientHeight;
        }

        private _trimHistory(): void {
            let max: number = this.config.MaxHistory || 20;
            // 서버로 가는 이력(system · transient 제외)만 센다 — 카드·안내 같은 일시 메시지까지 세면 실제 이력이 max 보다 적게 남았다
            // (2026-11-03 측정 P2-3: 실제 이력 14개만 갔고 첫 질문이 잘려 이력이 답부터 시작). 화면 버블이 끝없이 쌓이지 않게 전체도 max 의 3배로 묶는다.
            let isReal = function (m: ChatMessage): boolean { return !!m && m.role !== 'system' && !m.transient; };
            let realCount = 0;
            for (let i = 0; i < this.messages.length; i++) { if (isReal(this.messages[i])) realCount++; }
            while (this.messages.length > 0 && (realCount > max || this.messages.length > max * 3)) {
                let gone = this.messages.shift();
                if (gone && isReal(gone)) realCount--;
                // 버블과 함께 표 출처 토큰도 지운다 (2026-10-27)
                if (gone && gone.content && gone.content.indexOf('<!--TBL:') >= 0) {
                    let rx = /<!--TBL:([A-Za-z0-9_-]+)-->/g; let mm: RegExpExecArray | null;
                    while ((mm = rx.exec(gone.content)) !== null) { delete this._tableSources[mm[1]]; }
                }
                if (this.messagesEl && this.messagesEl.firstChild) {
                    // 제거되는 버블 안의 차트 인스턴스 dispose — 누락 시 긴 대화에서 메모리 릭
                    if (this._chartRenderer) { this._chartRenderer.disposeIn(this.messagesEl.firstChild as HTMLElement); }
                    this.messagesEl.removeChild(this.messagesEl.firstChild);
                }
            }
        }

        private _clearElement(el: HTMLElement): void {
            while (el.lastChild) { el.removeChild(el.lastChild); }
        }
        // ═══════════════════════════════════════
        //  클라이언트 액션 프레임워크
        // ═══════════════════════════════════════

        /** 서버 마커(<!--ACTION:...-->)를 파싱하여 액션 버튼 추가 + 즉시 실행 */
        private _processActions(): void {
            if (!this.messagesEl || !this.gridCtl) return;

            let last = this.messages[this.messages.length - 1];
            if (!last || last.role !== 'assistant') return;

            // <!--ACTION:{...}--> 마커 추출
            let actionPattern = /<!--ACTION:(.*?)-->/g;
            let match: RegExpExecArray | null;
            let actions: any[] = [];
            while ((match = actionPattern.exec(last.content)) !== null) {
                try { actions.push(JSON.parse(match[1])); } catch (e: any) { }
            }
            if (actions.length === 0) return;

            // 마커 제거 (표시되지 않도록)
            last.content = last.content.replace(/<!--ACTION:.*?-->/g, '');
            // 마지막 버블 re-render
            let msgs = this.messagesEl.querySelectorAll('.chat-msg-assistant');
            if (msgs.length > 0) {
                let lastBubble = msgs[msgs.length - 1].querySelector('.chat-bubble-assistant');
                if (lastBubble) { this._renderMarkdownInto(lastBubble as HTMLElement, last.content); }
            }

            // 액션별 버튼 추가
            let lastWrapper = msgs.length > 0 ? msgs[msgs.length - 1] : null;
            if (!lastWrapper) return;

            // 안내 라벨 — 진실의 원천은 "실제로 렌더된 버튼 수". 액션 마커가 있어도 type 이 비었거나(모델이 arguments 를
            // {} 로 보낸 경우) 미지원 type 이면 버튼이 안 만들어지므로, 버튼을 먼저 만들고 개수를 센 뒤 안내를 붙인다.
            // (2026-09-18 실측: <!--ACTION:{}--> 가 내려와 "아래 버튼을 클릭하면 실행됩니다" 만 뜨고 버튼이 없던 문제)
            let btnContainer = document.createElement('div');
            btnContainer.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;';
            let renderedButtons = 0;

            let self = this;
            for (let i = 0; i < actions.length; i++) {
                let action = actions[i];
                // LLM이 params 대신 action.type과 같은 키명으로 보내는 경우 정규화
                if (!action.params && action.type) {
                    action.params = action[action.type] || action.filter || action.sort || {};
                }
                // LLM 응답의 운영자·타입 변형을 내부 규격(In/NotIn, asc/desc)으로 흡수
                this._normalizeActionParams(action);
                let btnInfo = this._getActionButtonInfo(action);
                if (!btnInfo) {
                    try { console.warn('[chat] action without renderable button (type=' + (action && action.type) + ') skipped'); } catch (x: any) { }
                    continue;
                }
                renderedButtons++;

                // 데이터 수정(Write-Back)은 실행 명령 자체가 내려오므로, 버튼 라벨 한 줄이 아니라
                // "실행 내용" 표(조건별 행 + 대상 값)를 먼저 보여주고 [실행 하기] 버튼을 붙인다.
                if (action.type === 'writeBackByRule') {
                    try {
                        btnContainer.appendChild(this._renderWriteBackRuleTable(this.gridCtl, this._normalizeWriteBackRules(action.params)));
                    } catch (e: any) { try { console.warn('[chat] writeBack rule table render failed:', e); } catch (x: any) { } }
                }

                let btn = document.createElement('button');
                btn.style.cssText = 'padding:4px 10px;border:1px solid #18181B;border-radius:6px;background:#FFFFFF;color:#18181B;font-size:0.82em;font-weight:500;cursor:pointer;transition:background 0.15s;';
                btn.textContent = btnInfo.label;
                btn.addEventListener('mouseover', function () { if (btn.disabled) return; btn.style.background = '#EFEFF1'; });
                btn.addEventListener('mouseout', function () { if (btn.disabled) return; btn.style.background = '#FFFFFF'; });
                (function (act: any, execBtn: HTMLButtonElement) {
                    btn.addEventListener('click', function () {
                        self._executeAction(act);
                        // metaSetting 은 사용자가 항목 설정창을 반복적으로 열 수 있어야 하므로 비활성화하지 않음
                        if (act && act.type !== 'metaSetting') {
                            execBtn.disabled = true;
                            execBtn.style.opacity = '0.5';
                            execBtn.style.cursor = 'default';
                        }
                        // addCalculatedField 실행 후 취소 버튼 활성화
                        let cancelBtn = execBtn.nextElementSibling as HTMLButtonElement;
                        if (cancelBtn && cancelBtn.classList.contains('chat-action-cancel')) {
                            cancelBtn.style.display = '';
                        }
                    });
                })(action, btn);
                btnContainer.appendChild(btn);

                // 취소 가능한 액션: 실행 후 취소 버튼 표시
                let cancelInfo = self._getCancelButtonInfo(action);
                if (cancelInfo) {
                    let cancelBtn = document.createElement('button');
                    cancelBtn.className = 'chat-action-cancel';
                    cancelBtn.style.cssText = 'display:none;padding:4px 10px;border:1px solid #c0392b;border-radius:6px;background:#FFFFFF;color:#c0392b;font-size:0.82em;font-weight:500;cursor:pointer;transition:background 0.15s;';
                    cancelBtn.textContent = cancelInfo.label;
                    cancelBtn.addEventListener('mouseover', function () { cancelBtn.style.background = '#fdecec'; });
                    cancelBtn.addEventListener('mouseout', function () { cancelBtn.style.background = '#FFFFFF'; });
                    (function (act: any, cBtn: HTMLButtonElement, undoFn: Function) {
                        cBtn.addEventListener('click', function () {
                            undoFn();
                            cBtn.style.display = 'none';
                        });
                    })(action, cancelBtn, cancelInfo.undoFn);
                    btnContainer.appendChild(cancelBtn);
                }
            }
            if (renderedButtons === 0) {
                // 큐잉된 액션이 전부 무효 — 안내도 버튼도 붙이지 않는다 (본문만 남김)
                this.appendMessage("system", this._t.actionInvalidQueued || "요청된 동작의 내용이 비어 있어 실행 버튼을 만들 수 없습니다. 같은 요청을 다시 보내 주세요.");
                return;
            }
            let hint = document.createElement('div');
            hint.style.cssText = 'font-size:0.78em;color:#737377;margin:8px 0 4px;';
            hint.textContent = renderedButtons === 1
                ? '아래 버튼을 클릭하면 실행됩니다:'
                : '아래 버튼 중 하나를 클릭하세요:';
            lastWrapper.appendChild(hint);
            lastWrapper.appendChild(btnContainer);
        }

        /** 서버 <!--CHOICES:{"prompt":"...","options":[...]}--> 마커를 파싱해 선택 버튼 렌더.
         *  클릭 시 해당 값으로 sendMessage() — 일반 입력과 동일한 턴으로 LLM에 전달. */
        private _processChoices(): void {
            if (!this.messagesEl) return;
            let last = this.messages[this.messages.length - 1];
            if (!last || last.role !== 'assistant') return;

            // <!--CHOICES:{...}--> 마커 추출
            let pattern = /<!--CHOICES:(.*?)-->/g;
            let match: RegExpExecArray | null;
            let choiceSets: any[] = [];
            while ((match = pattern.exec(last.content)) !== null) {
                try {
                    let parsed = JSON.parse(match[1]);
                    if (parsed && Array.isArray(parsed.options) && parsed.options.length > 0) {
                        choiceSets.push(parsed);
                    }
                } catch (e: any) {
                    try { console.warn('[chat] CHOICES marker parse failed:', match[1]); } catch (x: any) { }
                }
            }
            if (choiceSets.length === 0) return;

            // 본문에서 마커 제거 + 마지막 assistant 버블 재렌더
            last.content = last.content.replace(/<!--CHOICES:.*?-->/g, '');
            let msgs = this.messagesEl.querySelectorAll('.chat-msg-assistant');
            if (msgs.length > 0) {
                let lastBubble = msgs[msgs.length - 1].querySelector('.chat-bubble-assistant');
                if (lastBubble) { this._renderMarkdownInto(lastBubble as HTMLElement, last.content); }
            }

            let lastWrapper = msgs.length > 0 ? msgs[msgs.length - 1] : null;
            if (!lastWrapper) return;

            let self = this;
            for (let i = 0; i < choiceSets.length; i++) {
                let choices = choiceSets[i];
                let container = document.createElement('div');
                container.className = 'chat-choices';
                container.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:8px;';

                // prompt (선택 안내 텍스트)
                if (choices.prompt) {
                    let lbl = document.createElement('div');
                    lbl.style.cssText = 'font-size:0.78em;color:#737377;margin-bottom:2px;';
                    lbl.textContent = String(choices.prompt);
                    container.appendChild(lbl);
                }

                let btnRow = document.createElement('div');
                btnRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
                container.appendChild(btnRow);

                for (let j = 0; j < choices.options.length; j++) {
                    let opt = String(choices.options[j]);
                    let btn = document.createElement('button');
                    btn.className = 'chat-choice-btn';
                    btn.style.cssText = 'padding:4px 10px;border:1px solid #18181B;border-radius:6px;background:#FFFFFF;color:#18181B;font-size:0.82em;font-weight:500;cursor:pointer;transition:background 0.15s;';
                    btn.textContent = opt;
                    // disabled(선택 완료) 후에는 hover 가 클릭 강조(#18181B+흰글자)를 되돌리지 않도록 가드
                    // — 가드 없으면 mouseout 이 배경만 연하늘로 복원해 흰 글자가 안 보이게 된다
                    btn.addEventListener('mouseover', function () { if (btn.disabled) return; btn.style.background = '#EFEFF1'; });
                    btn.addEventListener('mouseout', function () { if (btn.disabled) return; btn.style.background = '#FFFFFF'; });
                    (function (value: string, clickedBtn: HTMLButtonElement, group: HTMLDivElement) {
                        clickedBtn.addEventListener('click', function () {
                            if (self.isStreaming) return;
                            // 즉시 전송 → 입력창 채우기 (2026-09-28 사용자 지시: 추천 문구가 불완전할 수
                            // 있어 사용자가 다듬거나 버릴 수 있어야 한다 — 패널 fillInput 과 동일 UX).
                            // 전송이 아니므로 그룹 비활성화/선택 강조는 하지 않는다 (다른 버튼 재선택 가능).
                            self.fillInput(value);   // 열려 있는 입력창(팝업·inline)에 채운다 — 보고서 위 바의 입력칸만 채우던 종전 코드는 팝업에서 안 보였다
                        });
                    })(opt, btn, btnRow);
                    btnRow.appendChild(btn);
                }

                lastWrapper.appendChild(container);
            }
        }

        // ═══════════════════════════════════════
        //  인라인 차트 (CHART 마커) — 마커 파싱만 여기서, 렌더는 ChatChartRenderer 위임
        // ═══════════════════════════════════════

        /** 서버 <!--CHART:{"v":1,"spec":"<base64>"}--> 마커를 파싱해 답변 하단에 차트 카드 렌더. */
        private _processCharts(): void {
            if (!this.messagesEl || !this._chartRenderer) return;
            let last = this.messages[this.messages.length - 1];
            if (!last || last.role !== 'assistant') return;

            // payload 는 base64 — 안에 '-->' 가 없음이 보장되므로 비탐욕 매칭 안전
            let pattern = /<!--CHART:(.*?)-->/g;
            let match: RegExpExecArray | null;
            let specs: any[] = [];
            let fails: any[] = [];
            while ((match = pattern.exec(last.content)) !== null) {
                try {
                    let payload = JSON.parse(match[1]);
                    if (payload && payload.spec) {
                        let spec = this._chartRenderer.decodeSpec(String(payload.spec));
                        if (spec && payload.tok) { spec.exportTok = String(payload.tok); }   // 바탕 결과 Excel 다운로드 토큰 (2026-10-27)
                        if (spec && spec.columns && spec.rows && spec.rows.length > 0) { specs.push(spec); }
                    } else if (payload && payload.fail) {
                        // 서버가 차트를 거부한 사유 — LLM 이 전달을 빼먹어도 사용자에게 결정적으로 표시
                        fails.push(payload.fail);
                    }
                } catch (e: any) {
                    try { console.warn('[chat] CHART marker parse failed:', e); } catch (x: any) { }
                }
            }
            if (specs.length === 0 && fails.length === 0) return;

            // 본문에서 마커 제거 + 마지막 assistant 버블 재렌더 (CHOICES 와 동일 패턴)
            last.content = last.content.replace(/<!--CHART:.*?-->/g, '');
            let msgs = this.messagesEl.querySelectorAll('.chat-msg-assistant');
            if (msgs.length === 0) return;
            let lastWrapper = msgs[msgs.length - 1] as HTMLElement;
            let lastBubble = lastWrapper.querySelector('.chat-bubble-assistant');
            if (lastBubble) { this._renderMarkdownInto(lastBubble as HTMLElement, last.content); }

            for (let i = 0; i < specs.length; i++) {
                this._chartRenderer.renderCard(specs[i], lastWrapper);
            }
            for (let i = 0; i < fails.length; i++) {
                this._chartRenderer.renderFailCard(fails[i], lastWrapper);
            }
            this._scrollToBottom();
        }

        /** LLM 응답의 params 변형을 내부 규격(In/NotIn, asc/desc)으로 흡수.
         *  filter: dimension operator를 In/NotIn으로 강등 + 같은 필드·op는 values 배열 병합.
         *  sort:   direction을 'asc'/'desc'로 정규화 (ASC, ↑, 2, up 등 수용).
         *  또한 LLM이 params 래핑을 누락하고 파라미터를 top-level에 놓는 실수를 자동 교정. */
        private _normalizeActionParams(action: any): void {
            if (!action) return;

            // ── 0단계: top-level에 잘못 놓인 파라미터 키를 params 로 hoist ──
            // LLM이 {type:'preFilter', fieldNames:[...], formula:'...'} 처럼
            // params 래핑을 건너뛰는 실수를 자동 보정.
            let PARAM_KEYS = ['fieldName','fieldNames','filters','formula','direction',
                'operator','value','values','filterType','count','isTop','measureField',
                'variation','baseField','format','name','caption','resultType',
                'dimensionName','entries','items','area','replaceOriginal','field',
                'displayBlankEntry','dataCellFormula','groupBy'];
            if (!action.params || typeof action.params !== 'object') {
                action.params = {};
            }
            for (let i = 0; i < PARAM_KEYS.length; i++) {
                let k = PARAM_KEYS[i];
                if (action[k] !== undefined && action.params[k] === undefined) {
                    action.params[k] = action[k];
                    try { delete action[k]; } catch (e: any) { }
                }
            }

            let p = action.params;

            if (action.type === 'filter') {
                let raw: any[] = (Array.isArray(p.filters) && p.filters.length > 0) ? p.filters : [p];
                let groups: { [key: string]: any } = {};
                let merged: any[] = [];
                for (let i = 0; i < raw.length; i++) {
                    let f = raw[i];
                    if (!f || !f.fieldName) continue;
                    let ft: string = f.filterType || 'dimension';
                    let op: string = f.operator || (ft === 'dimension' ? 'In' : '=');

                    if (ft === 'dimension') {
                        if (/^(!=|<>|notin|not\s*in|not|!)$/i.test(op)) {
                            op = 'NotIn';
                        } else if (/^(=|==|in)$/i.test(op)) {
                            op = 'In';
                        } else {
                            try { console.warn('[chat] unknown dimension operator → In fallback:', op, f); } catch (e: any) { }
                            op = 'In';
                        }
                        let rawV: any = (f.value !== undefined && f.value !== null) ? f.value : f.values;
                        let arr: any[] = Array.isArray(rawV) ? rawV.slice() : [rawV];
                        let key = ft + '|' + f.fieldName + '|' + op;
                        if (groups[key]) {
                            let g = groups[key];
                            for (let k = 0; k < arr.length; k++) { g.value.push(arr[k]); }
                        } else {
                            let g: any = { fieldName: f.fieldName, filterType: ft, operator: op, value: arr };
                            groups[key] = g;
                            merged.push(g);
                        }
                    } else {
                        // measure: operator 를 프레임워크 어휘(= <> > >= < <= / In NotIn)로 정규화하고 value 를 숫자로 캐스트.
                        // 도구 스펙이 허용하는 'equals' 등 다른 표기를 그대로 넘기면 DataGrid 의 checkFilterCondition 에 case 가 없어
                        // 평가 결과가 비고 Filter.Get(1).IsAnd 에서 TypeError 가 나 그리드가 빈 채로 남는다 (2026-10-26).
                        let mo = String(op).trim().toLowerCase();
                        let normOp: string | null = null;
                        if (mo === '=' || mo === '==' || mo === 'equals' || mo === 'equal' || mo === 'eq') normOp = '=';
                        else if (mo === 'in') normOp = 'In';
                        else if (mo === '<>' || mo === '!=' || mo === 'not' || mo === 'ne' || mo === 'notequals') normOp = '<>';
                        else if (mo === 'notin' || mo === 'not in') normOp = 'NotIn';
                        else if (mo === '>' || mo === 'gt') normOp = '>';
                        else if (mo === '>=' || mo === 'gte' || mo === 'ge') normOp = '>=';
                        else if (mo === '<' || mo === 'lt') normOp = '<';
                        else if (mo === '<=' || mo === 'lte' || mo === 'le') normOp = '<=';
                        if (normOp === null) {
                            try { console.warn('[chat] unsupported measure operator → filter dropped:', op, f); } catch (e: any) { }
                            continue;
                        }
                        let mv: any = (f.value !== undefined && f.value !== null) ? f.value : f.values;
                        let mVal: any;
                        if (Array.isArray(mv)) {
                            mVal = [];
                            for (let k = 0; k < mv.length; k++) { let n1 = Number(mv[k]); mVal.push(isNaN(n1) ? mv[k] : n1); }
                        } else {
                            let num = Number(mv);
                            mVal = isNaN(num) ? mv : num;
                        }
                        merged.push({
                            fieldName: f.fieldName,
                            filterType: ft,
                            operator: normOp,
                            value: mVal
                        });
                    }
                }
                p.filters = merged;
            } else if (action.type === 'sort') {
                let dir: any = p.direction;
                if (dir === undefined || dir === null) dir = 'desc';
                let d = String(dir).toLowerCase().trim();
                if (d === 'asc' || d === 'ascending' || d === '↑' || d === '2' || d === 'up') {
                    p.direction = 'asc';
                } else {
                    p.direction = 'desc';
                }
            } else if (action.type === 'clearFilter') {
                // fieldNames가 배열이 아니면 빈 배열로 통일 (OlapGrid 전체 해제 경로와 호환)
                if (p.fieldNames && !Array.isArray(p.fieldNames)) {
                    p.fieldNames = [String(p.fieldNames)];
                }
            } else if (action.type === 'addCustomDimension' || action.type === 'removeCustomDimension') {
                // LLM이 field/name 같은 다른 키로 보낼 수 있으므로 fieldName/dimensionName로 정규화
                if (!p.fieldName && p.field) p.fieldName = p.field;
                if (!p.dimensionName && p.name) p.dimensionName = p.name;
                if (!p.dimensionName && p.caption) p.dimensionName = p.caption;
                if (p.displayBlankEntry !== undefined) {
                    let v = p.displayBlankEntry;
                    p.displayBlankEntry = (v === true || v === 'true' || v === 1 || v === '1');
                }
            } else if (action.type === 'addDimensionGroup') {
                // 키 변형 흡수
                if (!p.fieldName && p.field) p.fieldName = p.field;
                if (!p.caption && p.name) p.caption = p.name;
                if (!p.caption && p.groupName) p.caption = p.groupName;
                // items 정규화
                if (!Array.isArray(p.items)) {
                    if (Array.isArray(p.groups)) p.items = p.groups;
                    else if (Array.isArray(p.buckets)) p.items = p.buckets;
                    else p.items = [];
                }
                for (let i = 0; i < p.items.length; i++) {
                    let it = p.items[i];
                    if (!it || typeof it !== 'object') { p.items[i] = null; continue; }
                    // name 키 정규화
                    if (!it.name && it.groupName) it.name = it.groupName;
                    if (!it.name && it.key) it.name = it.key;
                    if (!it.name && it.caption) it.name = it.caption;
                    // entries 키 정규화
                    if (!it.entries) {
                        if (Array.isArray(it.values)) it.entries = it.values;
                        else if (Array.isArray(it.members)) it.entries = it.members;
                        else if (Array.isArray(it.codes)) it.entries = it.codes;
                    }
                    if (it.entries !== undefined && !Array.isArray(it.entries)) {
                        it.entries = [String(it.entries)];
                    }
                    // itemType 정규화 (문자열/숫자 → 0/1/2)
                    let raw: any = (it.itemType !== undefined) ? it.itemType
                        : (it.type !== undefined) ? it.type : 'Normal';
                    let normType = 0;
                    if (typeof raw === 'number') {
                        normType = (raw === 1 || raw === 2) ? raw : 0;
                    } else {
                        let lower = String(raw).toLowerCase().trim();
                        if (lower === 'others' || lower === 'other' || lower === '기타' || lower === '1') normType = 1;
                        else if (lower === 'all' || lower === '전체' || lower === '2') normType = 2;
                        else normType = 0;
                    }
                    it.itemType = normType;
                    // Others/All은 entries 불필요 → 빈 배열로 통일
                    if (normType !== 0) it.entries = [];
                    else if (!Array.isArray(it.entries)) it.entries = [];
                }
                // null 항목 제거
                p.items = p.items.filter(function (x: any) { return x && x.name; });
                // replaceOriginal 기본 true
                if (p.replaceOriginal === undefined) {
                    p.replaceOriginal = true;
                } else {
                    let v = p.replaceOriginal;
                    p.replaceOriginal = !(v === false || v === 'false' || v === 0 || v === '0');
                }
                // area 기본 Row
                if (p.area !== 'Column' && p.area !== 'Row' && p.area !== 'Hidden') {
                    p.area = 'Row';
                }
            } else if (action.type === 'removeDimensionGroup') {
                if (!p.fieldName && p.field) p.fieldName = p.field;
                if (!p.fieldName && p.name) p.fieldName = p.name;
            }
        }

        /** 액션 타입별 버튼 라벨 */
        private _getActionButtonInfo(action: any): { label: string } | null {
            let t = this._t;
            switch (action.type) {
                case 'filter':
                    let filterLabel = t.actionFilter || '필터 적용';
                    let filters = (action.params && action.params.filters) || [action.params];
                    let parts: string[] = [];
                    for (let fi = 0; fi < filters.length; fi++) {
                        let f = filters[fi];
                        if (!f || !f.fieldName) continue;
                        let v = f.value || f.values || '';
                        parts.push(f.fieldName + ' ' + (f.operator || '=') + ' ' + (Array.isArray(v) ? v.join(',') : v));
                    }
                    return { label: filterLabel + ': ' + parts.join(' & ') };
                case 'sort':
                    let dir = action.params && action.params.direction === 'asc' ? '↑' : '↓';
                    return { label: (t.actionSort || '정렬') + ': ' + (action.params ? action.params.fieldName : '') + ' ' + dir };
                case 'clearFilter':
                    return { label: t.actionClearFilter || '필터 해제' };
                case 'export':
                    return { label: (t.actionExport || '내보내기') + ' (' + (action.params ? action.params.format : 'xlsx') + ')' };
                case 'refresh':
                    return { label: t.actionRefresh || '다시 조회' };
                case 'metaSetting':
                    return { label: t.openMetaSetting || '항목 설정 열기' };
                case 'toggleColumn':
                    let tgcField = (action.params && action.params.fieldName) || '';
                    let tgcVisible = !(action.params && action.params.visible === false);
                    return { label: (t.actionToggleColumn || '컬럼 표시') + ': ' + tgcField + ' → ' + (tgcVisible ? '표시' : '숨김') };
                case 'setColumnFormat':
                    let scfList: any[] = [];
                    if (action.params && Array.isArray(action.params.formats)) scfList = action.params.formats;
                    else if (action.params && action.params.fieldName) scfList = [{ fieldName: action.params.fieldName, format: action.params.format }];
                    let scfDesc = scfList.map(function (it: any) { return (it.fieldName || '') + '→' + (it.format || ''); }).join(', ');
                    return { label: (t.actionSetColumnFormat || '컬럼 포맷') + ': ' + scfDesc };
                case 'addCalculatedField':
                    return { label: (t.actionAddCalcField || '계산 필드 추가') + ': ' + (action.params ? (action.params.caption || action.params.name) : '') };
                case 'updateFormula':
                    return { label: (t.actionFormulaUpdated || '수식 변경') + ': ' + (action.params ? (action.params.caption || action.params.name) : '') };
                case 'topFilter':
                    let topDir = action.params && action.params.isTop !== false ? '상위' : '하위';
                    return { label: (t.actionTopFilter || 'Top N 필터') + ': ' + (action.params ? action.params.fieldName : '') + ' ' + topDir + ' ' + (action.params ? action.params.count : '') + '개' };
                case 'preFilter':
                    return { label: action.params && action.params.formula ? ((t.actionPreFilter || '수식 필터') + ': ' + action.params.formula) : (t.actionPreFilterClear || '수식 필터 해제') };
                case 'setVariation':
                    return { label: (t.actionSetVariation || '2차 연산') + ': ' + (action.params ? action.params.fieldName + ' → ' + action.params.variation : '') };
                case 'pivotField':
                    let pvF = (action.params && action.params.fieldName) || '';
                    let pvA = (action.params && action.params.area) || '';
                    return { label: (t.actionPivotField || '피벗 축 이동') + ': ' + pvF + ' → ' + pvA };
                case 'addCustomDimension':
                    let cdCaption = (action.params && (action.params.caption || action.params.dimensionName)) || '';
                    let cdField = (action.params && action.params.fieldName) || '';
                    return { label: (t.actionAddCustomDim || '사용자 정의 항목 추가') + ': ' + cdField + (cdCaption ? ' → ' + cdCaption : '') };
                case 'removeCustomDimension':
                    let rmName = (action.params && (action.params.dimensionName || action.params.name)) || '';
                    let rmField = (action.params && action.params.fieldName) || '';
                    return { label: (t.actionRemoveCustomDim || '사용자 정의 항목 제거') + ': ' + rmField + (rmName ? ' → ' + rmName : '') };
                case 'clearCustomDimensions':
                    return { label: t.actionClearCustomDims || '사용자 정의 항목 전체 해제' };
                case 'addDimensionGroup':
                    let dgCaption = (action.params && (action.params.caption || action.params.name)) || '';
                    let dgField = (action.params && action.params.fieldName) || '';
                    let dgItemsCount = (action.params && Array.isArray(action.params.items)) ? action.params.items.length : 0;
                    return { label: (t.actionAddDimGroup || '디멘젼 그룹 추가') + ': ' + dgField + (dgCaption ? ' → ' + dgCaption : '') + (dgItemsCount ? ' (' + dgItemsCount + ')' : '') };
                case 'removeDimensionGroup':
                    let rdgField = (action.params && action.params.fieldName) || '';
                    return { label: (t.actionRemoveDimGroup || '디멘젼 그룹 제거') + (rdgField ? ': ' + rdgField : '') };
                case 'clearDimensionGroups':
                    return { label: t.actionClearDimGroups || '모든 디멘젼 그룹 해제' };
                case 'setTotalsVisibility':
                    let stvParts: string[] = [];
                    if (action.params) {
                        if (action.params.rowSubTotal !== undefined && action.params.rowSubTotal !== null) stvParts.push('행소계' + (action.params.rowSubTotal ? '✓' : '✗'));
                        if (action.params.rowGrandTotal !== undefined && action.params.rowGrandTotal !== null) stvParts.push('행총계' + (action.params.rowGrandTotal ? '✓' : '✗'));
                        if (action.params.columnSubTotal !== undefined && action.params.columnSubTotal !== null) stvParts.push('열소계' + (action.params.columnSubTotal ? '✓' : '✗'));
                        if (action.params.columnGrandTotal !== undefined && action.params.columnGrandTotal !== null) stvParts.push('열총계' + (action.params.columnGrandTotal ? '✓' : '✗'));
                    }
                    return { label: (t.actionSetTotalsVisibility || '소계/총계 표시') + (stvParts.length ? ': ' + stvParts.join(' ') : '') };
                case 'setFieldSubTotal':
                    let fstField = (action.params && action.params.fieldName) || '';
                    let fstVis = !(action.params && action.params.visible === false);
                    return { label: (t.actionSetFieldSubTotal || '필드 소계') + ': ' + fstField + ' → ' + (fstVis ? '표시' : '숨김') };
                case 'setTotalsLocation':
                    let stlParts: string[] = [];
                    if (action.params) {
                        if (action.params.rowTotal) stlParts.push('행소계→' + action.params.rowTotal);
                        if (action.params.rowGrandTotal) stlParts.push('행총계→' + action.params.rowGrandTotal);
                        if (action.params.columnTotal) stlParts.push('열소계→' + action.params.columnTotal);
                        if (action.params.columnGrandTotal) stlParts.push('열총계→' + action.params.columnGrandTotal);
                    }
                    return { label: (t.actionSetTotalsLocation || '소계/총계 위치') + (stlParts.length ? ': ' + stlParts.join(' ') : '') };
                case 'changeChartType':
                    let cct = (action.params && action.params.chartType);
                    return { label: (t.actionChangeChartType || '차트 종류 변경') + (cct !== undefined && cct !== null && cct !== '' ? ': ' + cct : '') };
                case 'writeBackByRule': {
                    // 규칙 기반 Write-Back — 수정 내용은 _processActions 가 규칙 표로 그리고, 버튼은 [수정 점검] 하나.
                    // 이 버튼은 데이터를 바꾸지 않는다(DryRun: 대상 건수/잠금/합계 확인). 실제 반영은 점검 결과 카드의 [수정 실행].
                    let wbRules = this._normalizeWriteBackRules(action.params);
                    if (wbRules.length === 0) return null;
                    return { label: t.actionWriteBackCheck || '수정 점검' };
                }
                default:
                    return null;
            }
        }

        /** 규칙 기반 Write-Back 파라미터 정규화 — LLM 변형(단일 규칙/rules 배열, fieldName/field, value/values)을 흡수해
         *  OlapGrid.CalculateWriteBackByRule 규격 [{Field, Conditions:[{Name,Operator,Values}], Operation, Value, Type, RuleId}] 로 맞춘다. */
        private _normalizeWriteBackRules(params: any): any[] {
            if (!params) return [];
            let raw: any[] = Array.isArray(params.rules) ? params.rules : (Array.isArray(params) ? params : [params]);
            let out: any[] = [];
            for (let i = 0; i < raw.length; i++) {
                let r = raw[i];
                if (!r) continue;
                let field = r.Field || r.field || r.fieldName || r.targetField || '';
                let condsRaw: any[] = r.Conditions || r.conditions || r.filters || [];
                let conds: any[] = [];
                for (let c = 0; c < condsRaw.length; c++) {
                    let cd = condsRaw[c];
                    if (!cd) continue;
                    let name = cd.Name || cd.name || cd.fieldName || cd.field || '';
                    let vals: any = (cd.Values !== undefined) ? cd.Values : ((cd.values !== undefined) ? cd.values : cd.value);
                    if (!name || vals === undefined || vals === null) continue;
                    let arr: any[] = Array.isArray(vals) ? vals : [vals];
                    let strs: string[] = [];
                    for (let v = 0; v < arr.length; v++) {
                        if (arr[v] === null || arr[v] === undefined) continue;
                        strs.push(String(arr[v]));
                    }
                    if (strs.length === 0) continue;
                    // 연산자: 값 목록(In/NotIn)과 숫자 비교(>, >=, <, <=, Between — 숫자 컬럼, 행 단위)를 모두 서버 규약으로 정규화
                    let opRaw2 = String(cd.Operator || cd.operator || 'In').trim().toLowerCase();
                    let op: string;
                    if (opRaw2 === 'notin' || opRaw2 === 'not in' || opRaw2 === '<>' || opRaw2 === '!=' || opRaw2 === 'not') op = 'NotIn';
                    else if (opRaw2 === '>' || opRaw2 === 'gt') op = '>';
                    else if (opRaw2 === '>=' || opRaw2 === 'ge') op = '>=';
                    else if (opRaw2 === '<' || opRaw2 === 'lt') op = '<';
                    else if (opRaw2 === '<=' || opRaw2 === 'le') op = '<=';
                    else if (opRaw2 === 'between') op = 'Between';
                    else op = 'In';
                    conds.push({ Name: this._resolveFieldName(name), Operator: op, Values: strs });
                }
                if (!field) continue;
                // action: 'set'|'add'|'multiply' 는 값 변경(Type 0), 'lock'|'unlock' 은 잠금/해제(Type 1/2 — 값 불필요).
                // LLM 은 operation 에 lock/unlock 을 넣기도 하므로 둘 다 받는다.
                let actRaw = String(r.Action || r.action || r.Operation || r.operation || 'set').trim().toLowerCase();
                let type = (typeof r.Type === 'number') ? r.Type : ((typeof r.type === 'number') ? r.type : 0);
                if (actRaw === 'lock' || actRaw === 'freeze') type = 1;
                else if (actRaw === 'unlock' || actRaw === 'release') type = 2;
                let opRaw = String(r.Operation || r.operation || actRaw || 'set').toLowerCase();
                let op = (opRaw === 'add' || opRaw === 'plus' || opRaw === 'increase') ? 'add'
                       : ((opRaw === 'multiply' || opRaw === 'mul' || opRaw === 'ratio' || opRaw === 'scale') ? 'multiply' : 'set');
                // valueField: After 를 상수 대신 "매칭 레코드의 이 필드 합계 × value(없으면 1)"로 — "생산량을 수요량에 맞춰", "계획을 실적의 110%로"
                let valueFieldRaw = r.ValueField || r.valueField || r.fromField || r.referenceField || r.sourceField || '';
                let valueField = valueFieldRaw ? this._resolveFieldName(String(valueFieldRaw)) : '';
                let val = Number((r.Value !== undefined) ? r.Value : r.value);
                if (type === 0 && isNaN(val) && !valueField) continue;   // 값 변경인데 값도 기준 필드도 없으면 규칙 무효
                if (isNaN(val) && type !== 0) val = 0;                   // 잠금/해제는 값 불필요
                // 기준 필드 규칙의 배수는 채우지 않는다(undefined 로 보냄 → 서버가 1로 해석).
                // 여기서 1을 채워 보내면, ValueField 를 모르는 구버전 프레임워크가 그 키를 떨어뜨렸을 때 "set 1" 이 되어 데이터를 1로 덮어쓴다.
                // (2026-09-19 실측: RTF 를 BUCKET 별로 1 로 만드는 요청이 서버까지 갔음 — 서버 NumberFormatException 으로 우연히 중단)
                let baseId = String((r.RuleId !== undefined) ? r.RuleId : ((r.ruleId !== undefined) ? r.ruleId : i));
                let resolvedField = this._resolveFieldName(field);

                // splitBy: "각 항목별로 동일하게 X" — 그 필드의 값마다 규칙을 1건씩 전개한다.
                // (규칙 1건의 set 은 매칭 레코드 '전체 합계'를 X 로 만들므로, 항목별 X 는 항목 수만큼의 규칙이어야 한다)
                //  - 조건에 그 필드의 값 목록이 있으면 여기서 전개(값이 명시된 경우),
                //  - 없으면 SplitBy 를 그대로 서버로 보내 서버가 사전(distinct 값)으로 전개한다 (값 2,000개를 LLM 이 나열할 필요 없음).
                let splitBy = r.SplitBy || r.splitBy || r.perMember || r.perValue || '';
                let splitName = splitBy ? this._resolveFieldName(String(splitBy)) : '';
                let splitIdx = -1;
                if (splitName) {
                    for (let c = 0; c < conds.length; c++) {
                        if (conds[c].Name === splitName && conds[c].Operator === 'In' && conds[c].Values.length > 1) { splitIdx = c; break; }
                    }
                }
                if (splitIdx >= 0) {
                    let splitCond = conds[splitIdx];
                    for (let v = 0; v < splitCond.Values.length; v++) {
                        let cloned: any[] = [];
                        for (let c = 0; c < conds.length; c++) {
                            cloned.push(c === splitIdx
                                ? { Name: splitCond.Name, Operator: 'In', Values: [splitCond.Values[v]] }
                                : { Name: conds[c].Name, Operator: conds[c].Operator, Values: conds[c].Values.slice() });
                        }
                        out.push({ Field: resolvedField, Conditions: cloned, ValueField: valueField || undefined, Operation: op, Value: val, Type: type, RuleId: baseId + '.' + v });
                    }
                    continue;
                }
                let serverSplit = '';
                if (splitName) {
                    // 값 1개짜리 조건이면 전개할 게 없다 → 그 조건만 남기고 SplitBy 는 버린다
                    let single = false;
                    for (let c = 0; c < conds.length; c++) { if (conds[c].Name === splitName) { single = true; break; } }
                    if (!single) serverSplit = splitName;
                }
                out.push({ Field: resolvedField, Conditions: conds, SplitBy: serverSplit || undefined, ValueField: valueField || undefined, Operation: op, Value: val, Type: type, RuleId: baseId });
            }
            return out;
        }

        private _fmtNum(v: any): string {
            let n = Number(v);
            if (isNaN(n)) return String(v);
            return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
        }

        /** 연산의 의미를 값 컬럼 헤더로 — "DEMAND 합계 → 274,906.67" / "SALE_PLAN 합계 ×1.1" / "합계 +300" */
        private _writeBackValueHeader(rule: any, fieldCaption: string): string {
            if (rule.Type === 1) return fieldCaption + ' 잠금';
            if (rule.Type === 2) return fieldCaption + ' 잠금 해제';
            if (rule.ValueField) {
                let refCap = this._captionOf(rule.ValueField);
                let factor = (!isNaN(Number(rule.Value)) && Number(rule.Value) !== 1) ? ' ×' + this._fmtNum(rule.Value) : '';
                if (rule.Operation === 'add') return fieldCaption + ' 합계 + ' + refCap + ' 합계' + factor;
                return fieldCaption + ' 합계 → ' + refCap + ' 합계' + factor;
            }
            if (rule.Operation === 'add') return fieldCaption + ' 합계 ' + (rule.Value >= 0 ? '+' : '') + this._fmtNum(rule.Value);
            // 곱하기는 합계가 아니라 레코드 값마다 적용된다 (OLAP 서버 2026-11-19 — 점검 결과의 PerRecord 로 확인해 비고에 표시)
            if (rule.Operation === 'multiply') return fieldCaption + ' ×' + this._fmtNum(rule.Value);
            return fieldCaption + ' 합계 → 설정값';
        }

        /** 필드 키 → 캡션 (활성 OlapGrid 기준, 없으면 키 그대로) */
        private _captionOf(name: string): string {
            try {
                let ctl = this.gridCtl;
                let f = (ctl && ctl.getField) ? ctl.getField(name) : null;
                return (f && this._shownCaption(f)) || name;
            } catch (e: any) { return name; }
        }

        /**
         * 실행 내용 표 — 규칙(전개 후)마다 한 행. 조건 필드는 각각 컬럼으로, 마지막 컬럼은 대상 값.
         * 같은 조건 행은 합치고, 행이 많으면 접어 두고 [모두 보기]로 편다. innerHTML 없이 DOM 으로만 만든다.
         */
        private _renderWriteBackRuleTable(ctl: any, rules: any[]): HTMLElement {
            let self = this;
            let MAX_ROWS = 8;
            let box = document.createElement('div');
            box.style.cssText = 'flex:1 1 100%;border:1px solid #DADADE;border-radius:8px;background:#F9F9FB;padding:8px 10px;margin-bottom:2px;font-size:0.82em;';

            let title = document.createElement('div');
            title.style.cssText = 'font-weight:600;color:#48484A;margin-bottom:6px;';
            title.textContent = (this._t.writeBackPlanTitle || '수정 내용') + ' — ' + (this._t.writeBackPlanSub || '값 지정과 더하기는 조건에 맞는 레코드의 합계를 아래 값으로 맞춥니다 (필드에 설정된 배분 방식으로 하위 레코드에 나눠집니다). 곱하기(×)는 레코드 값마다 적용합니다. [수정 점검]은 대상과 합계만 확인하며 데이터를 바꾸지 않습니다.');
            box.appendChild(title);

            // 조건 필드 목록(등장 순) + 필드 캡션
            let condFields: string[] = [];
            let capOf = function (name: string): string {
                try { let f = ctl && ctl.getField ? ctl.getField(name) : null; return (f && self._shownCaption(f)) || name; } catch (e: any) { return name; }
            };
            for (let i = 0; i < rules.length; i++) {
                for (let c = 0; c < rules[i].Conditions.length; c++) {
                    let n = rules[i].Conditions[c].Name;
                    if (condFields.indexOf(n) < 0) condFields.push(n);
                }
                if (rules[i].SplitBy && condFields.indexOf(rules[i].SplitBy) < 0) condFields.push(rules[i].SplitBy);
            }
            if (condFields.length === 0) condFields.push('__ALL__'); //조건 없음 = 전체 레코드
            let sameField = true;
            for (let i = 1; i < rules.length; i++) { if (rules[i].Field !== rules[0].Field || rules[i].Operation !== rules[0].Operation || rules[i].Type !== rules[0].Type || (rules[i].ValueField || '') !== (rules[0].ValueField || '')) { sameField = false; break; } }
            let valueHeader = sameField ? this._writeBackValueHeader(rules[0], capOf(rules[0].Field)) : '대상 / 값';

            let table = document.createElement('table');
            table.style.cssText = 'border-collapse:collapse;width:100%;background:#fff;';
            let thead = document.createElement('thead');
            let hr = document.createElement('tr');
            let mkTh = function (text: string, right?: boolean): HTMLTableCellElement {
                let th = document.createElement('th');
                th.style.cssText = 'border:1px solid #DADADE;padding:4px 8px;background:#F3F3F7;font-weight:600;text-align:center;white-space:nowrap;';   // 헤더는 항상 가운데 (2026-10-28)
                th.textContent = text; return th;
            };
            for (let f = 0; f < condFields.length; f++) hr.appendChild(mkTh(condFields[f] === '__ALL__' ? '대상' : capOf(condFields[f])));
            hr.appendChild(mkTh(valueHeader, true));
            thead.appendChild(hr);
            table.appendChild(thead);

            let tbody = document.createElement('tbody');
            let rowsMade = 0;
            let hiddenRows: HTMLTableRowElement[] = [];
            let seen: any = {};
            for (let i = 0; i < rules.length; i++) {
                let r = rules[i];
                let cells: string[] = [];
                for (let f = 0; f < condFields.length; f++) {
                    let txt = '';
                    if (condFields[f] === '__ALL__') { cells.push('전체 레코드'); continue; }
                    for (let c = 0; c < r.Conditions.length; c++) {
                        if (r.Conditions[c].Name === condFields[f]) {
                            let vals: string[] = r.Conditions[c].Values;
                            let cop: string = r.Conditions[c].Operator;
                            let shown = vals.length > 3 ? vals.slice(0, 3).join(', ') + ' 외 ' + (vals.length - 3) : vals.join(', ');
                            if (cop === 'NotIn') txt = '≠ ' + shown;
                            else if (cop === 'Between') txt = vals[0] + ' ~ ' + (vals[1] !== undefined ? vals[1] : '');
                            else if (cop === 'In') txt = shown;
                            else txt = cop + ' ' + vals[0];
                            break;
                        }
                    }
                    if (!txt && r.SplitBy === condFields[f]) txt = '각 값마다 (점검 시 전개)';
                    cells.push(txt || '(전체)');
                }
                let valTxt: string;
                if (r.Type === 1 || r.Type === 2) valTxt = r.Type === 1 ? '잠금' : '해제';
                else if (r.ValueField) valTxt = (sameField ? '' : this._writeBackValueHeader(r, capOf(r.Field)) + ': ') + '기준 ' + capOf(r.ValueField) + ((!isNaN(Number(r.Value)) && Number(r.Value) !== 1) ? ' ×' + this._fmtNum(r.Value) : '') + ' (점검 시 산출)';
                else if (sameField) valTxt = (r.Operation === 'set') ? this._fmtNum(r.Value) : (r.Operation === 'add' ? (r.Value >= 0 ? '+' : '') + this._fmtNum(r.Value) : '×' + this._fmtNum(r.Value));
                else valTxt = this._writeBackValueHeader(r, capOf(r.Field)).replace(' → 설정값', ' → ' + this._fmtNum(r.Value));
                let key = cells.join('') + '' + valTxt;
                if (seen[key]) continue; //같은 조건·값 행은 한 번만
                seen[key] = true;

                let tr = document.createElement('tr');
                for (let c = 0; c < cells.length; c++) {
                    let td = document.createElement('td');
                    td.style.cssText = 'border:1px solid #DADADE;padding:3px 8px;';
                    td.textContent = cells[c];
                    tr.appendChild(td);
                }
                let tdv = document.createElement('td');
                tdv.style.cssText = 'border:1px solid #DADADE;padding:3px 8px;text-align:right;font-variant-numeric:tabular-nums;';
                tdv.textContent = valTxt;
                tr.appendChild(tdv);
                rowsMade++;
                if (rowsMade > MAX_ROWS) { tr.style.display = 'none'; hiddenRows.push(tr); }
                tbody.appendChild(tr);
            }
            table.appendChild(tbody);
            { let tw = document.createElement('div'); tw.style.cssText = 'overflow-x:auto;max-width:100%;'; tw.appendChild(table); box.appendChild(tw); }   // 넓으면 표만 가로 스크롤 (2026-10-26)

            let foot = document.createElement('div');
            foot.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-top:5px;color:#737377;';
            let cnt = document.createElement('span');
            cnt.textContent = '규칙 ' + rowsMade + '건';
            foot.appendChild(cnt);
            if (hiddenRows.length > 0) {
                let more = document.createElement('a');
                more.style.cssText = 'cursor:pointer;color:#18181B;text-decoration:underline;';
                more.textContent = '… 외 ' + hiddenRows.length + '건 모두 보기';
                more.addEventListener('click', function () {
                    for (let i = 0; i < hiddenRows.length; i++) hiddenRows[i].style.display = '';
                    more.style.display = 'none';
                    self._scrollToBottom();
                });
                foot.appendChild(more);
            }
            box.appendChild(foot);
            return box;
        }

        /**
         * 규칙 기반 Write-Back 실행 — 1단계 DryRun(미리보기) → 사용자 [적용] → 2단계 실제 반영.
         * 서버가 조건으로 대상 Row를 고르고 필드의 EditMethod(균등/가중치…) 배분으로 반영하므로,
         * 마우스로 셀을 고쳤을 때와 같은 결과가 된다. 미리보기 숫자와 적용 결과는 같은 매칭 로직에서 나온다.
         */
        private _runWriteBackByRule(ctl: any, rules: any[]): void {
            let self = this;
            if (!ctl || ctl.Type !== 'OlapGrid') {
                this.appendMessage("system", this._t.writeBackOlapOnly || "데이터 수정(Write-Back)은 OlapGrid에서만 지원됩니다.");
                return;
            }
            if (!ctl.Options || ctl.Options.EnableWriteBack !== true) {
                this.appendMessage("system", this._t.writeBackDisabled || "이 그리드는 Write-Back(데이터 수정)이 활성화되어 있지 않습니다.");
                return;
            }
            if (typeof ctl.CalculateWriteBackByRule !== 'function') {
                this.appendMessage("system", "이 버전의 OlapGrid는 규칙 기반 Write-Back(CalculateWriteBackByRule)을 지원하지 않습니다.");
                return;
            }
            if (!rules || rules.length === 0) {
                this.appendMessage("system", "수정 규칙이 없습니다. (대상 필드·조건·값이 필요합니다)");
                return;
            }
            // 프레임워크 규칙 프로토콜 버전 — SplitBy/ValueField 를 모르는 구버전 OlapGrid 는 그 키를 서버에 전달하지 않아
            // "각 값마다"가 "합쳐서"로, "기준 필드"가 "set 1/0"으로 바뀌어 데이터를 잘못 덮어쓴다. 필요한 기능이면 여기서 막는다.
            let needV2 = false;
            for (let i = 0; i < rules.length; i++) { if (rules[i].SplitBy || rules[i].ValueField) { needV2 = true; break; } }
            let fwVer = Number(ctl.WriteBackRuleVersion) || 1;
            if (needV2 && fwVer < 2) {
                this.appendMessage("system", "이 화면의 프레임워크(OlapGrid) 버전이 낮아 항목별 전개(splitBy)·기준 필드(valueField) 규칙을 안전하게 실행할 수 없습니다. 프레임워크(2.Sources) 배포 후 다시 시도하세요.");
                return;
            }
            //편집 가능 필드 사전 검증 — 서버도 거부하지만 왕복 전에 알려준다
            for (let i = 0; i < rules.length; i++) {
                let fld: any = ctl.getField(rules[i].Field);
                if (!fld) {
                    this.appendMessage("system", "필드를 찾을 수 없습니다: " + rules[i].Field);
                    return;
                }
                if (rules[i].Type === 0 && !(fld.EditMethod > 0)) {
                    this.appendMessage("system", "[" + (this._shownCaption(fld) || rules[i].Field) + "] 필드는 수정 가능(EditMethod) 설정이 없어 변경할 수 없습니다.");
                    return;
                }
            }

            this.appendMessage("system", (this._t.writeBackPreviewing || "수정 대상을 점검하는 중입니다... (데이터는 변경되지 않습니다)") );
            let started = ctl.CalculateWriteBackByRule(rules, { DryRun: true }, function (res: any) {
                if (!res || res.Success !== true) {
                    self.appendMessage("system", (self._t.writeBackPreviewFailed || "미리보기 실패") + (res && res.Message ? ": " + res.Message : ""));
                    return;
                }
                self._renderWriteBackPreview(ctl, rules, res.Results || []);
            });
            if (!started) {
                this.appendMessage("system", this._t.writeBackBusy || "다른 Write-Back 계산이 진행 중입니다. 잠시 후 다시 시도하세요.");
            }
        }

        /** DryRun 결과 카드 — 규칙별 대상/잠금/현재→변경 표 + [적용]/[취소]. 적용 가능한 규칙이 없으면 버튼 없음. */
        private _renderWriteBackPreview(ctl: any, rules: any[], results: any[]): void {
            let self = this;
            let byId: any = {};
            for (let i = 0; i < results.length; i++) { byId[String(results[i].RuleId)] = results[i]; }

            // 행은 서버 결과(Results) 기준 — SplitBy 를 서버가 전개한 경우 클라이언트 규칙 1건이 결과 N건이 된다.
            // 결과 RuleId 는 "원본RuleId" 또는 "원본RuleId.n" 이므로 앞부분으로 원본 규칙을 찾는다.
            // 실행 시에는 원본 규칙을 그대로 다시 보낸다(서버가 같은 방식으로 재전개 — 점검과 같은 매칭).
            let ruleById: any = {};
            for (let i = 0; i < rules.length; i++) { ruleById[String(rules[i].RuleId)] = rules[i]; }
            let findRule = function (rid: string): any {
                if (ruleById[rid]) return ruleById[rid];
                let dot = rid.lastIndexOf('.');
                while (dot > 0) { let base = rid.substring(0, dot); if (ruleById[base]) return ruleById[base]; dot = base.lastIndexOf('.'); }
                return null;
            };
            let applicableIds: any = {};
            let applicable: any[] = [];
            let okCount = 0;
            let totalMatched = 0, totalLocked = 0, sumBefore = 0, sumAfter = 0, rejected = 0;
            let rows: Array<{ cond: string, matched: string, locked: string, before: string, after: string, status: string, ok: boolean }> = [];
            let list: any[] = results.length > 0 ? results : [];
            for (let i = 0; i < list.length; i++) {
                let rs = list[i];
                let r = findRule(String(rs.RuleId));
                let type = (rs.Type !== undefined && rs.Type !== null) ? Number(rs.Type) : (r ? r.Type : 0);
                let cond = rs.Cond || '전체 레코드';
                if (rs.Message) {
                    rejected++;
                    rows.push({ cond: cond, matched: String(rs.Matched), locked: String(rs.Locked), before: this._fmtNum(rs.Before), after: '-', status: rs.Message, ok: false });
                    continue;
                }
                okCount++;
                totalMatched += rs.Matched; totalLocked += rs.Locked; sumBefore += Number(rs.Before) || 0; sumAfter += Number(rs.After) || 0;
                // 잠금/해제 규칙: '잠금' 열은 현재 잠긴 건수. 잠금이면 나머지가 새로 잠기고, 해제면 그 수만큼 풀린다(수식 잠금은 제외).
                let lockNote = '';
                if (type === 1) lockNote = rs.Locked > 0 ? '이미 잠김 ' + this._fmtNum(rs.Locked) + '건 제외' : '';
                else if (type === 2) lockNote = rs.Locked === 0 ? '잠긴 레코드 없음' : '';
                // 서버가 합계를 배분하지 않고 레코드 값마다 연산했다 (곱하기 등) — 변경 합계는 그 결과의 합
                else if (rs.PerRecord === true) lockNote = '레코드 값마다 적용';
                rows.push({
                    cond: cond, matched: String(rs.Matched), locked: rs.Locked > 0 ? String(rs.Locked) : '-',
                    before: (type === 0) ? this._fmtNum(rs.Before) : '-', after: (type === 0) ? this._fmtNum(rs.After) : (type === 1 ? '잠금' : '해제'),
                    status: lockNote, ok: true
                });
                if (r && !applicableIds[String(r.RuleId)]) { applicableIds[String(r.RuleId)] = true; applicable.push(r); }
            }
            if (list.length === 0) {
                rows.push({ cond: '-', matched: '-', locked: '-', before: '-', after: '-', status: '서버 결과 없음', ok: false });
            }

            let allLockRules = rules.length > 0;
            for (let i = 0; i < rules.length; i++) { if (rules[i].Type === 0) { allLockRules = false; break; } }
            let head = applicable.length > 0
                ? (allLockRules
                    ? (this._t.writeBackLockPreviewTitle || "점검 결과 — 아직 잠금 상태는 바뀌지 않았습니다. 내용을 확인한 뒤 [수정 실행]을 누르면 반영됩니다.")
                    : (this._t.writeBackPreviewTitle || "점검 결과 — 아직 데이터는 바뀌지 않았습니다. 내용을 확인한 뒤 [수정 실행]을 누르면 반영됩니다."))
                : (this._t.writeBackNothing || "점검 결과 — 실행할 수 있는 수정 규칙이 없습니다.");
            let summary = ' 규칙 ' + this._fmtNum(okCount) + '건, 대상 ' + this._fmtNum(totalMatched) + '건' + (totalLocked > 0 ? ' (잠금 ' + this._fmtNum(totalLocked) + '건 제외)' : '')
                + (okCount > 0 && rules[0].Type === 0 ? ', 합계 ' + this._fmtNum(sumBefore) + ' → ' + this._fmtNum(sumAfter) : '')
                + (rejected > 0 ? ', 거부 ' + rejected + '건' : '');
            this.appendMessage("system", head + summary);
            if (!this.messagesEl) return;

            let sysMsgs = this.messagesEl.querySelectorAll('.chat-msg-system');
            let wrapper = sysMsgs.length > 0 ? sysMsgs[sysMsgs.length - 1] as HTMLElement : null;
            if (!wrapper) return;

            // 미리보기 표 — 조건 | 대상 | 잠금 | 현재 합계 | 변경 합계 | 비고
            let MAX_ROWS = 8;
            let pv = document.createElement('div');
            pv.style.cssText = 'border:1px solid #DADADE;border-radius:8px;background:#F9F9FB;padding:8px 10px;margin-top:6px;font-size:0.82em;font-style:normal;color:#48484A;';
            let table = document.createElement('table');
            table.style.cssText = 'border-collapse:collapse;width:100%;background:#fff;';
            let mkCell = function (tag: string, text: string, right?: boolean, extra?: string): HTMLElement {
                let el = document.createElement(tag);
                el.style.cssText = 'border:1px solid #DADADE;padding:3px 8px;text-align:' + (tag === 'th' ? 'center' : (right ? 'right' : 'left')) + ';' + (tag === 'th' ? 'background:#F3F3F7;font-weight:600;white-space:nowrap;' : '') + (extra || '');   // 헤더는 항상 가운데 (2026-10-28)
                el.textContent = text; return el;
            };
            let thead = document.createElement('thead'); let hr = document.createElement('tr');
            hr.appendChild(mkCell('th', '조건')); hr.appendChild(mkCell('th', '대상', true)); hr.appendChild(mkCell('th', '잠금', true));
            hr.appendChild(mkCell('th', '현재 합계', true)); hr.appendChild(mkCell('th', '변경 합계', true)); hr.appendChild(mkCell('th', '비고'));
            thead.appendChild(hr); table.appendChild(thead);
            let tbody = document.createElement('tbody');
            let hidden: HTMLTableRowElement[] = [];
            for (let i = 0; i < rows.length; i++) {
                let tr = document.createElement('tr');
                let dim = rows[i].ok ? '' : 'color:#9ca3af;';
                tr.appendChild(mkCell('td', rows[i].cond, false, dim));
                tr.appendChild(mkCell('td', rows[i].matched, true, dim + 'font-variant-numeric:tabular-nums;'));
                tr.appendChild(mkCell('td', rows[i].locked, true, dim + 'font-variant-numeric:tabular-nums;'));
                tr.appendChild(mkCell('td', rows[i].before, true, dim + 'font-variant-numeric:tabular-nums;'));
                tr.appendChild(mkCell('td', rows[i].after, true, dim + 'font-variant-numeric:tabular-nums;font-weight:600;'));
                tr.appendChild(mkCell('td', rows[i].status, false, rows[i].ok ? '' : 'color:#dc2626;'));
                if (i >= MAX_ROWS) { tr.style.display = 'none'; hidden.push(tr); }
                tbody.appendChild(tr);
            }
            table.appendChild(tbody);
            { let tw = document.createElement('div'); tw.style.cssText = 'overflow-x:auto;max-width:100%;'; tw.appendChild(table); pv.appendChild(tw); }   // 넓으면 표만 가로 스크롤 (2026-10-26)
            if (hidden.length > 0) {
                let more = document.createElement('a');
                more.style.cssText = 'display:inline-block;margin-top:5px;cursor:pointer;color:#18181B;text-decoration:underline;';
                more.textContent = '… 외 ' + hidden.length + '건 모두 보기';
                more.addEventListener('click', function () {
                    for (let i = 0; i < hidden.length; i++) hidden[i].style.display = '';
                    more.style.display = 'none';
                    self._scrollToBottom();
                });
                pv.appendChild(more);
            }
            wrapper.appendChild(pv);
            if (applicable.length === 0) { this._scrollToBottom(); return; }

            let box = document.createElement('div');
            box.style.cssText = 'display:flex;gap:6px;margin-top:6px;';
            // 버튼은 [수정 실행] 하나. (점검(DryRun)은 서버 상태를 바꾸지 않으므로 '취소'할 대상이 없다 — 안 누르면 그만이다.)
            let applyBtn = document.createElement('button');
            applyBtn.style.cssText = 'padding:4px 10px;border:1px solid #18181B;border-radius:6px;background:#18181B;color:#fff;font-size:0.82em;font-weight:500;cursor:pointer;';
            applyBtn.textContent = (this._t.writeBackApply || '수정 실행') + ' (' + this._fmtNum(okCount) + ')';
            let disable = function () {
                applyBtn.disabled = true;
                applyBtn.style.opacity = '0.5';
                applyBtn.style.cursor = 'default';
            };
            applyBtn.addEventListener('click', function () {
                disable();
                self.appendMessage("system", self._t.writeBackApplying || "데이터를 수정하는 중입니다...");
                let started = ctl.CalculateWriteBackByRule(applicable, { DryRun: false }, function (res: any) {
                    if (!res || res.Success !== true) {
                        self.appendMessage("system", (self._t.writeBackFailed || "데이터 수정 실패") + (res && res.Message ? ": " + res.Message : ""));
                        return;
                    }
                    let okCnt = 0, failCnt = 0, rowsDone = 0, lockedSkipped = 0, lockRules = 0, unlockRules = 0;
                    let fails: string[] = [];
                    let rr: any[] = res.Results || [];
                    for (let i = 0; i < rr.length; i++) {
                        let t = Number(rr[i].Type) || 0;
                        if (rr[i].Applied === true) {
                            okCnt++; rowsDone += Number(rr[i].Matched) || 0;
                            if (t === 1) lockRules++; else if (t === 2) unlockRules++; else lockedSkipped += Number(rr[i].Locked) || 0;
                        } else { failCnt++; if (fails.length < 5) fails.push('✗ ' + (rr[i].Cond || rr[i].Field) + ' — ' + (rr[i].Message || '미반영')); }
                    }
                    if (failCnt > fails.length) fails.push('… 외 ' + (failCnt - fails.length) + '건');
                    let isLockOnly = (okCnt > 0 && okCnt === lockRules + unlockRules);
                    let headTxt = isLockOnly
                        ? ((lockRules > 0 ? "잠금" : "") + (lockRules > 0 && unlockRules > 0 ? "/" : "") + (unlockRules > 0 ? "잠금 해제" : "")) + " 완료: 규칙 " + self._fmtNum(okCnt) + "건 (레코드 " + self._fmtNum(rowsDone) + "건)"
                        : "수정 완료: 규칙 " + self._fmtNum(okCnt) + "건 반영 (레코드 " + self._fmtNum(rowsDone) + "건" + (lockedSkipped > 0 ? ", 잠금 " + self._fmtNum(lockedSkipped) + "건 제외" : "") + ")";
                    let tail = isLockOnly
                        ? (self._t.writeBackLockApplied || "잠긴 레코드는 이후 데이터 수정(배분)에서 제외됩니다. 잠금 상태는 이 조회 캐시에 유지됩니다.")
                        : (self._t.writeBackApplied || "피벗을 갱신했습니다. DB 최종 저장은 화면의 저장 기능으로 진행됩니다.");
                    self.appendMessage("system", headTxt
                        + (failCnt > 0 ? ", 미반영 " + self._fmtNum(failCnt) + "건\n" + fails.join("\n") : "") + "\n" + tail);
                });
                if (!started) {
                    self.appendMessage("system", self._t.writeBackBusy || "다른 Write-Back 계산이 진행 중입니다. 잠시 후 다시 시도하세요.");
                }
            });
            box.appendChild(applyBtn);
            wrapper.appendChild(box);
            this._scrollToBottom();
        }

        /**
         * 화면에 보이는 캡션 — 다국어 코드(LanguageCode)가 걸린 필드·컬럼은 번역된 글자, 아니면 원래 Caption.
         * 서버가 만드는 데이터 헤더([Data Schema])와 화면 머리글은 번역된 글자를 쓰므로, 모델이 아는 이름은 이쪽이다.
         * 원래 Caption 만 보면 다국어 필드를 이름으로 찾지 못한다 (2026-11-19: Write-Back 조건의 주차 필드가 캡션 그대로 서버로 가 대상 0건).
         *  - OlapGrid 필드: DisplayName (프레임워크가 화면·서버 명령에 쓰는 값 — 조회 모드에서만 번역된다)
         *  - DataGrid 계열 컬럼: AUD.GetLanguage(LanguageCode) (머리글·내보내기와 같은 규칙)
         */
        private _shownCaption(fld: any): string {
            if (!fld) return '';
            let cap: string = (fld.Caption === undefined || fld.Caption === null) ? '' : String(fld.Caption);
            try {
                if (!fld.LanguageCode) return cap;
                if (typeof fld.DisplayName === 'string' && fld.DisplayName) return fld.DisplayName;
                if (AUD && typeof AUD.GetLanguage === 'function') {
                    let t: any = AUD.GetLanguage(String(fld.LanguageCode), undefined);
                    if (t !== undefined && t !== null && String(t) !== '') return String(t);
                }
            } catch (e: any) { }
            return cap;
        }

        /** 비교용 키 — 앞뒤 공백 제거 + 소문자. LLM 이 캡션을 " 매출액 " / "sales_amt" 처럼 흔들어 보내도 맞춘다 */
        private _fieldKey(s: any): string {
            return (s === undefined || s === null) ? '' : String(s).trim().toLowerCase();
        }

        /** DataGrid/GroupGrid/TreeGrid 컬럼 찾기 — Name 정확 일치 → Caption 정확 일치 → Name/Caption 공백·대소문자 무시 순.
         *  LLM 은 보통 필드 키가 아니라 화면 캡션만 알고 있으므로 Name 으로만 찾으면 놓친다 (2026-10-26 사용자 지적).
         *  프레임워크에는 GetField(name|index) 와 GetFieldByCaption 만 있고 캡션 기준의 느슨한 조회는 없어 여기서 만든다. */
        private _findGridColumn(ctl: any, nameOrCaption: string): any {
            if (!ctl || !nameOrCaption) return null;
            try {
                if (typeof ctl.GetField === 'function') {
                    let byName = ctl.GetField(nameOrCaption);
                    if (byName) return byName;
                }
                if (typeof ctl.GetFieldByCaption === 'function') {
                    let byCaption = ctl.GetFieldByCaption(nameOrCaption);
                    if (byCaption) return byCaption;
                }
                let key = this._fieldKey(nameOrCaption);
                if (!key || typeof ctl.GetColumnCount !== 'function') return null;
                for (let c = 0, c2 = ctl.GetColumnCount(); c < c2; c++) {
                    let fld = ctl.GetField(c);
                    if (!fld) continue;
                    if (this._fieldKey(fld.Name) === key || this._fieldKey(fld.Caption) === key) return fld;
                }
                // 다국어 컬럼 — 화면·데이터 헤더에 보이는 번역된 캡션으로 한 번 더 (원래 Caption 과 다르다)
                for (let c = 0, c2 = ctl.GetColumnCount(); c < c2; c++) {
                    let fld = ctl.GetField(c);
                    if (fld && this._fieldKey(this._shownCaption(fld)) === key) return fld;
                }
            } catch (e: any) { }
            return null;
        }

        /** Caption(표시명) → 실제 필드명 변환. 정확 일치가 없으면 공백·대소문자를 무시해 다시 찾고, 그래도 없으면 원본을 돌려준다 */
        private _resolveFieldName(caption: string): string {
            if (!caption || !this.gridCtl) return caption;
            let ctl = this.gridCtl;
            try {
                if (ctl.Type === 'OlapGrid') {
                    let fields = ctl.getFields();
                    if (fields) {
                        for (let i = 0; i < fields.length; i++) {
                            if (fields[i].Caption === caption || fields[i].Name === caption) {
                                return fields[i].Name;
                            }
                        }
                        let key = this._fieldKey(caption);
                        for (let i = 0; i < fields.length; i++) {
                            if (this._fieldKey(fields[i].Name) === key || this._fieldKey(fields[i].Caption) === key) {
                                return fields[i].Name;
                            }
                        }
                        // 다국어 필드 — 화면·데이터 헤더에 보이는 번역된 캡션으로 한 번 더. 원래 Caption 이 같은 다른 필드가 먼저 잡히도록 맨 뒤에 둔다
                        for (let i = 0; i < fields.length; i++) {
                            if (this._fieldKey(this._shownCaption(fields[i])) === key) {
                                return fields[i].Name;
                            }
                        }
                    }
                } else {
                    // DataGrid/GroupGrid/TreeGrid
                    let col = this._findGridColumn(ctl, caption);
                    if (col && col.Name) return col.Name;
                }
            } catch (e: any) { }
            return caption; // 못 찾으면 원본 반환
        }

        /** 액션 실행 */
        private _executeAction(action: any): void {
            if (!this._matrix) return;
            // 차트 단독 등록 케이스 허용: 그리드와 차트 중 하나라도 있어야 진입.
            // 차트 전용 액션(changeChartType 등) 은 그리드 없이도 동작하며 chartCtl 만 참조.
            if (!this.gridCtl && !this.chartCtl) return;
            let ctl = this.gridCtl;
            // LLM이 params 대신 다른 키(filter, sort 등)로 보낼 수 있으므로 fallback
            let params = action.params || action[action.type] || action.filter || action.sort || {};
            let _this = this;
            // fieldName이 Caption일 수 있으므로 실제 필드명으로 변환
            if (params.fieldName) {
                params.fieldName = this._resolveFieldName(params.fieldName);
            }
            if (params.fieldNames) {
                for (let i = 0; i < params.fieldNames.length; i++) {
                    params.fieldNames[i] = this._resolveFieldName(params.fieldNames[i]);
                }
            }
 
            try {
                switch (action.type) {
                    case 'filter':
                        // filters 배열 또는 단일 필터 호환
                        let filters = params.filters || [params];
                        // DataGrid: 컬럼당 한 번만 기존 조건을 비운다 — 같은 컬럼의 두 번째 조건(>=100 AND <=200 범위)은 누적해야 한다.
                        // 항목마다 비우면 두 번째가 첫 번째를 지워 마지막 조건만 남았다 (2026-10-26).
                        let clearedCols: { [name: string]: boolean } = {};
                        // OlapGrid measure 필터는 필드당 setMeasureFilter 한 번(조건 2개까지)으로 적용하므로 모아 두었다가 루프 뒤에 건다.
                        let olapMeasure: { [name: string]: { op: string; val: number }[] } = {};
                        let olapMeasureOrder: string[] = [];
                        for (let fi = 0; fi < filters.length; fi++) {
                            let f = filters[fi];
                            if (!f || !f.fieldName) continue;
                            let fName = this._resolveFieldName(f.fieldName);
                            let fType = f.filterType || 'dimension';
                            let fOp = f.operator || 'In';
                            let fVal = (f.value !== undefined && f.value !== null) ? f.value : f.values;
                            let vals: any[] = Array.isArray(fVal) ? fVal.slice() : [fVal];
                            if (ctl.Type === 'OlapGrid') {
                                if (typeof ctl.getField === 'function' && !ctl.getField(fName)) {
                                    this.appendMessage("system", (this._t.actionFieldNotFound || "필드를 찾을 수 없습니다: ") + (f.fieldName || fName));
                                    continue;
                                }
                                if (fType === 'measure') {
                                    // measure 는 setDimensionFilterIn 이 아니라 setMeasureFilter — In/NotIn 은 첫 값의 =/<> 로 (2026-10-26)
                                    let mOp = (fOp === 'In') ? '=' : ((fOp === 'NotIn') ? '<>' : fOp);
                                    if (!olapMeasure[fName]) { olapMeasure[fName] = []; olapMeasureOrder.push(fName); }
                                    olapMeasure[fName].push({ op: mOp, val: Number(vals[0]) });
                                } else {
                                    let oVals: string[] = [];
                                    for (let vi = 0; vi < vals.length; vi++) oVals.push(String(vals[vi]));
                                    if (fOp === 'NotIn') { ctl.setDimensionFilterNotIn(fName, oVals); }
                                    else { ctl.setDimensionFilterIn(fName, oVals); }
                                }
                            } else {
                                // DataGrid/GroupGrid/TreeGrid — 프레임워크 필터 연산자 어휘를 그대로 쓴다 (2026-10-24).
                                //  · Dimension(문자 컬럼): In · NotIn · Like · NotLike · Between · StartsWith · EndsWith.
                                //    값마다 조건 한 건, 컬럼의 Operator 는 첫 조건 기준 → setDimensionFilterIn/NotIn 이 정석.
                                //  · Measure(수치 컬럼): = > >= < <= <>  (두 번째 조건부터 IsAnd 로 AND/OR).
                                //  Dimension 인지 Measure 인지는 프레임워크가 컬럼 DataType 으로 정하므로 여기서도 컬럼을 보고 고른다.
                                //  종전처럼 Dimension 에 '='/'<>' 를 넣으면 클라이언트 필터는 어떤 case 에도 안 걸려 전 행이 사라지고,
                                //  서버 페이징(메타 그리드)은 알 수 없는 연산자로 쿼리 생성에 실패해 오류가 났다.
                                let col = this._findGridColumn(ctl, fName);
                                if (col && col.Name) fName = col.Name;   // 이후 AddFilter/setDimensionFilter 는 Name 으로
                                if (!col) {
                                    this.appendMessage("system", (this._t.actionFieldNotFound || "필드를 찾을 수 없습니다: ") + (f.fieldName || fName));
                                    continue;
                                }
                                let isNumericCol = (col.DataType === 0);   // enDataType.Numeric
                                if (!clearedCols[fName]) {
                                    clearedCols[fName] = true;
                                    if (typeof col.ClearFilter === 'function') col.ClearFilter();   // 같은 컬럼의 기존 조건은 교체 (이 액션 안에서는 한 번만)
                                }
                                if (isNumericCol) {
                                    // 프레임워크 수치 필터는 조건 2개까지만 평가한다 (checkFilterCondition: tempOK[0]/[1]) — 넘치면 알리고 건너뛴다
                                    let curCnt = (col.Filter && typeof col.Filter.Count === 'function') ? col.Filter.Count() : 0;
                                    if (fOp === 'In' || fOp === 'NotIn' || fOp === '=' || fOp === '<>' || fOp === '!=') {
                                        // 값 목록 → In 은 '=' 들의 OR, NotIn 은 '<>' 들의 AND
                                        let isIn = (fOp === 'In' || fOp === '=');
                                        let mOp = isIn ? '=' : '<>';
                                        for (let vi = 0; vi < vals.length; vi++) {
                                            if (curCnt + vi >= 2) {
                                                this.appendMessage("system", "[" + (col.Caption || fName) + "] " + (this._t.actionMeasureFilterLimit || "수치 컬럼 조건은 2개까지만 적용됩니다. 나머지 값은 건너뜁니다: ") + vals.slice(vi).join(', '));
                                                break;
                                            }
                                            ctl.AddFilter(fName, 1, mOp, Number(vals[vi]), isIn ? (curCnt + vi === 0) : true);
                                        }
                                    } else if (fOp === '>' || fOp === '>=' || fOp === '<' || fOp === '<=') {
                                        // 단일 값 비교 — 같은 컬럼의 두 번째 조건이면 AND (범위)
                                        if (curCnt >= 2) {
                                            this.appendMessage("system", "[" + (col.Caption || fName) + "] " + (this._t.actionMeasureFilterLimit || "수치 컬럼 조건은 2개까지만 적용됩니다. 나머지 값은 건너뜁니다: ") + fOp + ' ' + vals[0]);
                                            continue;
                                        }
                                        ctl.AddFilter(fName, 1, fOp, Number(vals[0]), true);
                                    } else {
                                        // 정규화를 거치지 않은 연산자 — 프레임워크에 case 가 없어 평가가 깨지므로 넘기지 않는다
                                        this.appendMessage("system", "[" + (col.Caption || fName) + "] " + (this._t.actionFilterOpUnknown || "지원하지 않는 연산자입니다: ") + fOp);
                                        continue;
                                    }
                                } else {
                                    let strVals: string[] = [];
                                    for (let vi = 0; vi < vals.length; vi++) strVals.push(String(vals[vi]));
                                    if (fOp === 'NotIn' || fOp === '<>' || fOp === '!=') {
                                        ctl.setDimensionFilterNotIn(fName, strVals);
                                    } else if (fOp === 'In' || fOp === '=' || fOp === '==') {
                                        ctl.setDimensionFilterIn(fName, strVals);
                                    } else if (fOp === 'Like' || fOp === 'NotLike' || fOp === 'StartsWith' || fOp === 'EndsWith' || fOp === 'Between') {
                                        for (let vi = 0; vi < strVals.length; vi++) ctl.AddFilter(fName, 0, fOp, strVals[vi], true);
                                    } else {
                                        // 문자 컬럼에 크기 비교 등은 프레임워크가 지원하지 않는다 — 건너뛰고 알린다
                                        this.appendMessage("system", "[" + (col.Caption || fName) + "] " + (this._t.actionFilterOpUnsupported || "문자 컬럼에는 쓸 수 없는 연산자입니다: ") + fOp);
                                        continue;
                                    }
                                }
                            }
                        }
                        if (ctl.Type === 'OlapGrid') {
                            for (let oi = 0; oi < olapMeasureOrder.length; oi++) {
                                let mName = olapMeasureOrder[oi];
                                let conds = olapMeasure[mName];
                                if (conds.length >= 2) {
                                    ctl.setMeasureFilter(mName, conds[0].op, conds[0].val, conds[1].op, conds[1].val, true);
                                } else {
                                    ctl.setMeasureFilter(mName, conds[0].op, conds[0].val);
                                }
                            }
                            ctl.Refresh();
                        }
                        else { ctl.Filter(); }
                        this.appendMessage("system", this._t.actionFilterApplied || "필터가 적용되었습니다.");
                        break;

                    case 'sort':
                        if (ctl.Type === 'OlapGrid'){ 
                            let sortType = params.direction === 'asc' ? 1 : 2;
                            let fld = ctl.getField(params.fieldName);
                            if(fld && (fld.Area ==  1 || fld.Area ==  2)){
                                if(fld.SortType != sortType){
                                    fld.SortType = sortType;
                                    ctl.Refresh();     
                                }else{                                    
                                    this.appendMessage("system", "이미 정렬이 되어 있습니다.");
                                }
                            }else{
                                var totalIdx = -1;
                                var normalIdx = -1;
                                for(var c=0;c<ctl.ColumnCount; c++){
                                    var hCell = ctl.getCell(0 ,c);
                                    if(hCell.ColumnHeader.Field && hCell.ColumnHeader.Field.Name == params.fieldName){
                                        if(hCell.IsGrandTotal){
                                            totalIdx = c;
                                        }else{
                                            normalIdx = c;
                                        }
                                    }
                                }
                                if(totalIdx >=0){
                                    ctl.setColumnSort(sortType ,totalIdx ,true);                                
                                    this.appendMessage("system", this._t.actionSortApplied || "정렬이 적용되었습니다.");
                                }else if(normalIdx >=0){
                                    ctl.setColumnSort(sortType ,normalIdx ,true);
                                    this.appendMessage("system", this._t.actionSortApplied || "정렬이 적용되었습니다.");
                                }else{
                                    this.appendMessage("system", "배치에 일치하지 않는 정렬 조건 입니다.");
                                }     
                            }                           
                            
                        }else{
                            let sortType = params.direction === 'asc' ? 2 : 1;
                            ctl.AddSort(params.fieldName, sortType, false);
                            this.appendMessage("system", this._t.actionSortApplied || "정렬이 적용되었습니다.");
                        }
                        break;

                    case 'clearFilter':
                        // fieldNames 가 있으면 해당 필드만, 없으면 전체 해제 (도구 스펙: "omit to clear all", 2026-10-26)
                        let cfNames: string[] = [];
                        if (Array.isArray(params.fieldNames)) {
                            for (let ci = 0; ci < params.fieldNames.length; ci++) { if (params.fieldNames[ci]) cfNames.push(String(params.fieldNames[ci])); }
                        }
                        if (ctl.Type === 'OlapGrid') {
                            if (cfNames.length > 0) {
                                for (let ci = 0; ci < cfNames.length; ci++) ctl.RemoveFilter(cfNames[ci]);
                            } else {
                                ctl.ClearFilters();
                                ctl.clearTopFilter();
                            }
                            ctl.Refresh();
                        } else {
                            if (cfNames.length > 0) {
                                ctl.ClearFilters(cfNames);
                                ctl.Filter();
                            } else {
                                ctl.ClearFilter();   // 내부에서 Filter() 까지 수행
                            }
                        }
                        this.appendMessage("system", (this._t.actionClearFilterApplied || "필터가 해제되었습니다.") + (cfNames.length > 0 ? " [" + cfNames.join(', ') + "]" : ""));
                        break;

                    case 'export':
                        let format = params.format || 'xlsx';
                        if (format === 'csv') {
                            if(ctl.Type === 'OlapGrid'){
                                ctl.ExportCSV();
                            }else{
                                ctl.ExportServiceCall(0, function(args:any){
                                    _this._matrix.DownloadFile(args.FolderName, args.FileName, (ctl.Description || ctl.Name) + ".csv", true);
                                })
                            }
                        } else {
                            if(ctl.Type === 'OlapGrid'){
                                ctl.ExportExcel();
                            }else{
                                ctl.ExportServiceCall(2, function(args:any){
                                    _this._matrix.DownloadFile(args.FolderName, args.FileName, (ctl.Description || ctl.Name) + ".xlsx", true);
                                })
                            }
                            
                        }
                        this.appendMessage("system", this._t.actionExportStarted || "내보내기가 시작되었습니다.");
                        break;

                    case 'refresh':
                        this._matrix.doRefresh(ctl.Name);
                        this.appendMessage("system", this._t.actionRefreshStarted || "재조회를 시작합니다.");
                        break;

                    case 'metaSetting':
                        this._showMetaViewer();
                        break;

                    case 'toggleColumn':
                        // 컬럼 표시/숨김 토글
                        // OlapGrid: 숨김=Area:Hidden(0), 표시=Dimension(Category=0)→Row(1) 마지막 / Measure(Category=2)→Data(4) 마지막
                        // DataGrid: 컬럼 Visible 속성 토글
                        let tcRaw = params.fieldName;
                        if (!tcRaw) {
                            this.appendMessage("system", "fieldName이 필요합니다.");
                            break;
                        }
                        let tcField = this._resolveFieldName(tcRaw);
                        let tcVisible = (params.visible === undefined || params.visible === null) ? true : !!params.visible;
                        if (ctl.Type === 'OlapGrid') {
                            let tcFld: any = ctl.getField(tcField);
                            if (!tcFld) {
                                this.appendMessage("system", "필드를 찾을 수 없습니다: " + tcRaw);
                                break;
                            }
                            ctl.BeginFieldUpdate();
                            if (!tcVisible) {
                                tcFld.Area = 0;  // Hidden
                            } else {
                                // Category 2=Measure → Data(4), 그 외(Dimension/Attribute/Period 등) → Row(1)
                                tcFld.Area = (tcFld.Category === 2) ? 4 : 1;
                            }
                            ctl.EndFieldUpdate();
                            ctl.Refresh();
                            this.appendMessage("system",
                                (this._t.actionToggleColumnApplied || "컬럼 표시가 변경되었습니다.")
                                + " [" + (tcFld.Caption || tcField) + "] → " + (tcVisible ? '표시' : '숨김'));
                        } else {
                            // DataGrid/GroupGrid/TreeGrid — 컬럼 Visible
                            let tcCol: any = null;
                            tcCol = this._findGridColumn(ctl, tcField);   // Name → Caption → 느슨한 일치 (GetColumnByFieldName 은 프레임워크에 없다, 2026-10-26)
                            if (!tcCol) {
                                this.appendMessage("system", "컬럼을 찾을 수 없습니다: " + tcRaw);
                                break;
                            }
                            tcCol.Visible = tcVisible;
                            if (typeof ctl.Update === 'function') { ctl.Update(); }
                            else if (typeof ctl.Calculate === 'function') { ctl.Calculate(); }
                            this.appendMessage("system",
                                (this._t.actionToggleColumnApplied || "컬럼 표시가 변경되었습니다.")
                                + " [" + (tcCol.Caption || tcField) + "] → " + (tcVisible ? '표시' : '숨김'));
                        }
                        break;

                    case 'setColumnFormat':
                        // 컬럼 표시 포맷 변경 (C# 스타일). 단일/다중 모두 지원.
                        // 단일: params.fieldName + params.format
                        // 다중: params.formats:[{fieldName,format},...]
                        let scfItems: any[] = [];
                        if (Array.isArray(params.formats)) {
                            scfItems = params.formats;
                        } else if (params.fieldName) {
                            scfItems = [{ fieldName: params.fieldName, format: params.format }];
                        }
                        if (scfItems.length === 0) {
                            this.appendMessage("system", "변경할 컬럼이 지정되지 않았습니다. (formats 배열 또는 fieldName+format 필요)");
                            break;
                        }
                        let scfApplied: string[] = [];
                        let scfFailed: string[] = [];
                        if (ctl.Type === 'OlapGrid') {
                            ctl.BeginFieldUpdate();
                            for (let si = 0; si < scfItems.length; si++) {
                                let it = scfItems[si];
                                let rawName = it && it.fieldName;
                                let fmt = it && it.format;
                                if (!rawName || fmt == null) { scfFailed.push(String(rawName || '?')); continue; }
                                let resolvedName = this._resolveFieldName(rawName);
                                let scfFld: any = ctl.getField(resolvedName);
                                if (!scfFld) { scfFailed.push(rawName); continue; }
                                scfFld.Format = fmt;
                                scfApplied.push((scfFld.Caption || resolvedName) + '→' + fmt);
                            }
                            ctl.EndFieldUpdate();
                            ctl.Refresh();
                        } else {
                            for (let si = 0; si < scfItems.length; si++) {
                                let it = scfItems[si];
                                let rawName = it && it.fieldName;
                                let fmt = it && it.format;
                                if (!rawName || fmt == null) { scfFailed.push(String(rawName || '?')); continue; }
                                let resolvedName = this._resolveFieldName(rawName);
                                let scfCol: any = null;
                                scfCol = this._findGridColumn(ctl, resolvedName);
                                if (!scfCol) { scfFailed.push(rawName); continue; }
                                scfCol.Format = fmt;
                                scfApplied.push((scfCol.Caption || resolvedName) + '→' + fmt);
                            }
                            if (typeof ctl.Update === 'function') { ctl.Update(); }
                            else if (typeof ctl.Calculate === 'function') { ctl.Calculate(); }
                        }
                        let scfMsg = (this._t.actionSetColumnFormatApplied || "컬럼 포맷이 변경되었습니다.")
                                   + (scfApplied.length > 0 ? " [" + scfApplied.join(', ') + "]" : "")
                                   + (scfFailed.length > 0 ? " (실패: " + scfFailed.join(', ') + ")" : "");
                        this.appendMessage("system", scfMsg);
                        break;

                    case 'addCalculatedField':
                        // 계산 필드 추가 (OlapGrid/DataGrid 자동 분기)
                        let calcName = params.name || 'CalcField';
                        let calcCaption = params.caption || calcName;
                        let calcFormula = params.formula || '';
                        // resultType: "number"(기본) → Data 영역, "string" → Row 영역
                        let resultType = params.resultType || 'number';
                        if (ctl.Type === 'OlapGrid') {
                            ctl.BeginFieldUpdate();
                            let fld: any = ctl.AppendField(calcName);
                            fld.Caption = calcCaption;
                            if (resultType === 'string') {
                                fld.Category = 0;      // Dimension
                                fld.Area = 1;           // Row
                                fld.SummaryType = 0;    // None
                            } else {
                                fld.Category = 2;      // Measure
                                fld.Area = 4;           // Data
                                fld.SummaryType = 9;    // Calculate
                            }
                            if (params.format) { fld.Format = params.format; }
                            fld.Formula = calcFormula;
                            ctl.EndFieldUpdate();
                            ctl.Refresh();
                        } else {
                            ctl.AddColumn(calcName, true);
                            ctl.SetColumnFormula(calcName, calcFormula);
                            if (params.format) {
                                try {
                                    let col = this._findGridColumn(ctl, calcName);
                                    if (col) { col.Format = params.format; }
                                } catch (e: any) { }
                            }
                            ctl.Calculate();
                        }
                        this.appendMessage("system", (this._t.actionCalcFieldAdded || "계산 필드가 추가되었습니다.") + " [" + calcCaption + "] = " + calcFormula);
                        break;

                    case 'updateFormula':
                        // 기존 계산 필드 수식 변경
                        let updName = this._resolveFieldName(params.name);
                        let updFormula = params.formula || '';
                        if (ctl.Type === 'OlapGrid') {
                            let updField = ctl.getField(updName);
                            if (updField) {
                                updField.Formula = updFormula;
                                if (params.format) { updField.Format = params.format; }
                                ctl.Refresh();
                            }
                        } else {
                            ctl.SetColumnFormula(updName, updFormula);
                            ctl.Calculate();
                        }
                        this.appendMessage("system", (this._t.actionFormulaUpdated || "수식이 변경되었습니다.") + " [" + (params.caption || updName) + "] = " + updFormula);
                        break;

                    case 'topFilter':
                        // OlapGrid Top N 필터
                        if (ctl.Type === 'OlapGrid') {
                            let topField = this._resolveFieldName(params.fieldName);
                            let topMeasure = this._resolveFieldName(params.measureField);
                            let topCount = params.count || 10;
                            let topIsTop = params.isTop !== false;
                            ctl.setTopFilter(topField, topMeasure, topCount, topIsTop);
                            ctl.Refresh();
                            this.appendMessage("system", (this._t.actionTopFilterApplied || "Top N 필터가 적용되었습니다.") + " " + topField + " " + (topIsTop ? "상위" : "하위") + " " + topCount + "개");
                        } else {
                            this.appendMessage("system", "Top N 필터는 OlapGrid에서만 지원됩니다.");
                        }
                        break;

                    case 'preFilter':
                        // OlapGrid 수식 기반 필터
                        if (ctl.Type === 'OlapGrid') {
                            let preFormula = params.formula || '';
                            if (preFormula) {
                                let preFields = params.fieldNames || [];
                                ctl.addPreFilter(preFields, preFormula);
                            } else {
                                ctl.clearPreFilter();
                            }
                            ctl.Refresh();
                            this.appendMessage("system", preFormula
                                ? ((this._t.actionPreFilterApplied || "수식 필터가 적용되었습니다.") + " " + preFormula)
                                : (this._t.actionPreFilterCleared || "수식 필터가 해제되었습니다."));
                        } else {
                            this.appendMessage("system", "수식 필터는 OlapGrid에서만 지원됩니다.");
                        }
                        break;

                    case 'setVariation':
                        // OlapGrid 2차 연산 설정
                        if (ctl.Type === 'OlapGrid') {
                            let varField = this._resolveFieldName(params.fieldName);
                            let varType = params.variation || 'None';
                            let varMap: any = { None:0, Absolute:1, Percent:2, PercentOfColumn:3, PercentOfRow:4, SubTotalPercentOfColumn:5, SubTotalPercentOfRow:6, RunningAverage:7, RunningCount:8, RunningMax:9, RunningMin:10, RunningProduct:11, RunningSum:12, FirstPeriod:15, LastPeriod:16, PeriodIncrease:17, PeriodIncreaseRate:18 };
                            let varValue = (typeof varType === 'number') ? varType : (varMap[varType] != null ? varMap[varType] : 0);
                            let fldObj = ctl.getField(varField);
                            if (fldObj) {
                                // PeriodIncrease/PeriodIncreaseRate는 기준 기간 필드(SummaryBaseFieldKey) 필요
                                if (varValue === 17 || varValue === 18) {
                                    let baseKey = '';
                                    // 1) params에 baseField가 있으면 사용
                                    if (params.baseField) {
                                        baseKey = this._resolveFieldName(params.baseField);
                                    } else {
                                        // 2) 배치된 필드에서 Period(Category=4) 필드 자동 탐지
                                        let allFields = ctl.getFields();
                                        if (allFields) {
                                            for (let fi = 0; fi < allFields.length; fi++) {
                                                if (allFields[fi].Category === 4 && (allFields[fi].Area === 1 || allFields[fi].Area === 2)) {
                                                    baseKey = allFields[fi].Name;
                                                    break;
                                                }
                                            }
                                        }
                                    }
                                    if (baseKey) {
                                        fldObj.SummaryBaseFieldKey = baseKey;
                                    }
                                }
                                fldObj.SummaryVariation = varValue;
                                ctl.Refresh();
                                let varLabel = varType;
                                let baseInfo = (varValue === 17 || varValue === 18) && fldObj.SummaryBaseFieldKey ? " (기준: " + fldObj.SummaryBaseFieldKey + ")" : "";
                                this.appendMessage("system", (this._t.actionVariationApplied || "2차 연산이 적용되었습니다.") + " [" + (fldObj.Caption || varField) + "] → " + varLabel + baseInfo);
                            } else {
                                this.appendMessage("system", "필드를 찾을 수 없습니다: " + params.fieldName);
                            }
                        } else {
                            this.appendMessage("system", "2차 연산은 OlapGrid에서만 지원됩니다.");
                        }
                        break;

                    case 'pivotField':
                        // OlapGrid 피벗 축 이동 — fld.Area 만 변경하면 같은 영역의 마지막에 자동 배치
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", "피벗 축 이동은 OlapGrid 전용 기능입니다.");
                            break;
                        }
                        let pvFieldName = this._resolveFieldName(params.fieldName);
                        let pvAreaMap: any = { Row: 1, Column: 2, Data: 4, Hidden: 0, row: 1, column: 2, data: 4, hidden: 0 };
                        let pvArea: any = params.area;
                        if (typeof pvArea === 'string') pvArea = pvAreaMap[pvArea];
                        if (pvArea !== 0 && pvArea !== 1 && pvArea !== 2 && pvArea !== 4) {
                            this.appendMessage("system", "유효한 area 가 아닙니다: " + params.area + " (Row/Column/Data/Hidden)");
                            break;
                        }
                        let pvFld: any = ctl.getField(pvFieldName);
                        if (!pvFld) {
                            this.appendMessage("system", "필드를 찾을 수 없습니다: " + params.fieldName);
                            break;
                        }
                        ctl.BeginFieldUpdate();
                        pvFld.Area = pvArea;
                        ctl.EndFieldUpdate();
                        ctl.Refresh();
                        let pvAreaLabel: any = { 0: 'Hidden', 1: 'Row', 2: 'Column', 4: 'Data' };
                        this.appendMessage("system",
                            (this._t.actionPivotFieldApplied || "피벗 축이 변경되었습니다.")
                            + " [" + (pvFld.Caption || pvFieldName) + "] → " + pvAreaLabel[pvArea]);
                        break;

                    case 'addCustomDimension':
                        // OlapGrid 사용자 정의 항목 추가
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", this._t.actionCustomDimOlapOnly || "사용자 정의 항목은 OlapGrid 전용 기능입니다.");
                            break;
                        }
                        let cdField = this._resolveFieldName(params.fieldName);
                        let cdName: string = params.dimensionName || params.name || params.caption || '';
                        if (!cdField || !cdName) {
                            this.appendMessage("system", "fieldName과 dimensionName이 필요합니다.");
                            break;
                        }
                        let cdDim: any = ctl.addCustomDimension(cdField, cdName);
                        if (!cdDim) {
                            this.appendMessage("system", "필드를 찾을 수 없습니다: " + params.fieldName);
                            break;
                        }
                        if (params.caption) cdDim.Caption = params.caption;
                        if (params.formula) cdDim.Formula = params.formula;
                        if (params.dataCellFormula) cdDim.DataCellFormula = params.dataCellFormula;
                        if (params.format) cdDim.Format = params.format;
                        if (params.displayBlankEntry !== undefined && params.displayBlankEntry !== null) {
                            cdDim.DisplayBlankEntry = !!params.displayBlankEntry;
                        }
                        ctl.Refresh();
                        // undo에서 사용할 수 있도록 정규화된 값을 params에 기록
                        params.fieldName = cdField;
                        params.dimensionName = cdName;
                        this.appendMessage("system",
                            (this._t.actionCustomDimAdded || "사용자 정의 항목이 추가되었습니다.")
                            + " [" + cdField + "] → " + (params.caption || cdName));
                        break;

                    case 'removeCustomDimension':
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", this._t.actionCustomDimOlapOnly || "사용자 정의 항목은 OlapGrid 전용 기능입니다.");
                            break;
                        }
                        let rmField = this._resolveFieldName(params.fieldName);
                        let rmName: string = params.dimensionName || params.name || '';
                        let removed: boolean = false;
                        if (rmName && typeof ctl.RemoveCustomDimensionByName === 'function') {
                            removed = ctl.RemoveCustomDimensionByName(rmField, rmName);
                        } else {
                            // 이름 없으면 필드 전체 해제
                            ctl.RemoveCustomDimension(rmField);
                            removed = true;
                        }
                        ctl.Refresh();
                        this.appendMessage("system",
                            removed
                                ? (this._t.actionCustomDimRemoved || "사용자 정의 항목이 제거되었습니다.")
                                    + " [" + rmField + "]" + (rmName ? " → " + rmName : "")
                                : "해당 항목을 찾을 수 없습니다.");
                        break;

                    case 'clearCustomDimensions':
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", this._t.actionCustomDimOlapOnly || "사용자 정의 항목은 OlapGrid 전용 기능입니다.");
                            break;
                        }
                        ctl.ClearCustomDimensions();
                        ctl.Refresh();
                        this.appendMessage("system", this._t.actionCustomDimsCleared || "모든 사용자 정의 항목이 제거되었습니다.");
                        break;

                    case 'addDimensionGroup':
                         
                        // OlapGrid 디멘젼 그룹 신규 필드 추가
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", this._t.actionDimGroupOlapOnly || "디멘젼 그룹은 OlapGrid 전용 기능입니다.");
                            break;
                        }
                        let dgOrigName = this._resolveFieldName(params.fieldName);
                        let dgCaption: string = params.caption || ('그룹(' + dgOrigName + ')');
                        let dgItems: any[] = Array.isArray(params.items) ? params.items : [];
                        if (!dgOrigName || dgItems.length === 0) {
                            this.appendMessage("system", "fieldName과 items가 필요합니다.");
                            break;
                        }
                        // 원본 필드 조회 (Area 복원용)
                        let dgOrigFld: any = ctl.getField(dgOrigName);
                        let dgOrigArea: number = dgOrigFld ? (dgOrigFld.Area || 1) : 1;
                        // 신규 디멘젼 그룹 필드 생성
                        let dgNewFld: any = ctl.addDimensionGroup(dgOrigName, dgCaption);
                        if (!dgNewFld) {
                            this.appendMessage("system", "필드를 찾을 수 없습니다: " + params.fieldName);
                            break;
                        }
                        let dgGroup: any = dgNewFld.DimensionGroupInfo;
                        if (!dgGroup) {
                            this.appendMessage("system", "디멘젼 그룹 정보를 생성할 수 없습니다.");
                            break;
                        }
                        // items 추가
                        for (let di = 0; di < dgItems.length; di++) {
                            let dit = dgItems[di];
                            if (!dit || !dit.name) continue;
                            let gItem: any = dgGroup.AddItem(dit.name);
                            if (!gItem) continue;
                            gItem.ItemType = dit.itemType; // 이미 0/1/2로 정규화됨
                            if (dit.itemType === 0 && Array.isArray(dit.entries)) {
                                gItem.Entries = dit.entries.slice();
                            }
                        }
                        // 배치: 신규 필드 Area
                        let dgAreaMap: any = { Row: 1, Column: 2, Hidden: 0 };
                        let dgTargetArea: number = dgAreaMap[params.area] !== undefined ? dgAreaMap[params.area] : dgOrigArea;
                        dgNewFld.Area = dgTargetArea;
                        // 원본 필드 처리 (replaceOriginal=true 기본)
                        //if (params.replaceOriginal !== false && dgOrigFld) {
                        //    dgOrigFld.Area = 0; // Hidden
                       // }
                        ctl.Refresh();
                        // Undo용 정보 보관
                        params.createdFieldName = dgNewFld.Name;
                        params.originalFieldName = dgOrigName;
                        params.originalArea = dgOrigArea;
                        this.appendMessage("system",
                            (this._t.actionDimGroupAdded || "디멘젼 그룹이 추가되었습니다.")
                            + " [" + dgOrigName + " → " + dgCaption + "] "
                            + dgItems.length + "개 항목");
                        break;

                    case 'removeDimensionGroup':
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", this._t.actionDimGroupOlapOnly || "디멘젼 그룹은 OlapGrid 전용 기능입니다.");
                            break;
                        }
                        let rdgName = this._resolveFieldName(params.fieldName);
                        if (!rdgName) {
                            this.appendMessage("system", "fieldName이 필요합니다.");
                            break;
                        }
                        // 해당 필드가 실제 디멘젼 그룹 필드인지 확인하여 필드 자체를 삭제
                        let rdgFld: any = ctl.getField(rdgName);
                        if (rdgFld && rdgFld.CreateType === 2 /* DimensionGroup */ && typeof ctl.RemoveField === 'function') {
                            ctl.RemoveField(rdgName);
                        } else {
                            ctl.RemoveDimensionGroup(rdgName);
                        }
                        ctl.Refresh();
                        this.appendMessage("system",
                            (this._t.actionDimGroupRemoved || "디멘젼 그룹이 제거되었습니다.") + " [" + rdgName + "]");
                        break;

                    case 'clearDimensionGroups':
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", this._t.actionDimGroupOlapOnly || "디멘젼 그룹은 OlapGrid 전용 기능입니다.");
                            break;
                        }
                        ctl.ClearDimensionGroups();
                        ctl.Refresh();
                        this.appendMessage("system", this._t.actionDimGroupsCleared || "모든 디멘젼 그룹이 제거되었습니다.");
                        break;

                    case 'setTotalsVisibility':
                        // OlapGrid 전역 소계/총계 표시 토글 (Options.DisplayRow/ColumnSub/GrandTotal)
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", "소계/총계 표시 토글은 OlapGrid에서만 지원됩니다.");
                            break;
                        }
                        let stvOpts: any = ctl.Options;
                        let stvChanges: string[] = [];
                        if (params.rowSubTotal !== undefined && params.rowSubTotal !== null) {
                            stvOpts.DisplayRowSubTotal = !!params.rowSubTotal;
                            stvChanges.push('행 소계 ' + (params.rowSubTotal ? '표시' : '숨김'));
                        }
                        if (params.rowGrandTotal !== undefined && params.rowGrandTotal !== null) {
                            stvOpts.DisplayRowGrandTotal = !!params.rowGrandTotal;
                            stvChanges.push('행 총계 ' + (params.rowGrandTotal ? '표시' : '숨김'));
                        }
                        if (params.columnSubTotal !== undefined && params.columnSubTotal !== null) {
                            stvOpts.DisplayColumnSubTotal = !!params.columnSubTotal;
                            stvChanges.push('열 소계 ' + (params.columnSubTotal ? '표시' : '숨김'));
                        }
                        if (params.columnGrandTotal !== undefined && params.columnGrandTotal !== null) {
                            stvOpts.DisplayColumnGrandTotal = !!params.columnGrandTotal;
                            stvChanges.push('열 총계 ' + (params.columnGrandTotal ? '표시' : '숨김'));
                        }
                        if (stvChanges.length === 0) {
                            this.appendMessage("system", "변경할 항목이 지정되지 않았습니다.");
                            break;
                        }
                        ctl.Refresh();
                        this.appendMessage("system", (this._t.actionTotalsVisibilityChanged || "소계/총계 표시가 변경되었습니다.") + " " + stvChanges.join(', '));
                        break;

                    case 'setFieldSubTotal':
                        // OlapGrid 특정 필드의 소계 표시 토글 (fld.VisibleSubTotal)
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", "필드 소계 표시는 OlapGrid에서만 지원됩니다.");
                            break;
                        }
                        let fstName = this._resolveFieldName(params.fieldName);
                        if (!fstName) {
                            this.appendMessage("system", "fieldName이 필요합니다.");
                            break;
                        }
                        let fstFld: any = ctl.getField(fstName);
                        if (!fstFld) {
                            this.appendMessage("system", "필드를 찾을 수 없습니다: " + params.fieldName);
                            break;
                        }
                        let fstVisible = (params.visible !== undefined && params.visible !== null) ? !!params.visible : true;
                        fstFld.VisibleSubTotal = fstVisible;
                        ctl.Refresh();
                        this.appendMessage("system", (this._t.actionFieldSubTotalChanged || "필드 소계 표시가 변경되었습니다.") + " [" + (fstFld.Caption || fstName) + "] → " + (fstVisible ? '표시' : '숨김'));
                        break;

                    case 'setTotalsLocation':
                        // OlapGrid 소계/총계 표시 위치 (Options.RowTotalLocation / ColumnTotalLocation / ColumnGrandTotalLocation)
                        // 매핑: rowTotal Bottom=0/Top=1, columnTotal·columnGrandTotal Right=0/Left=1
                        if (ctl.Type !== 'OlapGrid') {
                            this.appendMessage("system", "소계/총계 위치 변경은 OlapGrid에서만 지원됩니다.");
                            break;
                        }
                        let stlOpts: any = ctl.Options;
                        let stlChanges: string[] = [];
                        let rowMap: any = { Bottom: 0, Top: 1, bottom: 0, top: 1 };
                        let colMap: any = { Right: 0, Left: 1, right: 0, left: 1 };
                        if (params.rowTotal !== undefined && params.rowTotal !== null && params.rowTotal !== '') {
                            let v = (typeof params.rowTotal === 'number') ? params.rowTotal : rowMap[String(params.rowTotal)];
                            if (v === 0 || v === 1) {
                                stlOpts.RowTotalLocation = v;
                                stlChanges.push('행 소계 ' + (v === 1 ? '상단' : '하단'));
                            }
                        }
                        if (params.rowGrandTotal !== undefined && params.rowGrandTotal !== null && params.rowGrandTotal !== '') {
                            let v = (typeof params.rowGrandTotal === 'number') ? params.rowGrandTotal : rowMap[String(params.rowGrandTotal)];
                            if (v === 0 || v === 1) {
                                stlOpts.RowGrandTotalLocation = v;
                                stlChanges.push('행 총계 ' + (v === 1 ? '상단' : '하단'));
                            }
                        }
                        if (params.columnTotal !== undefined && params.columnTotal !== null && params.columnTotal !== '') {
                            let v = (typeof params.columnTotal === 'number') ? params.columnTotal : colMap[String(params.columnTotal)];
                            if (v === 0 || v === 1) {
                                stlOpts.ColumnTotalLocation = v;
                                stlChanges.push('열 소계 ' + (v === 1 ? '좌측' : '우측'));
                            }
                        }
                        if (params.columnGrandTotal !== undefined && params.columnGrandTotal !== null && params.columnGrandTotal !== '') {
                            let v = (typeof params.columnGrandTotal === 'number') ? params.columnGrandTotal : colMap[String(params.columnGrandTotal)];
                            if (v === 0 || v === 1) {
                                stlOpts.ColumnGrandTotalLocation = v;
                                stlChanges.push('열 총계 ' + (v === 1 ? '좌측' : '우측'));
                            }
                        }
                        if (stlChanges.length === 0) {
                            this.appendMessage("system", "변경할 위치가 지정되지 않았습니다. (rowTotal/rowGrandTotal/columnTotal/columnGrandTotal 중 하나 이상 필요)");
                            break;
                        }
                        ctl.Refresh();
                        this.appendMessage("system", (this._t.actionTotalsLocationChanged || "소계/총계 위치가 변경되었습니다.") + " " + stlChanges.join(', '));
                        break;

                    case 'changeChartType':
                        // 차트 종류 변경 (Chart 컴포넌트 전용). chartCtl 사용 — gridCtl 무관.
                        if (!this.chartCtl) {
                            this.appendMessage("system", "차트가 등록되지 않았습니다. (model.setChart 로 차트 컴포넌트를 먼저 등록하세요)");
                            break;
                        }
                        // 지원되는 14개 종류만 매핑 (Bar/Column/Line/Spline/Area/AreaSpline + Stacked/StackedPercent 변형)
                        let chartTypeMap: any = {
                            Bar: 0, StackedBar: 1, StackedPercentBar: 2,
                            Column: 3, StackedColumn: 4, StackedPercentColumn: 5,
                            Line: 6, Spline: 7, StackedLine: 8, StackedPercentLine: 9,
                            Area: 10, StackedArea: 11, StackedPercentArea: 12, AreaSpline: 13
                        };
                        let raw = params.chartType;
                        let chartTypeVal: number = -1;
                        if (typeof raw === 'number') {
                            chartTypeVal = raw;
                        } else if (typeof raw === 'string') {
                            // 정확 매칭 → 대소문자 무시 매칭
                            if (chartTypeMap[raw] !== undefined) {
                                chartTypeVal = chartTypeMap[raw];
                            } else {
                                let lower = raw.toLowerCase();
                                for (let k in chartTypeMap) {
                                    if (k.toLowerCase() === lower) { chartTypeVal = chartTypeMap[k]; break; }
                                }
                            }
                        }
                        // 지원 범위 검증: 14개 종류 (enum 값 0~13)
                        let supported = (chartTypeVal >= 0 && chartTypeVal <= 13);
                        if (!supported) {
                            this.appendMessage("system",
                                "지원하지 않는 차트 종류: " + raw + ". 지원 14개 — Bar/Column/Line/Spline/Area/AreaSpline 및 각각의 Stacked/StackedPercent 변형.");
                            break;
                        }
                        try {
                            this.chartCtl.ChartOptions.ChartType = chartTypeVal;
                            this.chartCtl.Draw();
                            // 역매핑으로 표시명 산출
                            let displayName: string = String(raw);
                            for (let k in chartTypeMap) {
                                if (chartTypeMap[k] === chartTypeVal) { displayName = k; break; }
                            }
                            this.appendMessage("system", (this._t.actionChartTypeChanged || "차트 종류가 변경되었습니다.") + " → " + displayName + "(" + chartTypeVal + ")");
                        } catch (e: any) {
                            this.appendMessage("system", "차트 종류 변경 실패: " + e.message);
                        }
                        break;

                    case 'writeBackByRule':
                        // 규칙 기반 Write-Back (OlapGrid 전용) — 조건으로 대상 레코드를 고르고 필드 EditMethod 배분으로 수정.
                        // 항상 DryRun 미리보기 먼저 → 카드의 [적용]에서 실제 반영. (_runWriteBackByRule)
                        this._runWriteBackByRule(ctl, this._normalizeWriteBackRules(params));
                        break;
                }
            } catch (e: any) {
                this.appendMessage("system", "Action error: " + e.message);
            }
            this._scrollToBottom();
        }

        /** 메타 항목 설정 팝업 */
        /** 계산 필드 제거 (OlapGrid: RemoveField / DataGrid: DeleteColumn) */
        /** 취소 가능한 액션의 취소 버튼 정보 반환 (없으면 null) */
        private _getCancelButtonInfo(action: any): { label: string, undoFn: Function } | null {
            let self = this;
            let t = this._t;
            let ctl = this.gridCtl;
            if (!ctl) return null;

            switch (action.type) {
                case 'addCalculatedField':
                    return {
                        label: t.actionUndoCalcField || '필드 제거',
                        undoFn: function () { self._removeCalculatedField(action.params ? action.params.name : ''); }
                    };
                case 'topFilter':
                    return {
                        label: t.actionUndoTopFilter || 'Top N 해제',
                        undoFn: function () {
                            if (ctl.Type === 'OlapGrid') {
                                ctl.clearTopFilter();
                                ctl.Refresh();
                                self.appendMessage("system", t.actionTopFilterCleared || "Top N 필터가 해제되었습니다.");
                            }
                        }
                    };
                case 'preFilter':
                    if (action.params && action.params.formula) {
                        return {
                            label: t.actionUndoPreFilter || '수식 필터 해제',
                            undoFn: function () {
                                if (ctl.Type === 'OlapGrid') {
                                    ctl.clearPreFilter();
                                    ctl.Refresh();
                                    self.appendMessage("system", t.actionPreFilterCleared || "수식 필터가 해제되었습니다.");
                                }
                            }
                        };
                    }
                    return null;
                case 'setVariation':
                    if (action.params && action.params.variation && action.params.variation !== 'None') {
                        return {
                            label: t.actionUndoVariation || '2차 연산 해제',
                            undoFn: function () {
                                if (ctl.Type === 'OlapGrid') {
                                    let fldName = self._resolveFieldName(action.params.fieldName);
                                    let fldObj = ctl.getField(fldName);
                                    if (fldObj) {
                                        fldObj.SummaryVariation = 0; // None
                                        ctl.Refresh();
                                        self.appendMessage("system", t.actionVariationCleared || "2차 연산이 해제되었습니다.");
                                    }
                                }
                            }
                        };
                    }
                    return null;
                case 'addCustomDimension':
                    return {
                        label: t.actionUndoCustomDim || '항목 제거',
                        undoFn: function () {
                            if (ctl.Type !== 'OlapGrid') return;
                            let undoField = self._resolveFieldName(action.params ? action.params.fieldName : '');
                            let undoName: string = (action.params && (action.params.dimensionName || action.params.name || action.params.caption)) || '';
                            let ok = false;
                            if (undoName && typeof ctl.RemoveCustomDimensionByName === 'function') {
                                ok = ctl.RemoveCustomDimensionByName(undoField, undoName);
                            }
                            if (ok) {
                                ctl.Refresh();
                                self.appendMessage("system", (t.actionCustomDimRemoved || "사용자 정의 항목이 제거되었습니다.") + " [" + undoField + "] → " + undoName);
                            }
                        }
                    };
                case 'addDimensionGroup':
                    return {
                        label: t.actionUndoDimGroup || '그룹 제거',
                        undoFn: function () {
                            if (ctl.Type !== 'OlapGrid') return;
                            let createdName: string = (action.params && action.params.createdFieldName) || '';
                            let origName: string = (action.params && action.params.originalFieldName) || '';
                            let origArea: number = (action.params && typeof action.params.originalArea === 'number') ? action.params.originalArea : 1;
                            // 1) 생성된 그룹 필드 제거
                            if (createdName) {
                                try {
                                    if (typeof ctl.RemoveField === 'function') {
                                        ctl.RemoveField(createdName);
                                    } else {
                                        ctl.RemoveDimensionGroup(createdName);
                                    }
                                } catch (e: any) { }
                            }
                            // 2) 원본 필드 Area 복원 (replaceOriginal=true였던 경우 Hidden → 원위치)
                            if (origName) {
                                let origFld = ctl.getField(origName);
                                if (origFld) { origFld.Area = origArea; }
                            }
                            ctl.Refresh();
                            self.appendMessage("system",
                                (t.actionDimGroupRemoved || "디멘젼 그룹이 제거되었습니다.")
                                + (createdName ? " [" + createdName + "]" : ""));
                        }
                    };
                default:
                    return null;
            }
        }

        private _removeCalculatedField(fieldName: string): void {
            if (!this.gridCtl) return;
            let ctl = this.gridCtl;
            let resolved = this._resolveFieldName(fieldName);
            try {
                if (ctl.Type === 'OlapGrid') {
                    ctl.RemoveField(resolved);
                    ctl.Refresh();
                } else {
                    ctl.DeleteColumn(resolved);
                    ctl.Calculate();
                }
                this.appendMessage("system", (this._t.actionCalcFieldRemoved || "계산 필드가 제거되었습니다.") + " [" + fieldName + "]");
            } catch (e: any) {
                this.appendMessage("system", "Remove error: " + e.message);
            }
            this._scrollToBottom();
        }

        private _showMetaViewer(): void {
            if (!this._matrix || !this.gridCtl) return;
            try {
                let ds = this._matrix.getControlDataSource(this.gridCtl.Name);
                if (ds.UseMeta) {
                    let tempMetaDataSource = this._matrix.getViewer().MetaDataSourceManager.GetMetaDataSourceById(ds.Code);
                     let requestXML =  tempMetaDataSource.LayoutInfo ? tempMetaDataSource.LayoutInfo : tempMetaDataSource.LayoutXML as string;
                    if (this.gridCtl.Type === "OlapGrid") {
                        (AUD as any).MetaWizardManager.ShowPopupForSetting(this._matrix.getViewer(), this.gridCtl, requestXML, 1);
                    } else {
                        (AUD as any).MetaWizardManager.ShowPopupForSetting(this._matrix.getViewer(), this.gridCtl, requestXML, 3);
                    }
                }else {
                   if (this.gridCtl.Type === "OlapGrid") {
                        this.gridCtl.OpenDialogLayout();
                   }
                }
            } catch (e: any) { }
        }
    }

    global.AUD = global.AUD || {};
    global.AUD.ChatComponent = ChatComponent;

})(window);
