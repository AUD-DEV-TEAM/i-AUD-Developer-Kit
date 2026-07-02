import { AUD } from "@AUD_CLIENT/AUD";
import { DataSet } from "@AUD_CLIENT/data/DataSet"; 
 
(function (global: any) {
    'use strict';

    interface ChatMessage {
        role: 'user' | 'assistant' | 'system';
        content: string;
    }

    /** manifest options에 대응하는 컴포넌트 설정 */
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
    }
    let AUD = global["AUD"];

    const POPUP_CSS = `
.chat-popup{position:fixed;box-sizing:border-box;overflow:hidden;flex-direction:column;border-radius:10px;border:1px solid #C2C2C5;box-shadow:0 8px 28px rgba(0,0,0,0.22);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:#fff;color:#333;animation:cpIn .18s ease-out}
@keyframes cpIn{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
.chat-popup.dark{background:#1e1e1e;color:#e0e0e0;border-color:#444}
.chat-popup-header{display:flex;align-items:center;justify-content:space-between;padding:9px 10px 9px 16px;flex-shrink:0;cursor:move;user-select:none;background:#f5f5f5;border-bottom:1px solid #e8e8e8}
.dark .chat-popup-header{background:#252525;border-color:#333}
.chat-popup-title{font-weight:600;font-size:.9em;pointer-events:none}
.dark .chat-popup-title{color:#e0e0e0}
.chat-popup-btns{display:flex;align-items:center;gap:6px}
.chat-popup-btn{border:none;cursor:pointer;width:28px;height:28px;border-radius:6px;display:flex;align-items:center;justify-content:center;transition:all .15s}
.chat-popup-btn svg{pointer-events:none}
.chat-popup-btn-clear{background:#f1f5f9;color:#64748b}
.chat-popup-btn-clear:hover{background:#e2e8f0;color:#334155}
.chat-popup-btn-close{background:#fee2e2;color:#ef4444}
.chat-popup-btn-close:hover{background:#fecaca;color:#dc2626}
.dark .chat-popup-btn-clear{background:#334155;color:#94a3b8}
.dark .chat-popup-btn-clear:hover{background:#475569;color:#e2e8f0}
.dark .chat-popup-btn-close{background:#450a0a;color:#f87171}
.dark .chat-popup-btn-close:hover{background:#7f1d1d;color:#fca5a5}
.chat-messages{overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.chat-msg{display:flex;flex-direction:column;max-width:88%}
.chat-msg-user{align-self:flex-end;align-items:flex-end}
.chat-msg-assistant{align-self:flex-start;align-items:flex-start}
.chat-msg-system{align-self:flex-start;align-items:flex-start;max-width:92%}
.chat-bubble{padding:9px 14px;border-radius:14px;line-height:1.55;word-wrap:break-word;overflow-wrap:break-word;text-align:left}
.chat-bubble-user{background:#1976d2;color:#fff;border-bottom-right-radius:4px}
.chat-bubble-assistant{background:#f0f0f0;color:#333;border-bottom-left-radius:4px}
.dark .chat-bubble-assistant{background:#2d2d2d;color:#e0e0e0}
.chat-bubble-system{background:transparent;color:#999;font-size:.83em;font-style:italic;padding:4px 10px;white-space:pre-wrap}
.chat-resize-handle{position:absolute;right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize}
.chat-resize-handle::after{content:'';position:absolute;right:4px;bottom:4px;width:7px;height:7px;border-right:2px solid #bbb;border-bottom:2px solid #bbb}
.dark .chat-resize-handle::after{border-color:#555}
.chat-typing{display:flex;align-items:center;gap:4px;padding:5px 0 2px}
.chat-typing span{display:inline-block;width:6px;height:6px;border-radius:50%;background:#999;animation:cdot 1.4s infinite ease-in-out both}
.chat-typing span:nth-child(1){animation-delay:0s}
.chat-typing span:nth-child(2){animation-delay:.2s}
.chat-typing span:nth-child(3){animation-delay:.4s}
@keyframes cdot{0%,80%,100%{transform:scale(.6);opacity:.4}40%{transform:scale(1);opacity:1}}
.chat-bubble-assistant p{margin:.4em 0}.chat-bubble-assistant p:first-child{margin-top:0}.chat-bubble-assistant p:last-child{margin-bottom:0}
.chat-bubble-assistant a{color:#1976d2;text-decoration:none}.chat-bubble-assistant a:hover{text-decoration:underline}
.chat-bubble-assistant code{background:rgba(0,0,0,.06);border-radius:3px;padding:.15em .35em;font-size:.85em;font-family:Consolas,"Liberation Mono",Menlo,monospace}
.dark .chat-bubble-assistant code{background:rgba(255,255,255,.08)}
.chat-bubble-assistant{word-wrap:break-word}
.chat-bubble-assistant p,.chat-bubble-assistant table,.chat-bubble-assistant ul,.chat-bubble-assistant ol,.chat-bubble-assistant blockquote,.chat-bubble-assistant h1,.chat-bubble-assistant h2,.chat-bubble-assistant h3,.chat-bubble-assistant hr,.chat-bubble-assistant pre{display:block;width:100%}
.chat-bubble-assistant pre{background:#f6f8fa;border-radius:8px;padding:12px;overflow-x:auto;line-height:1.45;margin:.6em 0;white-space:pre}
.chat-bubble-assistant pre code{background:transparent;padding:0;font-size:.83em}
.dark .chat-bubble-assistant pre{background:#1a1a1a}
.chat-bubble-assistant table{border-collapse:collapse;width:100%;margin:.6em 0;font-size:.9em}
.chat-bubble-assistant th,.chat-bubble-assistant td{border:1px solid #dfe2e5;padding:5px 10px;text-align:left}
.chat-bubble-assistant th{font-weight:600;background:#f6f8fa}
.dark .chat-bubble-assistant th{background:#333}.dark .chat-bubble-assistant td,.dark .chat-bubble-assistant th{border-color:#444}
.chat-bubble-assistant ul,.chat-bubble-assistant ol{padding-left:1.6em;margin:.4em 0}
.chat-bubble-assistant li{margin:.2em 0}
.chat-bubble-assistant blockquote{border-left:3px solid #dfe2e5;color:#6a737d;padding:0 .8em;margin:.5em 0}
.chat-bubble-assistant h1,.chat-bubble-assistant h2,.chat-bubble-assistant h3{margin:.6em 0 .3em;font-weight:600}
.chat-bubble-assistant h1{font-size:1.3em}.chat-bubble-assistant h2{font-size:1.15em}.chat-bubble-assistant h3{font-size:1.05em}
.chat-bubble-assistant strong{font-weight:700}.chat-bubble-assistant em{font-style:italic}
.chat-bubble-assistant img{max-width:100%;height:auto;border-radius:4px}
.chat-bubble-assistant .bar{color:#4f46e5;letter-spacing:-1px}
.dark .chat-bubble-assistant .bar{color:#818cf8}
.chat-disclaimer-footer{font-size:.75em;color:#92400e;background:#fffbeb;border-top:1px solid #fde68a;padding:6px 12px;line-height:1.4;flex-shrink:0}
.dark .chat-disclaimer-footer{color:#fcd34d;background:#2a2000;border-top-color:#713f12}
`;

    /** 다국어 사전 */
    const I18N: any = {
        ko: {
            placeholder: '데이터에 대해 질문하세요...',
            send: '전송',
            stop: '응답 중단',
            toggleOpen: '대화 창 열기/닫기',
            toggleClose: '대화 창 닫기',
            title: 'AI 데이터 분석',
            clearChat: '대화 초기화',
            close: '닫기',
            selected: '가 선택되었습니다.',
            dataRefreshed: ' 데이터가 갱신되었습니다. 새로운 데이터 기준으로 질문하세요.',
            preparing: '추천 질문을 준비하고 있습니다...',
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
            errorDataExpired: '분석 데이터가 만료되어 다시 조회가 필요합니다. 아래 \'다시 조회\' 버튼을 누른 뒤 같은 질문을 다시 보내 주세요.'
        },
        en: {
            placeholder: 'Ask a question about the data...',
            send: 'Send',
            stop: 'Stop response',
            toggleOpen: 'Open/Close chat',
            toggleClose: 'Close chat',
            title: 'AI Data Analysis',
            clearChat: 'Clear chat',
            close: 'Close',
            selected: ' selected.',
            dataRefreshed: ' data has been refreshed. Please ask based on the new data.',
            preparing: 'Preparing suggested questions...',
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
            errorDataExpired: 'The analysis data has expired and needs to be re-fetched. Click the "Refresh" button below and resend the same question.'
        },
        jp: {
            placeholder: 'データについて質問してください...',
            send: '送信',
            stop: '応答を停止',
            toggleOpen: 'チャットを開く/閉じる',
            toggleClose: 'チャットを閉じる',
            title: 'AIデータ分析',
            clearChat: 'チャット初期化',
            close: '閉じる',
            selected: 'が選択されました。',
            dataRefreshed: ' データが更新されました。新しいデータで質問してください。',
            preparing: 'おすすめの質問を準備しています...',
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
            errorDataExpired: '分析データの有効期限が切れたため、再照会が必要です。下の「再照会」ボタンをクリックしてから、同じ質問を再送信してください。'
        }
    };

    function getI18N(matrix: any): any {
        let lang = 'ko';
        try {
            if (matrix && matrix.GetUserInfo) { lang = matrix.GetUserInfo().LangCode || 'ko'; }
        } catch (e) { }
        return I18N[lang] || I18N['ko'];
    }

    let _cssInjected = false;
    function injectPopupCSS(): void {
        if (_cssInjected) return;
        let style = document.createElement('style');
        style.setAttribute('data-chat-popup', '1');
        style.textContent = POPUP_CSS;
        document.head.appendChild(style);
        _cssInjected = true;
    }

    class ChatComponent implements IComponentBridge {
        private _matrix: any = null;  // Matrix 객체 (보고서 스크립트에서 주입)
        private _t: any = I18N['ko'];  // 다국어 사전 (setMatrix 시 갱신)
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

        // 요청 취소용
        private _abortCtl: AbortController | null = null;
        // 입력바 send/stop 토글용 버튼 참조 (popup, inline 각 1개씩)
        private _sendBtns: HTMLButtonElement[] = [];

        // 서버 요청 시 추가로 보낼 커스텀 파라미터 (addParam API)
        // config 의 SYSTEM_PROMPT 내 {VAR_NAME} placeholder 치환에 사용됨
        private _extraParams: { [key: string]: string } = {};

        // 인라인 바 (Shadow DOM 안 — 컨테이너에 표시)
        private barEl: HTMLDivElement | null = null;
        private inputEl: HTMLTextAreaElement | null = null;
        private toggleBtn: HTMLButtonElement | null = null;

        // 팝업 (document.body — Shadow DOM 밖)
        private mPopUpElement: HTMLDivElement | null = null;
        private messagesEl: HTMLDivElement | null = null;
        private disclaimerEl: HTMLDivElement | null = null;
        private _popupInputEl: HTMLTextAreaElement | null = null;
        private _popupToggleBtn: HTMLButtonElement | null = null;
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
        private _boundMouseMove: ((e: MouseEvent) => void) | null = null;
        private _boundMouseUp: ((e: MouseEvent) => void) | null = null;

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = (config || {}) as ChatComponentConfig;
            this.theme = this.config.Theme || 'light';
            this.displayMode = this.config.DisplayMode === 'inline' ? 'inline' : 'popup';
            let fontSize: number = this.config.FontSize || 14;

            if (typeof marked !== 'undefined') {
                marked.setOptions({ gfm: true, breaks: true });
            }

            if (this.displayMode === 'inline') {
                this._buildInline(fontSize);
            } else {
                this._buildPopupMode(fontSize);
            }
        }

        /** popup 모드: 인라인 입력바 + 토글 → 플로팅 팝업 */
        private _buildPopupMode(fontSize: number): void {
            if (!this.container) return;

            // ═══ 인라인 바 ═══
            this.barEl = document.createElement('div');
            this.barEl.className = 'chat-bar chat-theme-' + this.theme;
            this.barEl.style.fontSize = fontSize + 'px';
            let barEl = this.barEl;

            this.inputEl = document.createElement('textarea');
            this.inputEl.className = 'chat-bar-input';
            this.inputEl.placeholder = this.config.Placeholder || this._t.placeholder;
            this.inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this._handleSend(); }
            });
            barEl.appendChild(this.inputEl);

            let sendBtn: HTMLButtonElement = document.createElement('button');
            sendBtn.className = 'chat-bar-send';
            sendBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13"/><path d="M22 2L15 22L11 13L2 9L22 2Z"/></svg>';
            sendBtn.title = this._t.send;
            sendBtn.addEventListener('click', () => { this._handleSendOrStop(); });
            barEl.appendChild(sendBtn);
            this._sendBtns.push(sendBtn);

            this.toggleBtn = document.createElement('button');
            this.toggleBtn.className = 'chat-bar-toggle';
            this.toggleBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7z" stroke-linejoin="round"/></svg>';
            this.toggleBtn.title = this._t.toggleOpen;
            this.toggleBtn.addEventListener('click', () => { this.toggle(); });
            barEl.appendChild(this.toggleBtn);

            this.container.appendChild(barEl);

            // ═══ 팝업 ═══
            injectPopupCSS();
            this._createPopup(fontSize);
        }

        /** inline 모드: 컨테이너 내부에 [헤더 + 메시지 + 입력바] 고정 레이아웃 */
        private _buildInline(fontSize: number): void {
            if (!this.container) return;

            let root = document.createElement('div');
            root.className = 'chat-inline chat-theme-' + this.theme;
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
            clearBtn.className = 'chat-inline-btn chat-inline-btn-clear';
            clearBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            clearBtn.title = this._t.clearChat;
            clearBtn.addEventListener('click', () => { this.clearChat(); });
            header.appendChild(clearBtn);
            root.appendChild(header);

            // ── 메시지 영역 ──
            this.messagesEl = document.createElement('div');
            this.messagesEl.className = 'chat-messages chat-inline-messages';
            root.appendChild(this.messagesEl);

            // ── 면책 메시지 footer ──
            this.disclaimerEl = document.createElement('div');
            this.disclaimerEl.className = 'chat-disclaimer-footer';
            this.disclaimerEl.textContent = this.config.Disclaimer || '';
            if (!this.config.Disclaimer) this.disclaimerEl.style.display = 'none';
            root.appendChild(this.disclaimerEl);

            // ── 입력바 ──
            let inputBar = document.createElement('div');
            inputBar.className = 'chat-inline-bar';

            this.inputEl = document.createElement('textarea');
            this.inputEl.className = 'chat-bar-input';
            this.inputEl.placeholder = this.config.Placeholder || this._t.placeholder;
            this.inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this._handleSend(); }
            });
            inputBar.appendChild(this.inputEl);

            let sendBtn = document.createElement('button') as HTMLButtonElement;
            sendBtn.className = 'chat-bar-send';
            sendBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13"/><path d="M22 2L15 22L11 13L2 9L22 2Z"/></svg>';
            sendBtn.title = this._t.send;
            sendBtn.addEventListener('click', () => { this._handleSendOrStop(); });
            inputBar.appendChild(sendBtn);
            this._sendBtns.push(sendBtn);

            root.appendChild(inputBar);
            this.container.appendChild(root);
        }

        private _createPopup(fontSize: number): void {
            let darkCls = this.theme === 'dark' ? ' dark' : '';

            this.mPopUpElement = document.createElement('div');
            this.mPopUpElement.className = 'chat-popup' + darkCls;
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
            clearBtn.className = 'chat-popup-btn chat-popup-btn-clear';
            clearBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            clearBtn.title = this._t.clearChat;
            clearBtn.addEventListener('click', (e: MouseEvent) => { e.stopPropagation(); this.clearChat(); });
            btns.appendChild(clearBtn);
            let closeBtn: HTMLButtonElement = document.createElement('button');
            closeBtn.className = 'chat-popup-btn chat-popup-btn-close';
            closeBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12" stroke-linecap="round"/></svg>';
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

            // 면책 메시지 footer
            this.disclaimerEl = document.createElement('div');
            this.disclaimerEl.className = 'chat-disclaimer-footer';
            this.disclaimerEl.textContent = this.config.Disclaimer || '';
            if (!this.config.Disclaimer) this.disclaimerEl.style.display = 'none';
            this.mPopUpElement.appendChild(this.disclaimerEl);

            // 팝업 내 입력바 (인라인 스타일 — Shadow DOM 밖이므로 CSS 파일 안 먹음)
            let popupBar: HTMLDivElement = document.createElement('div');
            popupBar.style.cssText = 'display:flex;align-items:stretch;gap:6px;padding:8px 12px;border-top:1px solid #e8e8e8;flex-shrink:0;';
            if (this.theme === 'dark') { popupBar.style.borderTopColor = '#333'; }

            this._popupInputEl = document.createElement('textarea');
            this._popupInputEl.style.cssText = 'flex:1;resize:none;border:1px solid #ccc;border-radius:12px;padding:7px 14px;font-size:.92em;font-family:inherit;line-height:1.4;outline:none;box-sizing:border-box;overflow-y:auto;scrollbar-width:none;-ms-overflow-style:none;';
            if (this.theme === 'dark') { this._popupInputEl.style.background = '#333'; this._popupInputEl.style.color = '#e0e0e0'; this._popupInputEl.style.borderColor = '#555'; }
            this._popupInputEl.placeholder = this.config.Placeholder || this._t.placeholder;
            this._popupInputEl.addEventListener('keydown', (e: KeyboardEvent) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this._handleSend(); }
            });
            popupBar.appendChild(this._popupInputEl);

            let popupSendBtn: HTMLButtonElement = document.createElement('button');
            popupSendBtn.style.cssText = 'flex-shrink:0;width:34px;min-height:34px;align-self:flex-end;margin-bottom:2px;border:none;border-radius:50%;background:#1976d2;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;';
            popupSendBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13"/><path d="M22 2L15 22L11 13L2 9L22 2Z"/></svg>';
            popupSendBtn.title = this._t.send;
            popupSendBtn.addEventListener('click', () => { this._handleSendOrStop(); });
            popupBar.appendChild(popupSendBtn);
            this._sendBtns.push(popupSendBtn);

            this._popupToggleBtn = document.createElement('button');
            this._popupToggleBtn.style.cssText = 'flex-shrink:0;width:34px;min-height:34px;align-self:flex-end;margin-bottom:2px;border:none;border-radius:50%;background:#1976d2;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;';
            this._popupToggleBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7z" stroke-linejoin="round"/></svg>';
            this._popupToggleBtn.title = this._t.toggleClose;
            this._popupToggleBtn.addEventListener('click', () => { this.close(); });
            popupBar.appendChild(this._popupToggleBtn);

            this.mPopUpElement.appendChild(popupBar);

            let resizeHandle: HTMLDivElement = document.createElement('div');
            resizeHandle.className = 'chat-resize-handle';
            resizeHandle.addEventListener('mousedown', (e: MouseEvent) => { this._startResize(e); });
            this.mPopUpElement.appendChild(resizeHandle);

            document.body.appendChild(this.mPopUpElement);
        }

        Resize(width: number, height: number): void { }

        Dispose(): void {
            this.cancelStream();
            this._removeGlobalListeners();
            if (this.mPopUpElement && this.mPopUpElement.parentElement) {
                this.mPopUpElement.parentElement.removeChild(this.mPopUpElement);
            }
            if (this.container) { this._clearElement(this.container); }
            this.container = null; this.barEl = null; this.inputEl = null; this.toggleBtn = null;
            this.mPopUpElement = null; this.messagesEl = null; this.disclaimerEl = null; this._popupInputEl = null; this._popupToggleBtn = null;
            this.streamingEl = null; this.typingEl = null;
            this.messages = []; this.onSendCallback = null; this.gridCtl = null; this._grids = []; this._csvPath = '';
            this._extraParams = {};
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

        open(): void {
            if (this.displayMode === 'inline') return;  // inline 모드: 팝업 없음
            if (!this.mPopUpElement || !this.container) return;
            let anchor = this.container;
            let hostEl: any = anchor;
            while (hostEl && hostEl.getRootNode && hostEl.getRootNode() instanceof ShadowRoot) {
                hostEl = (hostEl.getRootNode() as ShadowRoot).host;
            }

            // 먼저 표시 — measure를 위해 display:flex 활성화 (off-screen에 임시 배치)
            this.mPopUpElement.style.left = '-9999px';
            this.mPopUpElement.style.top = '-9999px';
            this.mPopUpElement.style.zIndex = '10000';
            this.mPopUpElement.style.display = 'flex';

            let barRect = (hostEl || anchor).getBoundingClientRect();
            let popW = this.mPopUpElement.offsetWidth || 460;
            let popH = this.mPopUpElement.offsetHeight || 500;
            let vw = document.documentElement.clientWidth || window.innerWidth;
            let vh = document.documentElement.clientHeight || window.innerHeight;
            const GAP = 4;
            const MARGIN = 4;

            // 좌측 정렬: 입력바 우측 끝에 팝업 우측을 맞춤
            let left = barRect.right - popW;

            // 상·하 여유 공간 비교 후 더 넓은 쪽으로 배치
            let spaceAbove = barRect.top - MARGIN;
            let spaceBelow = vh - barRect.bottom - MARGIN;
            let top: number;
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
            this.mPopUpElement.style.display = 'none';
            this.mPopUpElement.style.zIndex = '0';
            this.isOpen = false;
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

                let gridKey = gridNameOrObj.Name || '';
                let isFirstBind = !self._suggestedGrids[gridKey];

                if (self._isSuggestionsEnabled() && isFirstBind) {
                    // 첫 바인딩 + 추천 옵션 활성 → 추천 질문 (CSV export 도 함께 일어남)
                    self._suggestedGrids[gridKey] = true;
                    self.appendMessage("system", self._t.preparing);
                    self._prepareSuggestions(gridNameOrObj, name);
                } else {
                    // 재조회(또는 추천 비활성) — 새 CSV 를 미리 export 해 두어
                    // 다음 질문에서 _csvPath 가 빈 상태로 LLM 호출되지 않도록 함
                    self._refreshCsvPath(gridNameOrObj);
                    if (isFirstBind) self._suggestedGrids[gridKey] = true;
                }
            };
            // 첫 번째 등록 시 기본 활성화 (추천/CSV는 OnDataBindEnd에서 실행)
            if (this._grids.length === 1) {
                this.gridCtl = gridNameOrObj;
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
        }

        /** 차트 컴포넌트 등록 — Grid/OlapGrid 와 독립.
         *  controlChart 액션의 타겟 + 데이터를 서버 _TEMP_/ 에 CSV 로 업로드해 queryUploadData 도구로 조회 가능.
         *  chart.OnDataBindEnd 에 자동 바인딩 — 데이터 변경 시(hash 변경 시) 자동 재업로드. */
        setChart(chartNameOrObj: any): void {
            let self = this;
            this.chartCtl = chartNameOrObj;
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
            this.cancelStream();
            this.clearChat();
            this.gridCtl = ctl;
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

            // CSV Export + LLM 추천 질문 — 옵션 활성 시 1회만
            if (this._isSuggestionsEnabled()) {
                let switchKey = (ctl && ctl.Name) || '';
                if (!this._suggestedGrids[switchKey]) {
                    this._suggestedGrids[switchKey] = true;
                    this.appendMessage("system", this._t.preparing);
                    this._prepareSuggestions(ctl, label);
                }
            }
        }

        /** 추천 질문 옵션 활성 여부. 기본 true.
         *  manifest options 에서 EnableSuggestions: 'false' 또는 boolean false 로 비활성화 가능. */
        private _isSuggestionsEnabled(): boolean {
            let v: any = this.config.EnableSuggestions;
            if (v === undefined || v === null) return true;
            if (v === false || v === 'false' || v === 0 || v === '0' || v === 'no' || v === 'off') return false;
            return true;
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
                    ctl.ExportServiceCall(0, function (p: any) {
                        if (self.gridCtl !== requestGrid) return;
                        if (p && p.FolderName && p.FileName) {
                            self._csvPath = p.FolderName + "/" + p.FileName;
                        }
                    });
                }
            } catch (e: any) { /* export 실패 시 _csvPath 빈 상태 유지 → 다음 질문에서 재시도 */ }
        }

        /** CSV Export → LLM 추천 질문 요청 (비동기) */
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
                ctl.ExportServiceCall(0, function (p: any) {
                    if (self.gridCtl !== requestGrid) return;  // 그리드 전환됐으면 무시
                    if (p && p.FolderName && p.FileName) {
                        self._csvPath = p.FolderName + "/" + p.FileName;
                        self._requestLLMSuggestions(self._csvPath, label, requestGrid);
                    }
                });
            }
        }

        /** LLM에 추천 질문 요청 (SSE) — 기계적 fallback을 교체 */
        private _requestLLMSuggestions(csvPath: string, label: string, requestGrid?: any): void {
            let self = this;
            let servletUrl: string = this._matrix ? this._matrix.GetGlobalConfig().MATRIX_DATASET_MAF : (AUD as any).GlobalConfig.MATRIX_DATASET_MAF;

            let formData = new FormData();
            formData.append("_WORK_TYPE_", "STREAM");
            formData.append("#CLASS_NAME#", "LLMSuggestStream");
            formData.append("llmName", this.config.LLMName || '');
            formData.append("csvPath", csvPath);
            formData.append("dataLabel", label);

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
            if (r === 'assistant' && content === '') {
                this.isStreaming = true;
                this._updateSendBtnsUI();
                this.messages.push(msg);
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
            let last: ChatMessage = this.messages[this.messages.length - 1];
            if (last && last.role === 'assistant') { last.content = text; }
            if (this.streamingEl) { this._renderMarkdownInto(this.streamingEl, text); }
            this._scrollToBottom();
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
            this.isStreaming = false;
            this._updateSendBtnsUI();
            if (this.typingEl && this.typingEl.parentNode) { this.typingEl.parentNode.removeChild(this.typingEl); this.typingEl = null; }

            // 서버 액션 마커 처리
            this._processActions();
            // 선택형 버튼 마커 처리 (CHOICES)
            this._processChoices();

            this.streamingEl = null;
            this._scrollToBottom();
        }

        clearChat(): void {
            this.messages = []; this.isStreaming = false; this.streamingEl = null; this.typingEl = null;
            if (this.messagesEl) { this._clearElement(this.messagesEl); }
        }

        setDataContext(data: string): void { this.dataContext = data; }
        getMessages(): ChatMessage[] { return this.messages.slice(); }
        setOnSend(callback: ((message: string, dataContext: string, history: ChatMessage[]) => void) | null): void { this.onSendCallback = callback; }

        /** Matrix 객체 주입 (보고서 스크립트에서 호출) */
        setMatrix(matrix: any): void { this._matrix = matrix; this._t = getI18N(matrix); }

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

        /** 그리드 현재 레이아웃 추출 — LLM 이 후속 액션을 정확히 판단하기 위한 컨텍스트.
         *  - OlapGrid: 필드별 Area(Row/Column/Data/Hidden)/Category/Visible/Filter 상태, 정렬, TopFilter
         *  - DataGrid: 컬럼 Visible/Sort/Filter
         *  반환: JSON 문자열. 비어있으면 미동봉. */
        private _extractGridLayout(ctl: any): string {
            if (!ctl) return '';
            try {
                let out: any = { controlType: ctl.Type || '', name: ctl.Name || '' };
                if (ctl.Type === 'OlapGrid') {
                    let areaLabel: any = { 0: 'Hidden', 1: 'Row', 2: 'Column', 3: 'Filter', 4: 'Data' };
                    let categoryLabel: any = { 0: 'Dimension', 1: 'Attribute', 2: 'Measure', 4: 'Period' };
                    let fields = ctl.getFields() || [];
                    let fieldList: any[] = [];
                    for (let i = 0; i < fields.length; i++) {
                        let f = fields[i];
                        fieldList.push({
                            name: f.Name,
                            caption: f.Caption,
                            area: areaLabel[f.Area] || ('Area' + f.Area),
                            category: categoryLabel[f.Category] || ('Category' + f.Category),
                            summaryType: f.SummaryType,
                            sort: f.SortType === 1 ? 'asc' : (f.SortType === 2 ? 'desc' : null),
                            hasFilter: !!(f.FilterInfo && f.FilterInfo.Values && f.FilterInfo.Values.length > 0),
                            filterValues: (f.FilterInfo && f.FilterInfo.Values) ? f.FilterInfo.Values : null
                        });
                    }
                    out.fields = fieldList;
                } else {
                    // DataGrid/GroupGrid/TreeGrid
                    let cols: any[] = [];
                    let colCount = ctl.GetColumnCount ? ctl.GetColumnCount() : 0;
                    for (let c = 0; c < colCount; c++) {
                        let fld: any = ctl.GetField ? ctl.GetField(c) : null;
                        if (!fld) continue;
                        cols.push({
                            name: fld.Name,
                            caption: fld.Caption,
                            visible: fld.Visible !== false,
                            dataType: fld.DataType
                        });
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

        /** 진행 중인 스트리밍 요청 취소 */
        cancelStream(): void {
            if (this._abortCtl) {
                this._abortCtl.abort();
                this._abortCtl = null;
            }
            if (this.isStreaming) {
                this.finishStream();
            }
        }

        private _callLLMStream(userMessage: string): void {
            let self = this;

            // 이전 요청이 진행 중이면 취소
            if (this._abortCtl) {
                this._abortCtl.abort();
                this._abortCtl = null;
                if (this.isStreaming) {
                    this.finishStream();
                }
            }

            // 대화 이력 구성 (system 메시지, 마지막 빈 assistant 제외)
            let historyForLLM = this.messages
                .filter(function (m: ChatMessage) { return m.role !== "system"; });

            // 최근 N턴만 전송
            let max: number = this.config.MaxHistory || 20;
            if (historyForLLM.length > max) {
                historyForLLM = historyForLLM.slice(-max);
            }
             

            // CSV Export 후 서버에 csvPath 전달 (Tool Use 방식)
            // csvPath가 캐시되어 있으면 바로 사용, 없으면 Export 실행
            if (this._csvPath && this.gridCtl) {
                this._doStreamRequest(userMessage, historyForLLM);
            } else if (this.gridCtl) {
                this._exportCSVThenStream(userMessage, historyForLLM);
            } else {
                // 그리드 미연결 — Phase 1 방식 fallback
                this._doStreamRequestLegacy(userMessage, historyForLLM);
            }
        }

        /** 그리드에서 CSV Export → csvPath 획득 → 서버 호출 */
        private _exportCSVThenStream(userMessage: string, history: ChatMessage[]): void {
            let self = this;
            let ctl = this.gridCtl;
            if (!ctl) return;

            // 스트리밍 시작 (로딩 표시)
            this.appendMessage("assistant", "");

            let type: string = ctl.Type || '';
            if (type === 'OlapGrid') {
                // OlapGrid: SummaryExport
                ctl.SummaryExport(function (exportData: any) {
                    if (exportData && exportData.Path) {
                        self._csvPath = exportData.Path;
                        self._doStreamRequest(userMessage, history);
                    } else {
                        self.updateStreamingMessage("**오류:** CSV 내보내기 실패");
                        self.finishStream();
                    }
                });
            } else {
                // DataGrid: ExportServiceCall(0=CSV)
                ctl.ExportServiceCall(0, function (p: any) {
                    if (p && p.FolderName && p.FileName) {
                        self._csvPath = p.FolderName + "/" + p.FileName;
                        self._doStreamRequest(userMessage, history);
                    } else {
                        self.updateStreamingMessage("**오류:** CSV 내보내기 실패");
                        self.finishStream();
                    }
                });
            }
        }

        /** LLMToolChatStream 호출 (csvPath 기반 — Tool Use) */
        private _doStreamRequest(userMessage: string, history: ChatMessage[]): void {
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
            formData.append("userMessage", userMessage);
            formData.append("chatHistory", JSON.stringify(history));
            if (this._metaInfo) { formData.append("metaInfo", this._metaInfo); }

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

                function read(): void {
                    reader.read().then(function (result: any) {
                        if (result.done) { self.finishStream(); self._abortCtl = null; return; }
                        let text: string = decoder.decode(result.value, { stream: true });
                        let lines: string[] = text.split("\n");
                        for (let i = 0; i < lines.length; i++) {
                            let line = lines[i];
                            if (line.indexOf("data: ") === 0) {
                                let data = line.substring(6);
                                if (data.trim() === "[DONE]") { self.finishStream(); self._abortCtl = null; return; }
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
                            }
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

            fetch(servletUrl, {
                method: "POST", credentials: "include", body: formData, signal: signal
            }).then(function (response: any) {
                if (!response.ok) { self.updateStreamingMessage(self._buildHttpErrorMessage(response.status)); self.finishStream(); self._abortCtl = null; return; }
                let reader = response.body.getReader();
                let decoder = new TextDecoder();
                function read(): void {
                    reader.read().then(function (result: any) {
                        if (result.done) { self.finishStream(); self._abortCtl = null; return; }
                        let text: string = decoder.decode(result.value, { stream: true });
                        let lines: string[] = text.split("\n");
                        for (let i = 0; i < lines.length; i++) {
                            let line = lines[i];
                            if (line.indexOf("data: ") === 0) {
                                let data = line.substring(6);
                                if (data.trim() === "[DONE]") { self.finishStream(); self._abortCtl = null; return; }
                                data = data.replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\\\/g, "\\");
                                if (data.indexOf("{\"message\":") === 0 || data.indexOf("{\"code\":") === 0) {
                                    try { accumulated += "\n\n**오류:** " + self._mapServerError(JSON.parse(data)); } catch (e: any) { accumulated += data; }
                                } else { accumulated += data; }
                                self.updateStreamingMessage(accumulated);
                            }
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
            if ((e.target as HTMLElement).closest('.chat-popup-btn,.chat-popup-btn-clear,.chat-popup-btn-close')) return;
            this.isDragging = true;
            let rect = this.mPopUpElement.getBoundingClientRect();
            this.dragOffsetX = e.clientX - rect.left;
            this.dragOffsetY = e.clientY - rect.top;
            this._addGlobalListeners();
            e.preventDefault();
        }

        private _startResize(e: MouseEvent): void {
            if (!this.mPopUpElement) return;
            this.isResizing = true;
            this.resizeStartX = e.clientX;
            this.resizeStartY = e.clientY;
            this.resizeStartW = this.mPopUpElement.offsetWidth;
            this.resizeStartH = this.mPopUpElement.offsetHeight;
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
            }
            if (this.isResizing) {
                let w = Math.max(320, this.resizeStartW + (e.clientX - this.resizeStartX));
                let h = Math.max(280, this.resizeStartH + (e.clientY - this.resizeStartY));
                this.mPopUpElement.style.width = w + 'px';
                this.mPopUpElement.style.height = h + 'px';
            }
        }

        private _onMouseUp(): void {
            this.isDragging = false; this.isResizing = false;
            this._removeGlobalListeners();
        }

        // ═══════════════════════════════════════
        //  DOM helpers
        // ═══════════════════════════════════════

        private _handleSend(): void {
            // 팝업 열려있으면 팝업 입력바, 아니면 컨테이너 입력바
            let activeInput = (this.isOpen && this._popupInputEl) ? this._popupInputEl : this.inputEl;
            if (!activeInput) return;
            let text: string = activeInput.value;
            if (!text.trim()) return;
            activeInput.value = '';
            this.sendMessage(text);
        }

        /** 스트리밍 중이면 중단, 아니면 전송. send 버튼 click 핸들러용. */
        private _handleSendOrStop(): void {
            if (this.isStreaming) { this.cancelStream(); return; }
            this._handleSend();
        }

        /** 스트리밍 상태에 맞게 모든 send 버튼을 send/stop 모양으로 토글 */
        private _updateSendBtnsUI(): void {
            let stopSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="none"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
            let sendSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 2L11 13"/><path d="M22 2L15 22L11 13L2 9L22 2Z"/></svg>';
            for (let i = 0; i < this._sendBtns.length; i++) {
                let b = this._sendBtns[i];
                if (!b) continue;
                if (this.isStreaming) {
                    b.innerHTML = stopSvg;
                    b.title = this._t.stop || '중단';
                    b.classList.add('chat-bar-stop');
                    // popup send 버튼은 인라인 style.background 가 우선하므로 직접 갱신
                    if (b.style && b.style.background) { b.style.background = '#d32f2f'; }
                } else {
                    b.innerHTML = sendSvg;
                    b.title = this._t.send;
                    b.classList.remove('chat-bar-stop');
                    if (b.style && b.style.background) { b.style.background = '#1976d2'; }
                }
            }
        }

        private _restoreMessages(parsed: ChatMessage[]): void {
            this.messages = [];
            if (this.messagesEl) { this._clearElement(this.messagesEl); }
            for (let i: number = 0; i < parsed.length; i++) {
                this._addMessageToDOM(parsed[i]);
                this.messages.push(parsed[i]);
            }
            this._scrollToBottom();
        }

        private _addMessageToDOM(msg: ChatMessage): void {
            if (!this.messagesEl) return;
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
            md = md.replace(/<!--(?:PROGRESS|REQID):[\s\S]*?-->/g, '').trim();
            if (!md) return;
            if (typeof marked !== 'undefined') {
                // marked breaks:true 환경에서 인라인 HTML(SVG 등) 안의 줄바꿈은
                // <br> 로 바뀌거나 인라인 HTML 인식이 깨져 태그가 그대로 텍스트로 출력됨.
                // → 시각화 태그(<svg>, <span style=...>) 내부 줄바꿈/연속 공백을 단일 공백으로 정규화.
                let pre: string = this._normalizeInlineHtml(md);
                let html: string = marked.parse(pre);
                html = this._sanitize(html);
                let doc: Document = new DOMParser().parseFromString(html, 'text/html');
                let nodes: NodeList = doc.body.childNodes;
                while (nodes.length > 0) { el.appendChild(nodes[0]); }
            } else {
                let pre2: HTMLPreElement = document.createElement('pre');
                pre2.textContent = md;
                el.appendChild(pre2);
            }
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

        private _scrollToBottom(): void {
            if (this.messagesEl) { this.messagesEl.scrollTop = this.messagesEl.scrollHeight; }
        }

        private _trimHistory(): void {
            let max: number = this.config.MaxHistory || 20;
            while (this.messages.length > max) {
                this.messages.shift();
                if (this.messagesEl && this.messagesEl.firstChild) { this.messagesEl.removeChild(this.messagesEl.firstChild); }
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

            // 안내 라벨 자동 prepend — 진실의 원천은 액션 큐(actions). LLM 본문은 분석만 담당.
            // 액션이 1개 이상일 때만 표시 → 액션 없으면 '아래 버튼' 안내 자체가 안 붙음(거짓 안내 구조적 불가능).
            if (actions.length > 0) {
                let hint = document.createElement('div');
                hint.style.cssText = 'font-size:0.78em;color:#6b7280;margin:8px 0 4px;';
                hint.textContent = actions.length === 1
                    ? '아래 버튼을 클릭하면 실행됩니다:'
                    : '아래 버튼 중 하나를 클릭하세요:';
                lastWrapper.appendChild(hint);
            }

            let btnContainer = document.createElement('div');
            btnContainer.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;';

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
                if (!btnInfo) continue;

                let btn = document.createElement('button');
                btn.style.cssText = 'padding:5px 12px;border:1px solid #4f46e5;border-radius:8px;background:#eef2ff;color:#4f46e5;font-size:0.82em;font-weight:500;cursor:pointer;transition:background 0.15s;';
                btn.textContent = btnInfo.label;
                btn.addEventListener('mouseover', function () { btn.style.background = '#e0e7ff'; });
                btn.addEventListener('mouseout', function () { btn.style.background = '#eef2ff'; });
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
                    cancelBtn.style.cssText = 'display:none;padding:5px 12px;border:1px solid #ef4444;border-radius:8px;background:#fef2f2;color:#ef4444;font-size:0.82em;font-weight:500;cursor:pointer;transition:background 0.15s;';
                    cancelBtn.textContent = cancelInfo.label;
                    cancelBtn.addEventListener('mouseover', function () { cancelBtn.style.background = '#fee2e2'; });
                    cancelBtn.addEventListener('mouseout', function () { cancelBtn.style.background = '#fef2f2'; });
                    (function (act: any, cBtn: HTMLButtonElement, undoFn: Function) {
                        cBtn.addEventListener('click', function () {
                            undoFn();
                            cBtn.style.display = 'none';
                        });
                    })(action, cancelBtn, cancelInfo.undoFn);
                    btnContainer.appendChild(cancelBtn);
                }
            }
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
                    lbl.style.cssText = 'font-size:0.78em;color:#6b7280;margin-bottom:2px;';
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
                    btn.style.cssText = 'padding:5px 12px;border:1px solid #0891b2;border-radius:8px;background:#ecfeff;color:#0e7490;font-size:0.82em;font-weight:500;cursor:pointer;transition:background 0.15s;';
                    btn.textContent = opt;
                    btn.addEventListener('mouseover', function () { btn.style.background = '#cffafe'; });
                    btn.addEventListener('mouseout', function () { btn.style.background = '#ecfeff'; });
                    (function (value: string, clickedBtn: HTMLButtonElement, group: HTMLDivElement) {
                        clickedBtn.addEventListener('click', function () {
                            if (self.isStreaming) return; // 스트리밍 중 중복 전송 방지
                            // 그룹 전체 비활성화 + 선택 강조
                            let allBtns = group.querySelectorAll('button');
                            for (let k = 0; k < allBtns.length; k++) {
                                let b = allBtns[k] as HTMLButtonElement;
                                b.disabled = true;
                                b.style.opacity = '0.5';
                                b.style.cursor = 'default';
                            }
                            clickedBtn.style.background = '#0891b2';
                            clickedBtn.style.color = '#fff';
                            clickedBtn.style.opacity = '1';
                            self.sendMessage(value);
                        });
                    })(opt, btn, btnRow);
                    btnRow.appendChild(btn);
                }

                lastWrapper.appendChild(container);
            }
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
                        // measure: value 숫자 캐스트만, operator 그대로
                        let mv: any = (f.value !== undefined && f.value !== null) ? f.value : f.values;
                        let num = Number(mv);
                        merged.push({
                            fieldName: f.fieldName,
                            filterType: ft,
                            operator: op,
                            value: isNaN(num) ? mv : num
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
                default:
                    return null;
            }
        }

        /** Caption(표시명) → 실제 필드명 변환 */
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
                    }
                } else {
                    // DataGrid: 
                    for(let c=0,c2=ctl.GetColumnCount();c<c2;c++){
                        let fld = ctl.GetField(c);
                        if (fld.Caption === caption || fld.Name === caption) {
                            return fld.Name;
                        }
                    }
                     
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
                        for (let fi = 0; fi < filters.length; fi++) {
                            let f = filters[fi];
                            let fName = this._resolveFieldName(f.fieldName);
                            let fType = f.filterType || 'dimension';
                            let fOp = f.operator || 'In';
                            let fVal = f.value || f.values;
                            if (ctl.Type === 'OlapGrid') {
                                if (fOp === 'NotIn') { ctl.setDimensionFilterNotIn(fName, Array.isArray(fVal) ? fVal : [String(fVal)]); }
                                else { ctl.setDimensionFilterIn(fName, Array.isArray(fVal) ? fVal : [String(fVal)]); }
                            } else {
                                // DataGrid/GroupGrid/TreeGrid
                                let gridFilterType = (fType === 'measure') ? 1 : 0;
                                if (gridFilterType === 1) {
                                    // Measure: 수치 단일 값 + operator(=, >, <, >=, <=, <>)
                                    ctl.AddFilter(fName, gridFilterType, fOp, Number(fVal), true);
                                } else if ((fOp === 'In' || fOp === 'NotIn') && Array.isArray(fVal) && fVal.length > 0) {
                                    // Dimension In/NotIn — AddFilter 가 배열을 한 번에 처리 못함 → 값마다 반복 호출.
                                    // 첫 호출 isAnd=true (다른 필터와 AND), 이후 false (같은 필드 안에서 OR 묶음).
                                    let singleOp = (fOp === 'In') ? '=' : '<>';
                                    for (let vi = 0; vi < fVal.length; vi++) {
                                        ctl.AddFilter(fName, gridFilterType, singleOp, fVal[vi], vi === 0);
                                    }
                                } else {
                                    // 그 외 operator (= / <> / Like 등) 또는 단일 값
                                    let single = Array.isArray(fVal) ? (fVal.length > 0 ? fVal[0] : '') : fVal;
                                    ctl.AddFilter(fName, gridFilterType, fOp, single, true);
                                }
                            }
                        }
                        if (ctl.Type === 'OlapGrid') { ctl.Refresh(); }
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
                        if (ctl.Type === 'OlapGrid') {
                            ctl.ClearFilters();   
                            ctl.clearTopFilter();                         
                            ctl.Refresh();
                        } else {
                            ctl.ClearFilter();
                            //.ctl.Filter();
                        }
                        this.appendMessage("system", this._t.actionClearFilterApplied || "필터가 해제되었습니다.");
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
                            try { tcCol = ctl.GetColumnByFieldName(tcField); } catch (e: any) { }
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
                                try { scfCol = ctl.GetColumnByFieldName(resolvedName); } catch (e: any) { }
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
                                    let col = ctl.GetColumnByFieldName(calcName);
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
