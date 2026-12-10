import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";

(function (global: any) {
    'use strict';

    // ── 인터페이스 ──

    interface PortletItem {
        id: string;
        title: string;
        col: number;
        row: number;
        colSpan: number;
        rowSpan: number;
        color: string;
        icon: string;
        content: string;
        previewUrl: string;
        rowIndex: number;
        dataRow: DataGridRow | null;
        visible: boolean;
        scale: string;
        refreshInterval: number; // 0=중지, 60=1분, 300=5분, 600=10분, 1800=30분, 3600=1시간
    }

    interface CellPos { r: number; c: number; }
    interface SpanInfo { cs: number; rs: number; }

    // ── 메인 컴포넌트 ──

    class PortletLayoutComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private config: any = {};
        private rootEl: HTMLDivElement | null = null;
        private toolbarEl: HTMLDivElement | null = null;
        private boardEl: HTMLDivElement | null = null;
        private gridEl: HTMLDivElement | null = null;
        private portlets: PortletItem[] = [];
        private grid: DataGrid | null = null;
        private lastDataSet: DataSet | null = null;

        private _cols: number = 0;
        private _rows: number = 0;
        private _gap: number = 10;
        private _maxCols: number = 4;
        private _maxRows: number = 4;
        // 열·행 비율 — 양수 배열(예: [6, 4]). null 이면 균등. 길이는 그릴 때 열(행) 수에 맞춘다(_fitSizes).
        private _colSizes: number[] | null = null;
        private _rowSizes: number[] | null = null;
        // 보기 모드 모양 — TransparentCells: 보드·빈 셀·셀 몸통을 투명하게(호스트가 깐 배경이 비친다)
        //                 BoardBackground: 보드에 깔 CSS 배경값(예: linear-gradient(...)). 비면 기본 회색
        private _transparentCells: boolean = false;
        private _boardBackground: string = '';
        // CellMessaging: 셀(iframe)이 부모 창으로 보낸 postMessage 를 다른 셀 전부에 돌린다 — 셀끼리 서로의 창을 몰라도 통신한다.
        //   channel 필드가 있는 메시지만 중계한다(셀끼리 약속한 것). 보낸 셀에는 돌려주지 않는다.
        private _cellMessaging: boolean = false;
        private _messageHandler: ((e: MessageEvent) => void) | null = null;
        // PreviewLoadDelay: 셀 내용(iframe)을 격자를 그린 뒤 몇 ms 뒤에 실을지. 기본 1500 — 편집 중(끌기 · 바꾸기)에 무거운 보고서를
        //   바로 싣지 않으려는 지연이다. 보기 모드 홈 화면처럼 바로 떠야 하면 0 — 그러면 자리 상자(placeholder) 없이 바로 싣는다.
        private _previewLoadDelay: number = 1500;
        private _boardWidth: number = 0;
        private _boardHeight: number = 0;

        // 편집 모드
        private _editMode: boolean = true;
        private _allowEditToggle: boolean = false;
        private _editBtnEl: HTMLDivElement | null = null;
        private _viewBtnEl: HTMLDivElement | null = null;   // 편집 모드 바닥 띠(편집 종료) — _editBtnEl 과 대칭
        private _editEntryLayout: string = '';              // 편집 진입 시점 레이아웃 JSON — 종료 때 변경 여부 판단·"저장 안 함" 복원용
        private _showToolbar: boolean = true;
        private _initialized: boolean = false;
        private _defaultLayoutJson: string = "";

        // 셀 상태
        private _selectedCells: CellPos[] = [];
        private _spanMap: { [key: string]: SpanInfo } = {};
        private _cellMap: { [key: string]: number } = {};

        // 그리드 피커 상태
        private _pickerOpen: boolean = false;

        // 셀 드래그 상태 (mousedown 방식)
        private _cellDragSource: { r: number; c: number; idx: number } | null = null;
        private _cellDragGhost: HTMLDivElement | null = null;
        private _cellDragMoveHandler: ((e: MouseEvent) => void) | null = null;
        private _cellDragUpHandler: ((e: MouseEvent) => void) | null = null;
        private _cellDragCellRects: { row: number; col: number; left: number; top: number; right: number; bottom: number }[] = [];
        private _cellDragStarted: boolean = false;
        private _cellDragStartX: number = 0;
        private _cellDragStartY: number = 0;

        // 리사이즈 상태
        private _resizing: {
            row: number; col: number;
            cellRects: { row: number; col: number; left: number; top: number; right: number; bottom: number }[];
            lastTargetR: number; lastTargetC: number;
        } | null = null;
        private _resizePreviewEl: HTMLDivElement | null = null;
        private _resizeMoveHandler: ((e: MouseEvent) => void) | null = null;
        private _resizeUpHandler: ((e: MouseEvent) => void) | null = null;

        // ── Portal 오버레이 (Shadow DOM 가림 방지용, document.body에 append) ──
        private _portalOverlays: HTMLElement[] = [];
        private _expandOverlay: HTMLDivElement | null = null;
        private _replaceOverlay: HTMLDivElement | null = null;
        private _layoutFormOverlay: HTMLDivElement | null = null;

        // ── 이벤트 ──
        OnPortletMoving: ((args: { id: string, fromCol: number, fromRow: number, toCol: number, toRow: number, colSpan: number, rowSpan: number, cancel: boolean }) => void) | null = null;
        OnPortletMoved: ((args: { id: string, col: number, row: number, colSpan: number, rowSpan: number, dataRow: DataGridRow | null }) => void) | null = null;
        OnPortletClick: ((args: { id: string, title: string, dataRow: DataGridRow | null }) => void) | null = null;
        OnPortletClose: ((args: { id: string, title: string, dataRow: DataGridRow | null, cancel: boolean }) => void) | null = null;
        OnLayoutChanged: ((args: { cols: number, rows: number, gap: number, spanMap: { [key: string]: string }, cellMap: { [key: string]: string }, colSizes: number[] | null, rowSizes: number[] | null }) => void) | null = null;
        OnCellSelectionChanged: ((args: { selectedCells: CellPos[] }) => void) | null = null;
        /** 빈 셀 클릭 시 추가 요청 이벤트 */
        OnCellAddRequest: ((args: { row: number, col: number }) => void) | null = null;
        /** 셀 컨텍스트 메뉴 액션 이벤트 */
        OnCellAction: ((args: { action: string, row: number, col: number, portlet: PortletItem | null }) => void) | null = null;
        /** 외부 컴포넌트에서 셀에 드롭 시 이벤트 */
        OnExternalDrop: ((args: { row: number, col: number, candidate: any }) => void) | null = null;

        // 외부 드롭 후보 데이터
        private _dropCandidate: any = null;

        /** 셀 포틀릿 교체 요청 이벤트 */
        OnReplaceRequest: ((args: { row: number, col: number, currentPortlet: PortletItem }) => void) | null = null;
        OnCellDragStart: (() => void) | null = null;
        OnCellDragEnd: (() => void) | null = null;
        /** 개인화 저장 요청 이벤트 */
        OnSaveUserLayout: ((args: { layoutJson: string }) => void) | null = null;
        /** 개인화 초기화 요청 이벤트 */
        OnResetUserLayout: (() => void) | null = null;
        /** View/Edit 모드 전환 이벤트 */
        OnModeChanged: ((args: { editMode: boolean }) => void) | null = null;

        // ── 플랫폼 참조 (자동 감지) ──
        private _matrix: any = null;           // window.Matrix
        private _viewer: any = null;           // window.Matrix
        private _audFullPath: string = '';     // AUD.GlobalConfig.AUD7_FULL_PATH
        private _isDesigner: boolean = false;  // viewer.Mode === 0 (Edit)
        private _reportCode: string = '';      // 보고서 코드
        private _saveTimer: any = null;        // autoSave 디바운스 타이머
        private _isSaving: boolean = false;    // 저장 중 플래그
        private _ecRef: any = null;            // ExternalComponent (mSetting 보유) 참조
        private _componentName: string = '*'; // ExternalComponent 컨트롤 이름
        private _hasUserLayout: boolean = false; // 현재 사용자의 개인화 저장 여부
        private _hasRun: boolean = false; // 최초 실행 완료 여부 (Designer는 실행 버튼 시점, Viewer는 init 시점)
        private _userLayoutBadgeEl: HTMLSpanElement | null = null; // 툴바 배지 엘리먼트

        /**
         * audframework 협업 플래그 — DataSource 없어도 DoRefresh 대상에 포함 요청.
         * AUD core가 `ec.mBridge.HasDataSource()` 호출 결과가 `false`이면 선별 조건을 완화함.
         * (audframework의 동명 enum `enControlSupport.HasDataSource`와는 별개)
         */
        public HasDataSource(): boolean { return false; }

        // ── 플랫폼 필수 메서드 ──

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = config || {};
            this._cols = Math.min(parseInt(this.config.Columns, 10) || 0, 12);
            this._rows = Math.min(parseInt(this.config.Rows, 10) || 0, 12);
            this._gap = parseInt(this.config.Gap, 10) || 10;
            this._maxCols = Math.min(parseInt(this.config.MaxColumns, 10) || 4, 12);
            this._maxRows = Math.min(parseInt(this.config.MaxRows, 10) || 4, 12);
            this._colSizes = this._parseSizes(this.config.ColumnSizes);
            this._rowSizes = this._parseSizes(this.config.RowSizes);
            this._editMode = this.config.EditMode !== 'false';
            this._showToolbar = this.config.ShowToolbar !== 'false';
            this._transparentCells = this._isTrue(this.config.TransparentCells);
            this._boardBackground = String(this.config.BoardBackground || '').trim();
            this._cellMessaging = this._isTrue(this.config.CellMessaging);
            this._previewLoadDelay = this._parseDelay(this.config.PreviewLoadDelay);
            this._initialized = this._cols > 0 && this._rows > 0;

            // ── 플랫폼 참조 자동 감지 ──
            this._detectPlatform();

            this.rootEl = document.createElement('div');
            this.rootEl.className = 'portlet-root';
            container.appendChild(this.rootEl);
            // 뷰어로 확정된 경우에만 보기 모드로 시작한다. Mode 를 못 읽은 경우는 기존 흐름(편집 기본값 → _runFirstTime 에서 전환)에 맡긴다.
            if (this._viewer && this._viewer.Mode !== undefined && !this._isDesigner) {
                this._editMode = false;
                this.rootEl.classList.add('view-mode');
            }

            // 툴바는 applyMode()에서 Edit 모드일 때만 생성 (깜빡임 방지)

            this.boardEl = document.createElement('div');
            this.boardEl.className = 'portlet-board';
            this.rootEl.appendChild(this.boardEl);
            this._applyAppearance();
            var selfMsg = this;
            this._messageHandler = function (e: MessageEvent) { selfMsg._relayCellMessage(e); };
            window.addEventListener('message', this._messageHandler);

            // 초기화 안 됐으면 프리셋 선택 화면 표시
            if (!this._initialized) {
                this._showPresetSelect();
            }

            // Deserialize가 호출되지 않는 경우(신규 추가) 대비: 지연 후 모드 설정
            // Deserialize가 먼저 호출되면 _initDone 플래그로 중복 방지
            var self = this;
            setTimeout(function () {
                if (!(self as any)._initDone) {
                    self._initAfterDeserialize();
                }
            }, 100);
        }

        Resize(width: number, height: number): void {
            this._boardWidth = width;
            this._boardHeight = height;
            if (this.rootEl) {
                this.rootEl.style.width = width + 'px';
                this.rootEl.style.height = height + 'px';
            }
            // 그리드가 이미 존재하면 행 높이만 재계산 (_render 스킵 → iframe 리로드 방지)
            if (this._initialized && this.gridEl && this.boardEl) {
                var isViewMode = this.rootEl && this.rootEl.classList.contains('view-mode');
                var boardH = this.boardEl.clientHeight - (isViewMode ? this._gap * 2 : 32);
                var toolbarH2 = (!isViewMode && this._showToolbar && this._editMode) ? 38 : 0;
                var addRowH2 = (!isViewMode && this._editMode && this._rows < this._maxRows) ? 48 : 0;
                var availH = Math.max(100, boardH - addRowH2);
                this._applyGridTemplate(availH);
                this._rescaleAllWrappers();
                return;
            }
            if (this._initialized) this._render();
        }

        Dispose(): void {
            // 초기화 플래그 리셋
            (this as any)._initDone = false;
            this._hasRun = false;
            if (this._messageHandler) {
                window.removeEventListener('message', this._messageHandler);
                this._messageHandler = null;
            }
            // 모든 셀 주기 타이머 정리
            this._clearAllRefreshTimers();
            // Portal overlay 정리 (body에 append된 팝업들)
            this._removeAllPortalOverlays();
            this._activeOverlay = null;
            this._expandOverlay = null;
            this._replaceOverlay = null;
            this._layoutFormOverlay = null;
            this._selectModalOverlay = null;
            if (this.container) {
                while (this.container.firstChild) this.container.removeChild(this.container.firstChild);
            }
            this.container = null;
            this.rootEl = null;
            this.toolbarEl = null;
            this.boardEl = null;
            this.gridEl = null;
            this.portlets = [];
            this.grid = null;
            this.lastDataSet = null;
            this.OnPortletMoving = null;
            this.OnCellDragStart = null;
            this.OnCellDragEnd = null;
            this.OnPortletMoved = null;
            this.OnPortletClick = null;
            this.OnPortletClose = null;
            this.OnLayoutChanged = null;
            this.OnCellSelectionChanged = null;
            this.OnCellAddRequest = null;
            this.OnCellAction = null;
            this.OnExternalDrop = null;
            this.OnReplaceRequest = null;
            this._dropCandidate = null;
            // 플랫폼 참조 정리
            if (this._saveTimer) clearTimeout(this._saveTimer);
            this._saveTimer = null;
            this._matrix = null;
            this._viewer = null;
            this._ecRef = null;
        }

        // ── Portal 패턴: Shadow DOM 가림 방지를 위해 오버레이를 document.body에 append ──

        /**
         * Portal CSS를 문서에 1회 주입. `.plc-portal` 네임스페이스로 스코핑.
         * 기존 Shadow DOM 내부 CSS(portletLayoutComponent.css)는 유지하되,
         * body에 append된 오버레이는 이 전역 CSS로 스타일이 적용됨.
         */
        private _ensurePortalStyle(): void {
            if (document.getElementById('portlet-layout-portal-style')) return;
            const style = document.createElement('style');
            style.id = 'portlet-layout-portal-style';
            // 원본 portletLayoutComponent.css의 5개 오버레이 관련 규칙을 .plc-portal 네임스페이스로 포팅.
            // Shadow DOM 외부(document.body)에 append되므로 내부 CSS가 적용되지 않아, 여기에 동등 규칙을 재정의.
            style.textContent = [
                /* 공통 base: Portal overlay는 전역 모달. fixed 덮기 + 최상위 z-index */
                '.plc-portal{position:fixed !important;top:0;left:0;right:0;bottom:0;z-index:2147483000 !important;}',
                /* fadeIn/scaleIn/confirmSlideIn 애니메이션 (원본에서 차용) */
                '@keyframes plcFadeIn{from{opacity:0}to{opacity:1}}',
                '@keyframes plcScaleIn{from{opacity:0;transform:scale(0.96)}to{opacity:1;transform:scale(1)}}',
                '@keyframes plcConfirmSlideIn{from{opacity:0;transform:translateY(-12px) scale(0.97)}to{opacity:1;transform:translateY(0) scale(1)}}',

                /* ── 레이아웃 설정 오버레이 ── */
                '.plc-portal.layout-form-overlay{background:rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;}',
                '.plc-portal .layout-form-card{background:#fff;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,0.15);padding:24px;min-width:260px;}',
                '.plc-portal .layout-form-card h4{margin:0 0 16px 0;font-size:14px;font-weight:700;color:#333;}',
                '.plc-portal .layout-form-card .form-row{display:flex;align-items:center;margin-bottom:12px;gap:10px;}',
                '.plc-portal .layout-form-card .form-row label{width:36px;font-size:12px;font-weight:600;color:#555;flex-shrink:0;}',
                '.plc-portal .layout-form-card .form-row select{flex:1;height:30px;padding:0 8px;border:1px solid #ddd;border-radius:4px;font-size:12px;color:#333;background:#fff;cursor:pointer;}',
                '.plc-portal .layout-form-card .form-row select:focus{outline:none;border-color:#1976d2;box-shadow:0 0 0 2px rgba(25,118,210,0.15);}',
                '.plc-portal .layout-form-card .form-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;}',
                '.plc-portal .layout-form-card .form-actions button{height:32px;padding:0 16px;border:1px solid #ddd;border-radius:6px;background:#fff;color:#555;font-size:12px;cursor:pointer;transition:background 0.15s,border-color 0.15s;}',
                '.plc-portal .layout-form-card .form-actions button:hover{background:#f5f5f5;}',
                '.plc-portal .layout-form-card .form-actions .btn-apply{background:#1976d2;border-color:#1976d2;color:#fff;font-weight:600;}',
                '.plc-portal .layout-form-card .form-actions .btn-apply:hover{background:#1565c0;}',

                /* ── 확대 오버레이 ── */
                '.plc-portal.expand-overlay{background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;}',
                '.plc-portal .expand-card{background:#fff;border-radius:3px;box-shadow:0 2px 12px rgba(0,0,0,0.2);width:80%;height:80%;display:flex;flex-direction:column;overflow:hidden;}',
                '.plc-portal .expand-header{padding:10px 16px;border-bottom:1px solid #eee;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;gap:8px;user-select:none;}',
                '.plc-portal .expand-title{flex:1;font-weight:700;font-size:14px;color:#1e3a5f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0;}',
                '.plc-portal .expand-close{width:24px;height:24px;border:none;background:none;cursor:pointer;color:#999;font-size:18px;border-radius:3px;display:flex;align-items:center;justify-content:center;}',
                '.plc-portal .expand-close:hover{background:#f0f0f0;color:#333;}',
                '.plc-portal .expand-body{flex:1;overflow:hidden;}',
                '.plc-portal .expand-body iframe{width:100%;height:100%;border:none;}',

                /* ── 교체 모달 ── */
                '.plc-portal.replace-overlay{background:rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;animation:plcFadeIn 0.15s ease;}',
                '.plc-portal .replace-card{background:#fff;border-radius:12px;box-shadow:0 12px 48px rgba(0,0,0,0.2);width:360px;max-height:70%;display:flex;flex-direction:column;overflow:hidden;animation:plcScaleIn 0.2s ease;}',
                '.plc-portal .replace-header{display:flex;align-items:center;justify-content:space-between;height:44px;min-height:44px;padding:0 16px;background:#fafbfc;border-bottom:1px solid #eaecef;font-weight:700;font-size:14px;color:#333;}',
                '.plc-portal .replace-current{padding:10px 16px;background:#f8f9fa;border-bottom:1px solid #eee;font-size:12px;color:#555;display:flex;align-items:center;gap:6px;}',
                '.plc-portal .replace-label{color:#999;font-size:11px;}',
                '.plc-portal .replace-list{flex:1;overflow-y:auto;padding:8px;}',
                '.plc-portal .replace-empty{padding:24px;text-align:center;color:#999;font-size:13px;}',
                '.plc-portal .replace-item{display:flex;align-items:center;gap:8px;width:100%;padding:10px 12px;margin-bottom:4px;border:1px solid #eee;border-left:3px solid #1565c0;border-radius:6px;background:#fff;cursor:pointer;text-align:left;font-size:12px;transition:background 0.12s,border-color 0.12s,box-shadow 0.12s;}',
                '.plc-portal .replace-item:hover{background:#e3f2fd;border-color:#90caf9;box-shadow:0 1px 4px rgba(0,0,0,0.06);}',
                '.plc-portal .replace-item-title{flex:1;font-weight:600;color:#333;}',
                '.plc-portal .replace-item-id{font-size:10px;color:#aaa;}',

                /* ── 확인 다이얼로그 ── */
                '.plc-portal.confirm-overlay{background:rgba(20,35,60,0.35);display:flex;justify-content:center;align-items:center;backdrop-filter:blur(3px);}',
                '.plc-portal .confirm-dialog{background:#fff;border-radius:3px;width:380px;box-shadow:0 2px 8px rgba(0,0,0,0.15);overflow:hidden;animation:plcConfirmSlideIn 0.2s ease;border:1px solid #d5d5d5;}',
                '.plc-portal .confirm-dialog-header{padding:20px 24px 0;display:flex;align-items:center;gap:10px;}',
                '.plc-portal .confirm-dialog-icon{width:36px;height:36px;border-radius:50%;background:rgba(42,75,120,0.08);display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
                '.plc-portal .confirm-dialog-icon svg{width:20px;height:20px;}',
                '.plc-portal .confirm-dialog-title{font-size:16px;font-weight:700;color:#1e3a5f;}',
                '.plc-portal .confirm-dialog-body{padding:14px 24px 8px;}',
                '.plc-portal .confirm-dialog-msg{font-size:13px;color:#555;line-height:1.5;margin:0 0 10px;}',
                '.plc-portal .confirm-dialog-items{display:flex;flex-direction:column;gap:6px;max-height:180px;overflow-y:auto;padding-right:4px;}',
                '.plc-portal .confirm-dialog-items::-webkit-scrollbar{width:4px;}',
                '.plc-portal .confirm-dialog-items::-webkit-scrollbar-thumb{background:rgba(42,75,120,0.2);border-radius:2px;}',
                '.plc-portal .confirm-item-card{background:rgba(42,75,120,0.03);border-radius:8px;padding:8px 12px;border:1px solid rgba(42,75,120,0.07);display:flex;align-items:center;gap:10px;flex-shrink:0;}',
                '.plc-portal .confirm-item-icon{width:28px;height:28px;border-radius:6px;background:rgba(42,75,120,0.08);display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
                '.plc-portal .confirm-item-icon svg{width:14px;height:14px;}',
                '.plc-portal .confirm-item-info{display:flex;flex-direction:column;gap:1px;min-width:0;}',
                '.plc-portal .confirm-item-name{font-size:13px;font-weight:600;color:#1e3a5f;}',
                '.plc-portal .confirm-dialog-footer{padding:14px 24px 20px;display:flex;justify-content:flex-end;gap:8px;}',
                '.plc-portal .confirm-dialog-footer button{padding:8px 20px;border-radius:3px;font-size:13px;font-weight:600;cursor:pointer;transition:all 0.15s;border:none;}',
                '.plc-portal .confirm-btn-cancel{background:#f0f1f3;color:#555;}',
                '.plc-portal .confirm-btn-cancel:hover{background:#e2e4e8;}',
                '.plc-portal .confirm-btn-ok{background:#2a4b78;color:#fff;}',
                '.plc-portal .confirm-btn-ok:hover{background:#1e3a5f;}',
                '.plc-portal .confirm-replace-card{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#f8f9fb;border:1px solid #eee;border-radius:3px;margin-bottom:4px;}',
                '.plc-portal .confirm-replace-card .replace-ico{width:32px;height:32px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;background:rgba(42,75,120,0.06);}',
                '.plc-portal .confirm-replace-card .replace-info{flex:1;min-width:0;}',
                '.plc-portal .confirm-replace-card .replace-name{font-size:13px;font-weight:700;color:#333;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
                '.plc-portal .confirm-replace-card .replace-code{font-size:9px;color:#999;font-family:\'SF Mono\',Consolas,monospace;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
                '.plc-portal .confirm-replace-card .replace-label{font-size:8px;font-weight:700;padding:2px 8px;border-radius:2px;flex-shrink:0;text-transform:uppercase;letter-spacing:0.3px;}',
                '.plc-portal .confirm-replace-card .replace-label.old{background:#ffebee;color:#c62828;}',
                '.plc-portal .confirm-replace-card .replace-label.new{background:#e8f5e9;color:#2e7d32;}',
                '.plc-portal .confirm-replace-arrow{text-align:center;color:#bbb;font-size:16px;margin:2px 0;line-height:1;}',

                /* ── 보고서 선택 모달 ── */
                '.plc-portal.select-modal-overlay{background:rgba(20,35,60,0.35);display:flex;justify-content:center;align-items:center;backdrop-filter:blur(2px);}',
                '.plc-portal .select-modal{background:#fff;border-radius:3px;width:80%;height:80%;box-shadow:0 2px 8px rgba(0,0,0,0.15);overflow:hidden;display:flex;flex-direction:column;border:1px solid #d5d5d5;}',
                '.plc-portal .select-modal-header{padding:12px 16px;border-bottom:1px solid #eee;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;}',
                '.plc-portal .select-modal-header h3{margin:0;font-size:15px;color:#1e3a5f;font-weight:700;}',
                '.plc-portal .select-modal-header-actions{display:flex;align-items:center;gap:8px;}',
                '.plc-portal .select-modal-select-btn{padding:6px 16px;border-radius:3px;border:none;background:#ccc;color:#fff;cursor:default;font-size:12px;font-weight:600;transition:all 0.15s;}',
                '.plc-portal .select-modal-select-btn.active{background:#2a4b78;cursor:pointer;}',
                '.plc-portal .select-modal-select-btn.active:hover{background:#1e3a5f;}',
                '.plc-portal .select-modal-close{width:28px;height:28px;border-radius:3px;border:none;background:rgba(42,75,120,0.06);cursor:pointer;font-size:16px;color:#7a8ea8;transition:all 0.15s;display:flex;align-items:center;justify-content:center;}',
                '.plc-portal .select-modal-close:hover{background:rgba(42,75,120,0.12);color:#2a4b78;}',
                '.plc-portal .select-modal-content{display:flex;flex:1;min-height:0;overflow:hidden;}',
                '.plc-portal .select-modal-left{width:280px;min-width:280px;border-right:1px solid #eee;display:flex;flex-direction:column;overflow:hidden;flex-shrink:0;}',
                '.plc-portal .select-modal-search{padding:6px 8px;flex-shrink:0;border-bottom:1px solid #eee;position:relative;}',
                '.plc-portal .select-modal-search input{width:100%;padding:6px 10px 6px 28px;border:1px solid #dde3ea;border-radius:4px;font-size:11px;color:#333;outline:none;background:#f8f9fa;box-sizing:border-box;}',
                '.plc-portal .select-modal-search input:focus{border-color:#90caf9;background:#fff;}',
                '.plc-portal .select-modal-search input::placeholder{color:#bbb;}',
                '.plc-portal .select-modal-search-ico{position:absolute;left:14px;top:50%;transform:translateY(-50%);width:14px;height:14px;stroke:#999;fill:none;stroke-width:2;}',
                '.plc-portal .select-modal-tree{flex:1;min-height:0;overflow-y:auto;padding:4px 0;}',
                '.plc-portal .select-modal-tree::-webkit-scrollbar{width:4px;}',
                '.plc-portal .select-modal-tree::-webkit-scrollbar-thumb{background:rgba(42,75,120,0.15);border-radius:2px;}',
                '.plc-portal .select-modal-folder{display:flex;align-items:center;gap:4px;padding:4px 8px;cursor:pointer;border:none;background:none;width:100%;text-align:left;transition:background 0.1s;font-size:12px;font-weight:600;color:#1e3a5f;}',
                '.plc-portal .select-modal-folder:hover{background:#f3f4f6;}',
                '.plc-portal .select-modal-folder img{width:16px;height:16px;object-fit:contain;}',
                '.plc-portal .select-modal-folder-arrow{width:10px;height:10px;stroke:#999;fill:none;stroke-width:3;transition:transform 0.2s;flex-shrink:0;}',
                '.plc-portal .select-modal-folder-arrow.open{transform:rotate(90deg);}',
                '.plc-portal .select-modal-report{display:flex;align-items:center;gap:6px;padding:4px 8px;cursor:pointer;border:none;background:none;width:100%;text-align:left;transition:background 0.1s;font-size:11px;color:#374151;border-radius:3px;}',
                '.plc-portal .select-modal-report:hover{background:#f0f4f8;}',
                '.plc-portal .select-modal-report.selected{background:#e8f0fe;color:#1a56db;}',
                '.plc-portal .select-modal-report img{width:16px;height:16px;object-fit:contain;}',
                '.plc-portal .select-modal-right{flex:1;min-width:0;display:flex;flex-direction:column;position:relative;overflow:hidden;background:#fafbfc;}',
                '.plc-portal .select-modal-right iframe{width:100%;height:100%;border:none;}',
                '.plc-portal .select-modal-preview-header{display:flex;align-items:center;gap:8px;padding:8px 14px;border-bottom:1px solid #eee;background:#fff;flex-shrink:0;}',
                '.plc-portal .select-modal-preview-header img{width:16px;height:16px;object-fit:contain;flex-shrink:0;}',
                '.plc-portal .select-modal-preview-header > div{display:flex;flex-direction:column;align-items:flex-start;min-width:0;}',
                '.plc-portal .select-modal-preview-title{font-size:13px;font-weight:700;color:#1e3a5f;line-height:1.3;margin:0;padding:0;text-indent:0;}',
                '.plc-portal .select-modal-preview-code{font-size:9px;color:#999;font-family:\'SF Mono\',Consolas,monospace;line-height:1.3;margin:0;padding:0;text-indent:0;}',
                '.plc-portal .select-modal-preview-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;}',
                '.plc-portal .select-modal-preview-empty .empty-title{font-size:15px;font-weight:700;color:#2a4b78;}',
                '.plc-portal .select-modal-preview-empty .empty-sub{font-size:11px;color:#8a9bb2;text-align:center;line-height:1.5;}',
                '.plc-portal .select-modal-info-bar{padding:8px 14px;border-top:1px solid #eee;background:#fafbfc;flex-shrink:0;display:flex;align-items:center;gap:8px;}',
                '.plc-portal .select-modal-info-bar img{width:16px;height:16px;object-fit:contain;}',
                '.plc-portal .select-modal-info-name{font-size:13px;font-weight:600;color:#1e3a5f;}',
                '.plc-portal .select-modal-info-code{font-size:10px;color:#999;font-family:\'SF Mono\',Consolas,monospace;margin-left:auto;}',
                '.plc-portal .select-modal-info-btn{padding:6px 14px;border-radius:3px;border:none;background:#2a4b78;color:#fff;cursor:pointer;font-size:11px;font-weight:600;flex-shrink:0;}',
                '.plc-portal .select-modal-info-btn:hover{background:#1e3a5f;}',
                '.plc-portal .select-modal-folder-children{overflow:hidden;transition:max-height 0.25s ease-out;}',

                /* cell-icon은 replace/expand 내부에서 쓰임 */
                '.plc-portal .cell-icon{display:inline-flex;align-items:center;justify-content:center;}'
            ].join('\n');
            document.head.appendChild(style);
        }

        /** overlay를 document.body에 append하고 Portal 추적. */
        private _appendOverlayToBody(overlay: HTMLElement): void {
            this._ensurePortalStyle();
            if (!overlay) return;
            if (overlay.classList) overlay.classList.add('plc-portal');
            else overlay.className += ' plc-portal';
            document.body.appendChild(overlay);
            if (!this._portalOverlays) this._portalOverlays = [];
            if (this._portalOverlays.indexOf(overlay) < 0) this._portalOverlays.push(overlay);
        }

        /** 특정 Portal overlay 제거 + 추적 해제. */
        private _removePortalOverlay(overlay: HTMLElement | null): void {
            if (!overlay) return;
            if (overlay.parentElement) overlay.parentElement.removeChild(overlay);
            if (this._portalOverlays) {
                const idx = this._portalOverlays.indexOf(overlay);
                if (idx >= 0) this._portalOverlays.splice(idx, 1);
            }
        }

        /** 이 인스턴스의 모든 Portal overlay 제거 (Dispose 등). */
        private _removeAllPortalOverlays(): void {
            if (!this._portalOverlays) return;
            for (let i = this._portalOverlays.length - 1; i >= 0; i--) {
                const ov = this._portalOverlays[i];
                if (ov && ov.parentElement) ov.parentElement.removeChild(ov);
            }
            this._portalOverlays = [];
        }

        // ── 데이터 바인딩 ──

        setGrid(grid: DataGrid): void {
            this.grid = grid;
            const _this = this;
            grid.OnDataChanged = function (sender: any) {
                if (!_this.grid || sender.Name !== _this.grid.Name) return;
                _this._loadFromGrid();
            };
            if (grid.GetRowCount() > 0) this._loadFromGrid();
        }

        ApplyDataSource(ds: DataSet): void {
            if (this._isDesigner && !this._hasRun) this._runFirstTime();
            if (!ds || !this.boardEl || ds.GetTableCount() === 0) return;
            this.lastDataSet = ds;
            this._loadFromDataTable(ds.GetTable(0));
        }

        Update(): void {
            if (this._isDesigner && !this._hasRun) this._runFirstTime();
            if (this.grid && this.grid.GetRowCount() > 0) this._loadFromGrid();
            else if (this.lastDataSet && this.lastDataSet.GetTableCount() > 0) this._loadFromDataTable(this.lastDataSet.GetTable(0));
        }

        /**
         * 실행 버튼(DoRefresh) 훅 — audframework core에서 ExternalComponent.Refresh() 내부 호출.
         * @param {Function} [onComplete] - 모든 셀 iframe 내부 데이터 재조회 완료 시 호출 (선택)
         */
        Refresh(onComplete?: (result: any) => void): void {
            if (!this._hasRun) {
                this._runFirstTime();
                if (typeof onComplete === 'function') onComplete({ Success: true });
                return;
            }
            this._checkUserLayoutExists();
            this._refreshAllCellIframes(function (result: any) {
                if (typeof onComplete === 'function') onComplete(result);
            });
        }

        /**
         * 각 셀 iframe 내부의 AUD Viewer에 DoRefresh 전파하고,
         * 모든 내부 Viewer의 OnExecuteEnd 완료 시 onComplete 콜백 호출.
         */
        private _refreshAllCellIframes(onComplete: (result: any) => void): void {
            var iframes = this.gridEl ? this.gridEl.querySelectorAll('iframe.cell-preview-iframe') : ([] as any);
            if (iframes.length === 0) {
                if (typeof onComplete === 'function') onComplete({ Success: true });
                return;
            }
            var pending = 0;
            var finished = false;
            var done = function (result?: any) {
                if (finished) return;
                finished = true;
                if (typeof onComplete === 'function') onComplete(result || { Success: true });
            };
            var step = function () {
                pending--;
                if (pending <= 0) done();
            };
            for (var i = 0; i < iframes.length; i++) {
                pending++;
                this._refreshSingleIframe(iframes[i] as HTMLIFrameElement, step);
            }
            // 안전장치: 10초 내 완료 못 받으면 강제 완료 처리
            setTimeout(function () { done(); }, 10000);
        }

        /** 단일 iframe 내부에 DoRefresh 전파 후 완료 시 step() 호출 */
        private _refreshSingleIframe(iframeEl: HTMLIFrameElement, step: () => void): void {
            try {
                var w: any = iframeEl.contentWindow;
                if (!w || !w.AUD || typeof w.AUD.DoRefresh !== 'function') {
                    step();
                    return;
                }
                var innerViewer = (typeof w.AUD.GetMainViewer === 'function') ? w.AUD.GetMainViewer() : null;
                if (innerViewer) {
                    var prevOnExecuteEnd = innerViewer.OnExecuteEnd;
                    var called = false;
                    innerViewer.OnExecuteEnd = function (args: any) {
                        try { if (typeof prevOnExecuteEnd === 'function') prevOnExecuteEnd.call(innerViewer, args); } catch (e) { }
                        innerViewer.OnExecuteEnd = prevOnExecuteEnd; // 1회 해제
                        if (!called) { called = true; step(); }
                    };
                    w.AUD.DoRefresh(null);
                } else {
                    // 내부 Viewer 접근 불가 시 즉시 완료 처리
                    w.AUD.DoRefresh(null);
                    step();
                }
            } catch (e) {
                step();
            }
        }

        setConfig(overrides: any): void {
            if (!overrides) return;
            for (let key in overrides) { if (overrides.hasOwnProperty(key)) this.config[key] = overrides[key]; }
            this._cols = parseInt(this.config.Columns, 10) || this._cols;
            this._rows = parseInt(this.config.Rows, 10) || this._rows;
            this._gap = parseInt(this.config.Gap, 10) || 10;
            this._maxCols = parseInt(this.config.MaxColumns, 10) || 4;
            this._maxRows = parseInt(this.config.MaxRows, 10) || 4;
            if (overrides.ColumnSizes !== undefined) this._colSizes = this._parseSizes(this.config.ColumnSizes);
            if (overrides.RowSizes !== undefined) this._rowSizes = this._parseSizes(this.config.RowSizes);
            this._editMode = this.config.EditMode !== 'false';
            this._showToolbar = this.config.ShowToolbar !== 'false';
            if (overrides.TransparentCells !== undefined) this._transparentCells = this._isTrue(this.config.TransparentCells);
            if (overrides.BoardBackground !== undefined) this._boardBackground = String(this.config.BoardBackground || '').trim();
            if (overrides.CellMessaging !== undefined) this._cellMessaging = this._isTrue(this.config.CellMessaging);
            if (overrides.PreviewLoadDelay !== undefined) this._previewLoadDelay = this._parseDelay(this.config.PreviewLoadDelay);
            this._applyAppearance();
        }

        // 옵션 값은 문자열('0' · '1500')로 온다. 비거나 숫자가 아니면 기본 1500, 음수는 0.
        private _parseDelay(v: any): number {
            if (v === undefined || v === null || String(v).trim() === '') return 1500;
            var n = parseInt(v, 10);
            if (isNaN(n)) return 1500;
            return Math.max(0, n);
        }
        setPreviewLoadDelay(ms: any): void { this._previewLoadDelay = this._parseDelay(ms); }

        // ── 셀 간 메시지 중계 (옵션 CellMessaging) ──
        setCellMessaging(on: any): void { this._cellMessaging = this._isTrue(on); }
        private _relayCellMessage(e: MessageEvent): void {
            if (!this._cellMessaging || !this.rootEl) return;
            var d = e.data;
            if (!d || typeof d !== 'object' || !d.channel) return;
            var frames = this.rootEl.querySelectorAll('iframe');
            var fromCell = false, i: number;
            for (i = 0; i < frames.length; i++) {
                if (frames[i].contentWindow && frames[i].contentWindow === e.source) { fromCell = true; break; }
            }
            if (!fromCell) return;
            for (i = 0; i < frames.length; i++) {
                var w = frames[i].contentWindow;
                if (!w || w === e.source) continue;
                try { w.postMessage(d, '*'); } catch (err) { }
            }
        }

        // 옵션 값은 디자이너에서 문자열('true')로, 스크립트에서 불리언으로 온다.
        private _isTrue(v: any): boolean { return v === true || v === 'true'; }

        // ── 보기 모드 모양 ──
        // 투명 셀은 CSS 클래스(transparent-cells)로, 보드 배경은 인라인 스타일로 건다. 둘 다 보고서 스크립트에서도 바꿀 수 있다.
        setTransparentCells(on: any): void { this._transparentCells = this._isTrue(on); this._applyAppearance(); }
        setBoardBackground(css: string): void { this._boardBackground = String(css || '').trim(); this._applyAppearance(); }
        private _applyAppearance(): void {
            if (this.rootEl) this.rootEl.classList.toggle('transparent-cells', this._transparentCells);
            if (this.boardEl) {
                // !important 로 건다 — 보고서 스크립트가 Shadow DOM 에 넣은 'background: transparent !important'(AI_PORTAL_INIT 방식)보다
                // 관리자가 옵션으로 준 배경이 앞서야 한다. 비면 지워서 CSS 기본값(#f0f2f5 · TransparentCells 면 투명)으로 돌아간다.
                if (this._boardBackground) this.boardEl.style.setProperty('background', this._boardBackground, 'important');
                else this.boardEl.style.removeProperty('background');
            }
        }

        getConfig(): any { return this.config; }
        GetValue(): string[] { return [JSON.stringify(this._getLayout())]; }
        SetValue(values: string[]): void { if (values && values.length > 0) { try { this._applyLayout(JSON.parse(values[0])); } catch (e) { } } }
        Serialize(target: any): void { if (target) target.layout = this._getLayout(); }
        Deserialize(source: any): void {
            if (source && source.layout) {
                if (!this._defaultLayoutJson) this._defaultLayoutJson = JSON.stringify(source.layout);
                this._applyLayout(source.layout);
            }
            // Deserialize 완료 후 개인화 로드 + 모드 자동 설정
            this._initAfterDeserialize();
        }

        /** Deserialize 이후 개인화 로드 및 모드 자동 설정 */
        private _initAfterDeserialize(): void {
            // 중복 호출 방지 (Create의 setTimeout과 Deserialize 둘 다에서 호출될 수 있음)
            if ((this as any)._initDone) return;
            (this as any)._initDone = true;

            // 플랫폼 참조 재감지 (Create 시점에 못 찾았을 수 있음)
            this._ensurePlatform();
            this._findEcRef();

            var self = this;

            // Designer: 툴바 표시 + 편집 기능 활성화, iframe 로드만 실행 대기
            if (this._isDesigner) {
                // 그리드/CardList 연결 (툴바 기능에 필요)
                var _scriptMatrixD = this._matrix || (this._viewer && (this._viewer.ScriptMatrix || this._viewer.mScriptMatrix)) || null;
                if (!this.grid && _scriptMatrixD) {
                    var gridNameD = this.config.GridName || 'grdPortlet';
                    try {
                        var grdD = _scriptMatrixD.getObject(gridNameD);
                        if (grdD) this.setGrid(grdD);
                    } catch (e) { }
                }
                this._connectCardList();
                this.setAllowEditToggle(true);
                if (!this.toolbarEl && this._showToolbar) {
                    this._createToolbar();
                }
                this.setViewMode(false); // Create 에서 보기 모드로 시작했더라도 디자이너는 편집 모드로 되돌린다
                this.setEditMode(true);
                return;
            }

            // Viewer: 개인화 레이아웃 로드 후 즉시 전체 초기화
            if (this._reportCode && this._viewer) {
                this._viewer.RunScriptEx("", "@EXT_PORTLET_DASHBOARD@PortletGetLayout", {
                    VS_REPORT_CODE: this._reportCode,
                    VS_COMPONENT_NAME: this._componentName
                }, function (p: any) {
                    try {
                        if (p.Success && p.DataSet) {
                            var resp = p.DataSet;
                            if (resp.exists && resp.layout) {
                                self._hasUserLayout = true;
                                self.loadUserLayout(JSON.stringify(resp.layout));
                            }
                        }
                    } catch (e) { }
                    self._runFirstTime();
                });
            } else {
                this._runFirstTime();
            }
        }

        /** 최초 실행 (Viewer: 즉시 / Designer: 실행 버튼 시점 — iframe 로드 트리거) */
        private _runFirstTime(): void {
            if (this._hasRun) return;
            this._hasRun = true;
            if (this._isDesigner) {
                // Designer는 진입 시 이미 그리드/툴바/EditMode 설정됨
                // 실행 시점: iframe placeholder 로드 + 개인화 배지 체크 + 타이머 복원
                this._render();
                this._checkUserLayoutExists();
                this._restoreRefreshTimers();
                return;
            }
            // Viewer 최초 실행: 그리드/CardList 연결, View 모드 진입
            var _scriptMatrix = this._matrix || (this._viewer && (this._viewer.ScriptMatrix || this._viewer.mScriptMatrix)) || null;
            if (!this.grid && _scriptMatrix) {
                var gridName = this.config.GridName || 'grdPortlet';
                try {
                    var grd = _scriptMatrix.getObject(gridName);
                    if (grd) this.setGrid(grd);
                } catch (e) { }
            }
            this._connectCardList();
            this.setAllowEditToggle(true);
            this.setEditMode(false);
            this.setViewMode(true);
            this._restoreRefreshTimers();
        }

        // ── 공개 API ──

        setEditMode(enabled: boolean): void {
            this._editMode = enabled;
            // 뷰어에서 편집 진입: 지금 레이아웃을 기억해 둔다 (exitEditMode 가 변경 여부를 보고 저장 여부를 묻는다)
            if (enabled && !this._isDesigner) this._editEntryLayout = this.getLayoutForSave();
            // 툴바가 없으면 생성 (Edit 진입 시)
            if (enabled && !this.toolbarEl && this._showToolbar) {
                this._createToolbar();
            }
            // 툴바 표시/숨김
            if (this.toolbarEl) {
                this.toolbarEl.style.display = enabled && this._showToolbar ? '' : 'none';
            }
            // Edit 모드 진입 시 개인화 상태 재확인 (Viewer에서 Edit 전환 포함)
            // Designer 실행 전에는 스킵 (_runFirstTime에서 호출)
            if (enabled && this._hasRun) {
                this._checkUserLayoutExists();
            }
            this._render();
            if (this.OnModeChanged) this.OnModeChanged({ editMode: enabled });
        }
        getEditMode(): boolean { return this._editMode; }

        /** 개인화 레이아웃 적용 (DB에서 가져온 JSON) */
        loadUserLayout(layoutJson: string): void {
            try {
                var layout = JSON.parse(layoutJson);
                // 기존 데이터 완전 초기화 후 적용
                this.portlets = [];
                this._cellMap = {};
                this._spanMap = {};
                this._savedIframes = {};
                for (var di = 0; di < this._deferredIframes.length; di++) { clearTimeout(this._deferredIframes[di].timer); }
                this._deferredIframes = [];
                if (this.gridEl) { this.gridEl.remove(); this.gridEl = null; }
                this._applyLayout(layout);
            } catch (e) { }
        }

        /** 현재 레이아웃을 저장용 JSON으로 반환 */
        getLayoutForSave(): string {
            return JSON.stringify(this._getLayout());
        }
        /** 기본 레이아웃 JSON 반환 (Deserialize 시 백업된 원본) */
        getDefaultLayoutJson(): string { return this._defaultLayoutJson; }

        /** Designer에서만 Edit 전환 허용 */
        setAllowEditToggle(allow: boolean): void { this._allowEditToggle = allow; }

        /** 편집 종료 → 보기 모드. 진입(setViewMode(false)+setEditMode(true))과 대칭.
         *  진입 때 기억한 레이아웃과 다르면 플랫폼 확인창(AUD.MessageBox.Confirm, 확인/취소)으로 묻는다 —
         *  확인: 저장 후 종료 / 취소: 창만 닫고 편집 모드에 남는다(변경은 그대로).
         *  바꾼 결과가 보고서의 기본 레이아웃과 같아졌으면 개인화를 저장하지 않고 지운다 — 기본 화면과 같은 사본을 남기면
         *  나중에 원본이 바뀌어도 그 사용자는 옛 사본을 계속 보게 되기 때문. 지울 것이 없으면(서버 개인화 없음) 묻지 않는다. */
        exitEditMode(): void {
            if (this._isDesigner) return;
            var self = this;
            var current = this.getLayoutForSave();
            var changed = this._editEntryLayout !== '' && current !== this._editEntryLayout;
            if (!changed) { this._leaveEditMode(); return; }
            var sameAsDefault = this._defaultLayoutJson !== '' && this._layoutKey(current) === this._layoutKey(this._defaultLayoutJson);
            if (sameAsDefault && !this._hasUserLayout) { this._leaveEditMode(); return; }
            var msg = sameAsDefault
                ? '변경한 내용이 기본 화면과 같습니다.\n개인화 설정을 해제하고 기본 화면으로 보시겠습니까?'
                : '변경된 레이아웃을 저장하시겠습니까?';
            var done = function (ok: boolean) {
                if (!ok) return;
                if (sameAsDefault) self._resetUserLayout(true);   // quiet: 알림·재로드 없이 서버 개인화만 지운다
                else self._saveUserLayout(true);                  // quiet: 성공 알림 없이 바로 보기 모드로 (툴바 "저장" 은 알림 유지)
                self._leaveEditMode();
            };
            try {
                var _AUD = (window as any).AUD || (parent as any).AUD;
                if (_AUD && _AUD.MessageBox && _AUD.MessageBox.Confirm) {
                    _AUD.MessageBox.Confirm(msg, '편집 종료', done, 1);   // 1: 확인/취소
                    return;
                }
            } catch (e) { }
            done(confirm(msg));
        }
        // 레이아웃 비교용 키 — 저장 JSON 은 키 순서·기본값(scale/refreshInterval)·title 같은 부수 정보가 섞여 있어
        // 격자(행·열·간격·비율·병합)와 셀 배치(어느 셀에 어떤 보고서)만 뽑아 정렬해 비교한다.
        private _layoutKey(json: string): string {
            try {
                var L = JSON.parse(json);
                var cells: string[] = [];
                var pl = L.portlets || [];
                for (var i = 0; i < pl.length; i++) cells.push(pl[i].row + ',' + pl[i].col + ':' + pl[i].id + ':' + (pl[i].colSpan || 1) + 'x' + (pl[i].rowSpan || 1));
                cells.sort();
                var spans: string[] = [];
                for (var k in (L.spanMap || {})) if (L.spanMap.hasOwnProperty(k)) spans.push(k + '=' + L.spanMap[k]);
                spans.sort();
                return [L.cols, L.rows, L.gap, (L.colSizes || []).join('/'), (L.rowSizes || []).join('/'), spans.join(';'), cells.join(';')].join('|');
            } catch (e) { return json; }
        }
        // 렌더(setEditMode) 뒤에 setViewMode 를 불러 바닥 띠가 다시 붙는다.
        private _leaveEditMode(): void {
            this.setEditMode(false);
            this.setViewMode(true);
        }

        setViewMode(viewOnly: boolean): void {
            if (this.rootEl) this.rootEl.classList.toggle('view-mode', viewOnly);
            if (this.boardEl) {
                this.boardEl.style.padding = viewOnly ? this._gap + 'px' : '';
            }
            // Edit 플로팅 버튼 표시/숨김
            if (viewOnly && this._allowEditToggle && this.boardEl) {
                if (!this._editBtnEl) {
                    var self2 = this;
                    this._editBtnEl = document.createElement('div');
                    this._editBtnEl.className = 'portlet-edit-trigger';
                    this._editBtnEl.innerHTML =
                        '<div class="portlet-edit-hint"></div>' +
                        '<div class="portlet-edit-bar">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                        '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>' +
                        '<path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>' +
                        '</svg>' +
                        '<span>\uB808\uC774\uC544\uC6C3 \uD3B8\uC9D1</span>' +
                        '</div>';
                    var editBar = this._editBtnEl.querySelector('.portlet-edit-bar') as HTMLElement;
                    editBar.addEventListener('mousedown', function () {
                        editBar.classList.add('pressed');
                    });
                    editBar.addEventListener('mouseup', function () {
                        editBar.classList.remove('pressed');
                        self2.setViewMode(false);
                        self2.setEditMode(true);
                    });
                    editBar.addEventListener('mouseleave', function () {
                        editBar.classList.remove('pressed');
                    });
                    this.boardEl.appendChild(this._editBtnEl);
                }
                this._editBtnEl.style.display = '';
            } else if (this._editBtnEl) {
                this._editBtnEl.style.display = 'none';
            }
            // 편집 모드 바닥 띠 — 보기 모드 진입 띠와 대칭. 뷰어에서만(디자이너는 카드 리스트 접기로 돌아간다).
            if (!viewOnly && this._allowEditToggle && !this._isDesigner && this.boardEl) {
                if (!this._viewBtnEl) {
                    var self4 = this;
                    this._viewBtnEl = document.createElement('div');
                    this._viewBtnEl.className = 'portlet-view-trigger';
                    this._viewBtnEl.innerHTML =
                        '<div class="portlet-edit-hint"></div>' +
                        '<div class="portlet-edit-bar">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                        '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>' +
                        '</svg>' +
                        '<span>편집 종료</span>' +
                        '</div>';
                    var viewBar = this._viewBtnEl.querySelector('.portlet-edit-bar') as HTMLElement;
                    viewBar.addEventListener('mousedown', function () { viewBar.classList.add('pressed'); });
                    viewBar.addEventListener('mouseup', function () { viewBar.classList.remove('pressed'); self4.exitEditMode(); });
                    viewBar.addEventListener('mouseleave', function () { viewBar.classList.remove('pressed'); });
                    this.boardEl.appendChild(this._viewBtnEl);
                }
                this._viewBtnEl.style.display = '';
            } else if (this._viewBtnEl) {
                this._viewBtnEl.style.display = 'none';
            }
            var self3 = this;
            if (viewOnly) {
                // 닫기: CSS 적용 후 행 높이 재계산
                requestAnimationFrame(function () {
                    if (self3.gridEl && self3.boardEl && self3._initialized) {
                        var boardH = self3.boardEl.clientHeight - self3._gap * 2;
                        var availH2 = Math.max(100, boardH);
                        self3._applyGridTemplate(availH2);
                        requestAnimationFrame(function () { self3._rescaleAllWrappers(); });
                    }
                });
            } else {
                // 열기: padding 복원 후 행 높이 재계산
                if (this.boardEl) this.boardEl.style.padding = '';
                requestAnimationFrame(function () {
                    if (self3.gridEl && self3.boardEl && self3._initialized) {
                        var boardH2 = self3.boardEl.clientHeight - 32;
                        var addRowH2 = (self3._editMode && self3._rows < self3._maxRows) ? 48 : 0;
                        var availH3 = Math.max(100, boardH2 - addRowH2);
                        self3._applyGridTemplate(availH3);
                        requestAnimationFrame(function () { self3._rescaleAllWrappers(); });
                    }
                });
            }
        }
        getPortlets(): PortletItem[] { return this.portlets; }

        // ── 리프레시 API ──

        /** 특정 셀의 iframe 내부 데이터 갱신 */
        refreshCell(row: number, col: number): void {
            if (!this.gridEl) return;
            var cellEl = this.gridEl.querySelector('.editor-cell[data-row="' + row + '"][data-col="' + col + '"]') as HTMLElement;
            if (!cellEl) return;
            var iframe = cellEl.querySelector('iframe.cell-preview-iframe') as HTMLIFrameElement;
            if (!iframe) return;
            try {
                var iframeWin = iframe.contentWindow as any;
                if (iframeWin && iframeWin.AUD && iframeWin.AUD.GetMainViewer) {
                    var viewer = iframeWin.AUD.GetMainViewer();
                    if (viewer && viewer.DoRefresh) {
                        viewer.DoRefresh(false);
                    }
                }
            } catch (e) {}
        }

        /** 주기 값 순환 (초 단위): 0 → 60 → 300 → 600 → 1800 → 3600 → 0 */
        private static readonly REFRESH_INTERVALS: number[] = [0, 60, 300, 600, 1800, 3600];
        /** 주기 값을 라벨로 변환 */
        private _refreshIntervalLabel(sec: number): string {
            if (sec === 0) return '중지';
            if (sec < 60) return sec + '초';
            if (sec < 3600) return (sec / 60) + '분';
            return (sec / 3600) + '시간';
        }
        /** 셀별 주기 타이머 저장소 (key="r,c" → intervalId) */
        private _refreshTimers: { [key: string]: any } = {};

        /** refreshInterval > 0 인 모든 셀 데이터 갱신 */
        refreshAll(): void {
            for (var k in this._cellMap) {
                if (this._cellMap.hasOwnProperty(k)) {
                    var idx = this._cellMap[k];
                    var p = this.portlets[idx];
                    if (p && p.refreshInterval > 0) {
                        var parts = k.split(',');
                        this.refreshCell(parseInt(parts[0]), parseInt(parts[1]));
                    }
                }
            }
        }

        /** 특정 셀의 주기 설정 (0=중지). 주기에 따라 setInterval 관리 */
        setCellRefreshInterval(row: number, col: number, sec: number): void {
            var key = row + ',' + col;
            var idx = this._cellMap[key];
            if (idx === undefined || !this.portlets[idx]) return;
            this.portlets[idx].refreshInterval = sec;
            // 기존 타이머 제거
            if (this._refreshTimers[key]) {
                clearInterval(this._refreshTimers[key]);
                delete this._refreshTimers[key];
            }
            // 주기 > 0 이면 setInterval 등록
            if (sec > 0) {
                var self = this;
                this._refreshTimers[key] = setInterval(function () {
                    self.refreshCell(row, col);
                }, sec * 1000);
            }
        }

        /** 다음 주기 값으로 순환 */
        cycleCellRefreshInterval(row: number, col: number): number {
            var key = row + ',' + col;
            var idx = this._cellMap[key];
            if (idx === undefined || !this.portlets[idx]) return 0;
            var current = this.portlets[idx].refreshInterval || 0;
            var intervals = PortletLayoutComponent.REFRESH_INTERVALS;
            var curIdx = intervals.indexOf(current);
            var nextIdx = (curIdx + 1) % intervals.length;
            var next = intervals[nextIdx];
            this.setCellRefreshInterval(row, col, next);
            return next;
        }

        /** 모든 타이머 정리 (Dispose 시 호출) */
        private _clearAllRefreshTimers(): void {
            for (var k in this._refreshTimers) {
                if (this._refreshTimers.hasOwnProperty(k)) {
                    clearInterval(this._refreshTimers[k]);
                }
            }
            this._refreshTimers = {};
        }

        /** 저장된 refreshInterval 기반으로 타이머 복원 */
        private _restoreRefreshTimers(): void {
            this._clearAllRefreshTimers();
            for (var k in this._cellMap) {
                if (!this._cellMap.hasOwnProperty(k)) continue;
                var idx = this._cellMap[k];
                var p = this.portlets[idx];
                if (!p || !p.refreshInterval || p.refreshInterval <= 0) continue;
                var parts = k.split(',');
                this.setCellRefreshInterval(parseInt(parts[0]), parseInt(parts[1]), p.refreshInterval);
            }
        }

        getLayoutJSON(): string { return JSON.stringify(this._getLayout()); }
        setLayoutJSON(json: string): void { try { this._applyLayout(JSON.parse(json)); } catch (e) { } }

        setColumns(cols: number): void { this._cols = Math.max(1, Math.min(this._maxCols, cols)); this._trimLayout(); this._render(); this._fireLayoutChanged(); }
        setRows(rows: number): void { this._rows = Math.max(1, Math.min(this._maxRows, rows)); this._trimLayout(); this._render(); this._fireLayoutChanged(); }
        setGridSize(cols: number, rows: number): void {
            this._cols = Math.max(1, Math.min(this._maxCols, cols));
            this._rows = Math.max(1, Math.min(this._maxRows, rows));
            this._initialized = true;
            this._trimLayout(); this._render(); this._updateToolbarState(); this._updatePickerLabel(); this._fireLayoutChanged();
        }
        setGap(gap: number): void { this._gap = Math.max(0, gap); this._render(); this._fireLayoutChanged(); }

        // ── 열·행 비율 ──
        // 열은 fr(비율)로, 행은 보드 높이를 비율대로 나눈 px 로 그린다 — 기존 "화면에 꽉 맞추기" 그대로다.
        // 값은 옵션(ColumnSizes/RowSizes · "6,4"), 스크립트(setColumnSizes([6,4])), 저장된 레이아웃(colSizes/rowSizes) 어디서든 온다.
        // 모두 1 이거나 비어 있으면 null = 균등. 그때는 저장 JSON 에도 나가지 않아 예전 레이아웃과 모양이 같다.
        setColumnSizes(sizes: number[] | string): void { this._colSizes = this._parseSizes(sizes); this._render(); this._fireLayoutChanged(); }
        setRowSizes(sizes: number[] | string): void { this._rowSizes = this._parseSizes(sizes); this._render(); this._fireLayoutChanged(); }
        getColumnSizes(): number[] | null { return this._fitSizes(this._colSizes, this._cols); }
        getRowSizes(): number[] | null { return this._fitSizes(this._rowSizes, this._rows); }

        // 문자열("6,4" · "6 4" · "6fr 4fr")이나 배열([6,4])을 양수 배열로. 쓸 만한 값이 없으면 null.
        private _parseSizes(val: any): number[] | null {
            var arr: any[];
            if (typeof val === 'string') arr = val.split(/[\s,]+/);
            else if (Object.prototype.toString.call(val) === '[object Array]') arr = val;
            else return null;
            var out: number[] = [];
            for (var i = 0; i < arr.length; i++) {
                var v = parseFloat(String(arr[i]).replace(/fr$/i, ''));
                if (isFinite(v) && v > 0) out.push(v);
            }
            return out.length ? out : null;
        }

        // 길이를 n 에 맞춘다 — 모자라면 1 로 채우고 남으면 자른다. 전부 1 이면 null(균등).
        private _fitSizes(sizes: number[] | null, n: number): number[] | null {
            if (!sizes || !n) return null;
            var out = sizes.slice(0, n);
            while (out.length < n) out.push(1);
            for (var i = 0; i < out.length; i++) { if (out[i] !== 1) return out; }
            return null;
        }

        // 격자 틀을 건다. availH 는 격자에 쓸 수 있는 높이(px) — 부르는 쪽이 툴바·행 추가 줄을 뺀 값을 준다.
        private _applyGridTemplate(availH: number): void {
            if (!this.gridEl) return;
            var cs = this._fitSizes(this._colSizes, this._cols);
            this.gridEl.style.gridTemplateColumns = cs
                ? cs.map(function (v) { return v + 'fr'; }).join(' ')
                : 'repeat(' + this._cols + ', 1fr)';
            var total = Math.max(0, availH - this._gap * (this._rows - 1));
            var rs = this._fitSizes(this._rowSizes, this._rows);
            if (!rs) {
                var rowH = Math.max(60, Math.floor(total / this._rows));
                this.gridEl.style.gridTemplateRows = 'repeat(' + this._rows + ', ' + rowH + 'px)';
                return;
            }
            var sum = 0, i: number;
            for (i = 0; i < rs.length; i++) sum += rs[i];
            var parts: string[] = [];
            for (i = 0; i < rs.length; i++) parts.push(Math.max(60, Math.floor(total * rs[i] / sum)) + 'px');   // 행마다 최소 60px — 균등일 때와 같은 하한
            this.gridEl.style.gridTemplateRows = parts.join(' ');
        }

        addColumn(): void {
            if (this._cols >= this._maxCols) return;
            this._cols++;
            this._render(); this._updateToolbarState(); this._updatePickerLabel(); this._fireLayoutChanged();
        }

        removeColumn(): void {
            if (this._cols <= 1) return;
            const delC = this._cols;
            for (let r = 1; r <= this._rows; r++) { delete this._cellMap[r + ',' + delC]; delete this._spanMap[r + ',' + delC]; }
            for (let key in this._spanMap) {
                if (!this._spanMap.hasOwnProperty(key)) continue;
                const c = parseInt(key.split(',')[1]); const sp = this._spanMap[key];
                if (c + sp.cs - 1 >= delC) { sp.cs = Math.max(1, delC - c); if (sp.cs <= 1 && sp.rs <= 1) delete this._spanMap[key]; }
            }
            this._cols--; this._selectedCells = [];
            this._render(); this._updateToolbarState(); this._updatePickerLabel(); this._fireLayoutChanged();
        }

        addRow(): void {
            if (this._rows >= this._maxRows) return;
            this._rows++;
            this._render(); this._updateToolbarState(); this._updatePickerLabel(); this._fireLayoutChanged();
        }

        removeRow(): void {
            if (this._rows <= 1) return;
            const delR = this._rows;
            for (let c = 1; c <= this._cols; c++) { delete this._cellMap[delR + ',' + c]; delete this._spanMap[delR + ',' + c]; }
            for (let key in this._spanMap) {
                if (!this._spanMap.hasOwnProperty(key)) continue;
                const r = parseInt(key.split(',')[0]); const sp = this._spanMap[key];
                if (r + sp.rs - 1 >= delR) { sp.rs = Math.max(1, delR - r); if (sp.cs <= 1 && sp.rs <= 1) delete this._spanMap[key]; }
            }
            this._rows--; this._selectedCells = [];
            this._render(); this._updateToolbarState(); this._updatePickerLabel(); this._fireLayoutChanged();
        }

        mergeCells(): boolean {
            if (!this._isRectSelection()) return false;
            const bounds = this._getSelectionBounds();
            if (!bounds) return false;
            const anchorKey = bounds.minR + ',' + bounds.minC;

            // 이미 병합된 셀이 영역에 포함되어 있으면 차단
            for (let r = bounds.minR; r <= bounds.maxR; r++) {
                for (let c = bounds.minC; c <= bounds.maxC; c++) {
                    if (this._isCellInMergedArea(r, c)) return false;
                }
            }

            // 병합 영역에서 제거될 포틀릿 목록 수집
            const affected: string[] = [];
            for (let r = bounds.minR; r <= bounds.maxR; r++) {
                for (let c = bounds.minC; c <= bounds.maxC; c++) {
                    const key = r + ',' + c;
                    if (key !== anchorKey && this._cellMap[key] !== undefined) {
                        const p = this.portlets[this._cellMap[key]];
                        if (p) affected.push(p.title || p.id);
                    }
                }
            }

            const self = this;
            const doMerge = function () {
                for (let r = bounds.minR; r <= bounds.maxR; r++) {
                    for (let c = bounds.minC; c <= bounds.maxC; c++) {
                        const key = r + ',' + c;
                        if (key !== anchorKey && self._cellMap[key] !== undefined) delete self._cellMap[key];
                    }
                }
                var newCs = bounds.maxC - bounds.minC + 1;
                var newRs = bounds.maxR - bounds.minR + 1;
                self._spanMap[anchorKey] = { cs: newCs, rs: newRs };
                self._selectedCells = [];
                self._patchMerge(bounds.minR, bounds.minC, newRs, newCs);
                self._updateToolbarState(); self._fireLayoutChanged();
            };

            if (affected.length > 0) {
                this._showConfirm('셀 병합', '병합 영역의 포틀릿이 제거됩니다.', affected, doMerge);
            } else {
                doMerge();
            }
            return true;
        }

        splitCell(): boolean {
            if (this._selectedCells.length !== 1) return false;
            var sr = this._selectedCells[0].r, sc = this._selectedCells[0].c;
            const key = sr + ',' + sc;
            const sp = this._spanMap[key];
            if (!sp || (sp.cs <= 1 && sp.rs <= 1)) return false;
            var oldRs = sp.rs, oldCs = sp.cs;
            delete this._spanMap[key]; this._selectedCells = [];
            this._patchSplit(sr, sc, oldRs, oldCs);
            this._updateToolbarState(); this._fireLayoutChanged();
            return true;
        }

        /** 그리드 리셋 — 프리셋 선택으로 돌아감 */
        resetGrid(): void {
            const placed = Object.keys(this._cellMap).length;
            const self = this;
            const doReset = function () {
                self._cols = 0; self._rows = 0;
                self._cellMap = {}; self._spanMap = {};
                self._colSizes = self._parseSizes(self.config.ColumnSizes);
                self._rowSizes = self._parseSizes(self.config.RowSizes);
                self._selectedCells = [];
                self._initialized = false;
                self._updatePickerLabel();
                self._showPresetSelect();
                self._fireLayoutChanged();
            };
            if (placed > 0) {
                this._showConfirm('초기화', '레이아웃을 초기화하시겠습니까? 배치된 포틀릿 정보가 모두 제거됩니다.', [], doReset);
            } else {
                doReset();
            }
        }

        /** 포틀릿 비활성화 */
        disablePortlet(row: number, col: number): void {
            const key = row + ',' + col;
            const idx = this._cellMap[key];
            if (idx === undefined || !this.portlets[idx]) return;
            this.portlets[idx].visible = false;
            if (this.gridEl) {
                const cellEl = this.gridEl.querySelector('.editor-cell[data-row="' + row + '"][data-col="' + col + '"]');
                if (cellEl) cellEl.classList.add('cell-disabled');
            }
        }

        /** 포틀릿 활성화 */
        enablePortlet(row: number, col: number): void {
            const key = row + ',' + col;
            const idx = this._cellMap[key];
            if (idx === undefined || !this.portlets[idx]) return;
            this.portlets[idx].visible = true;
            if (this.gridEl) {
                const cellEl = this.gridEl.querySelector('.editor-cell[data-row="' + row + '"][data-col="' + col + '"]');
                if (cellEl) cellEl.classList.remove('cell-disabled');
            }
        }

        getCellMap(): { [key: string]: number } { return this._cellMap; }
        setCellMap(cellMap: { [key: string]: number }): void { this._cellMap = cellMap || {}; this._render(); }
        getSpanMap(): { [key: string]: SpanInfo } { return this._spanMap; }
        setSpanMap(spanMap: { [key: string]: SpanInfo }): void { this._spanMap = spanMap || {}; this._render(); }
        getSelectedCells(): CellPos[] { return this._selectedCells; }

        /** 외부 드롭 후보 데이터 설정 (다른 컴포넌트에서 드래그 시작 시 호출) */
        setDropCandidate(candidate: any): void {
            this._dropCandidate = candidate;
            // 모든 셀에 드롭 대상 표시 활성화
            if (this.gridEl) this.gridEl.classList.add('external-drop-active');
        }

        /** 외부 드롭 후보 해제 (드래그 종료 시 호출) */
        clearDropCandidate(): void {
            this._dropCandidate = null;
            if (this.gridEl) this.gridEl.classList.remove('external-drop-active');
        }

        /** 외부 드롭 실행 (특정 셀에 후보 데이터 배치) */
        dropToCell(row: number, col: number): void {
            if (!this._dropCandidate) return;
            const c = this._dropCandidate;
            const key = row + ',' + col;

            // 병합된 셀의 span 정보 유지
            var existingSpan = this._spanMap[key];
            var cs = existingSpan ? existingSpan.cs : 1;
            var rs = existingSpan ? existingSpan.rs : 1;

            // 포틀릿 데이터 추가
            const newIdx = this.portlets.length;
            this.portlets.push({
                id: c.id || 'EXT_' + newIdx,
                title: c.title || '',
                col: col - 1, row: row - 1,
                colSpan: cs, rowSpan: rs,
                color: c.color || '', icon: c.icon || '',
                content: c.content || '', previewUrl: c.previewUrl || '',
                rowIndex: newIdx, dataRow: null, visible: true, scale: 'fit', refreshInterval: 0
            });
            this._cellMap[key] = newIdx;

            // 이벤트 발화
            if (this.OnExternalDrop) {
                this.OnExternalDrop({ row: row, col: col, candidate: c });
            }
            this._autoSave();

            this._dropCandidate = null;
            if (this.gridEl) this.gridEl.classList.remove('external-drop-active');

            // 해당 셀만 DOM 업데이트 (전체 리렌더 방지)
            this._updateSingleCell(row, col);
            this._updateToolbarState();
            this._fireLayoutChanged();
        }

        /** 단일 셀 DOM 업데이트 */
        private _updateSingleCell(row: number, col: number): void {
            if (!this.gridEl) { this._render(); return; }
            const cellEl = this.gridEl.querySelector('.editor-cell[data-row="' + row + '"][data-col="' + col + '"]') as HTMLDivElement;
            if (!cellEl) { this._render(); return; }

            const key = row + ',' + col;
            const idx = this._cellMap[key];
            const self = this;

            // 빈 셀이 된 경우
            if (idx === undefined || !this.portlets[idx]) {
                while (cellEl.firstChild) cellEl.removeChild(cellEl.firstChild);
                cellEl.className = 'editor-cell';
                const label = document.createElement('div');
                label.className = 'cell-label';
                label.textContent = '(' + row + ',' + col + ')';
                cellEl.appendChild(label);

                if (this._editMode) {
                    const addOverlay = document.createElement('div');
                    addOverlay.className = 'cell-actions-overlay hover-show';
                    const addGroup = document.createElement('div');
                    addGroup.className = 'cell-actions-group';
                    const addBtn = document.createElement('button');
                    addBtn.className = 'cell-action-item';
                    addBtn.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 3v10M3 8h10"/></svg><span>추가</span>';
                    addBtn.addEventListener('click', function (ev: MouseEvent) { ev.stopPropagation(); self._showSelectModal(row, col, 'add'); });
                    addGroup.appendChild(addBtn);
                    addOverlay.appendChild(addGroup);
                    cellEl.appendChild(addOverlay);

                    const resizeHandle = document.createElement('div');
                    resizeHandle.className = 'cell-resize-handle';
                    resizeHandle.addEventListener('mousedown', function (ev: MouseEvent) { ev.preventDefault(); ev.stopPropagation(); self._startCellResize(ev, row, col); });
                    cellEl.appendChild(resizeHandle);
                }
                cellEl.addEventListener('click', function (ev: MouseEvent) { if (self._editMode) self._cellClick(row, col, ev); });
                return;
            }

            const p = this.portlets[idx];

            // 셀 내용 교체
            while (cellEl.firstChild) cellEl.removeChild(cellEl.firstChild);
            const isHidden = p.visible === false;
            cellEl.className = 'editor-cell occupied' + (isHidden ? ' cell-disabled' : '');

            // 드래그 가능 설정
            if (this._editMode && !isHidden) {
                cellEl.addEventListener('mousedown', (function (r: number, c: number, i: number, el: HTMLDivElement) {
                    return function (ev: MouseEvent) {
                        if ((ev.target as HTMLElement).closest('.cell-menu-btn') || (ev.target as HTMLElement).closest('.cell-resize-handle')) return;
                        // Ctrl/Meta + 클릭은 셀 다중 선택용이므로 드래그 시작을 건너뛰고 click 이벤트가 흐르도록 한다
                        if (ev.ctrlKey || ev.metaKey) return;
                        ev.preventDefault();
                        self._startCellDrag(ev, r, c, i, el);
                    };
                })(row, col, idx, cellEl));
            }

            // 헤더
            const header = document.createElement('div');
            header.className = 'cell-header';
            header.title = p.title;
            if (p.color) header.style.borderLeftColor = p.color;
            if (p.icon) { const iconEl = document.createElement('span'); iconEl.className = 'cell-icon'; iconEl.textContent = p.icon; header.appendChild(iconEl); }
            const nameEl = document.createElement('span');
            nameEl.className = 'cell-sc-name';
            nameEl.textContent = p.title;
            header.appendChild(nameEl);
            cellEl.appendChild(header);

            // 콘텐츠
            const body = document.createElement('div');
            body.className = 'cell-body';
            this._fillCellBody(body, p);
            cellEl.appendChild(body);

            // 편집 모드: 메뉴 버튼 + 리사이즈 핸들
            if (this._editMode) {
                const menuBtn = document.createElement('button');
                menuBtn.className = 'cell-menu-btn';
                menuBtn.innerHTML = '<svg viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="3" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="8" cy="13" r="1.5"/></svg>';
                menuBtn.addEventListener('click', function (ev: MouseEvent) { ev.stopPropagation(); self._showCellMenu(ev, row, col); });
                menuBtn.addEventListener('mousedown', function (ev: MouseEvent) { ev.stopPropagation(); });
                cellEl.appendChild(menuBtn);

                const resizeHandle = document.createElement('div');
                resizeHandle.className = 'cell-resize-handle';
                resizeHandle.addEventListener('mousedown', function (ev: MouseEvent) { ev.preventDefault(); ev.stopPropagation(); self._startCellResize(ev, row, col); });
                cellEl.appendChild(resizeHandle);
            }

            // 클릭 이벤트
            cellEl.addEventListener('click', function (ev: MouseEvent) {
                if (self._editMode) self._cellClick(row, col, ev);
                if (self.OnPortletClick && self.portlets[idx]) { const pp = self.portlets[idx]; self.OnPortletClick({ id: pp.id, title: pp.title, dataRow: pp.dataRow }); }
            });
        }

        /** 마우스 좌표로 셀 위치 찾기 (외부 컴포넌트에서 드롭 위치 판별용) */
        getCellAtPoint(clientX: number, clientY: number): { row: number; col: number } | null {
            if (!this.gridEl) return null;
            const cells = this.gridEl.querySelectorAll('.editor-cell');
            for (let i = 0; i < cells.length; i++) {
                const rect = cells[i].getBoundingClientRect();
                if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
                    return {
                        row: parseInt(cells[i].getAttribute('data-row')!),
                        col: parseInt(cells[i].getAttribute('data-col')!)
                    };
                }
            }
            return null;
        }

        // ══════════════════════════════════════
        // ── 6. 프리셋 선택 화면 ──
        // ══════════════════════════════════════

        private _showPresetSelect(): void {
            if (!this.boardEl) return;
            while (this.boardEl.firstChild) this.boardEl.removeChild(this.boardEl.firstChild);

            const presets = [
                { c: 1, r: 1, desc: '단일 영역' },
                { c: 2, r: 2, desc: '4개 영역' },
                { c: 3, r: 3, desc: '9개 영역' },
                { c: 4, r: 4, desc: '16개 영역' }
            ];

            // SC 개수 기반 추천
            const scCount = this.portlets.length;
            let bestIdx = -1; let bestDiff = 999;
            for (let i = 0; i < presets.length; i++) {
                const total = presets[i].c * presets[i].r;
                if (total >= scCount) { const diff = total - scCount; if (diff < bestDiff) { bestDiff = diff; bestIdx = i; } }
            }

            const wrap = document.createElement('div');
            wrap.className = 'preset-select';

            const h3 = document.createElement('h3');
            h3.textContent = 'Select Grid Layout';
            wrap.appendChild(h3);

            const desc = document.createElement('p');
            desc.textContent = '프리셋을 선택하거나 toolbar의 Grid 버튼으로 직접 지정하세요.';
            wrap.appendChild(desc);

            const btns = document.createElement('div');
            btns.className = 'preset-btns';

            const self = this;
            for (let i = 0; i < presets.length; i++) {
                const p = presets[i];
                const btn = document.createElement('button');
                btn.className = 'preset-btn' + (i === bestIdx ? ' recommended' : '');

                // 그리드 아이콘
                const icon = document.createElement('div');
                icon.className = 'preset-icon';
                icon.style.gridTemplateColumns = 'repeat(' + p.c + ', 1fr)';
                icon.style.gridTemplateRows = 'repeat(' + p.r + ', 1fr)';
                for (let n = 0; n < p.c * p.r; n++) { const s = document.createElement('span'); icon.appendChild(s); }
                btn.appendChild(icon);

                const text = document.createElement('div');
                text.className = 'preset-text';
                text.innerHTML = '<strong>' + p.c + ' x ' + p.r + '</strong>' + (i === bestIdx ? ' <span class="preset-star">★ 추천</span>' : '') + '<br><small>' + p.desc + '</small>';
                btn.appendChild(text);

                btn.addEventListener('click', (function (rows: number, cols: number) {
                    return function () { self._pickerSelect(rows, cols); };
                })(p.r, p.c));
                btns.appendChild(btn);
            }
            wrap.appendChild(btns);
            this.boardEl.appendChild(wrap);
        }

        // ══════════════════════════════════════
        // ── 툴바 생성 ──
        // ══════════════════════════════════════

        private _createToolbar(): void {
            if (!this.rootEl) return;
            this.toolbarEl = document.createElement('div');
            this.toolbarEl.className = 'portlet-toolbar';
            const self = this;

            // Grid Picker
            const pickerWrap = document.createElement('div');
            pickerWrap.className = 'grid-picker-wrap';

            const pickerBtn = document.createElement('button');
            pickerBtn.className = 'grid-picker-btn';
            pickerBtn.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14"><rect x="1" y="1" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="9" y="1" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="1" y="9" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="9" y="9" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>'
                + '<span class="picker-label">' + (this._cols > 0 ? this._cols + ' x ' + this._rows : 'Grid') + '</span>';
            pickerBtn.addEventListener('click', function (e) { e.stopPropagation(); self._toggleGridPicker(); });
            pickerWrap.appendChild(pickerBtn);

            // 피커 팝업
            const popup = document.createElement('div');
            popup.className = 'grid-picker-popup';
            popup.innerHTML = '<div class="picker-title">Grid 크기 선택</div>';

            const pickerGrid = document.createElement('div');
            pickerGrid.className = 'grid-picker-grid';
            pickerGrid.style.gridTemplateColumns = 'repeat(' + this._maxCols + ', 32px)';
            for (let r = 1; r <= this._maxRows; r++) {
                for (let c = 1; c <= this._maxCols; c++) {
                    const cell = document.createElement('div');
                    cell.className = 'grid-picker-cell';
                    cell.setAttribute('data-r', String(r));
                    cell.setAttribute('data-c', String(c));
                    cell.addEventListener('mouseenter', (function (cr: number, cc: number) {
                        return function () { self._pickerHover(cr, cc); };
                    })(r, c));
                    cell.addEventListener('click', (function (cr: number, cc: number) {
                        return function (e: MouseEvent) { e.stopPropagation(); self._pickerSelect(cr, cc); };
                    })(r, c));
                    pickerGrid.appendChild(cell);
                }
            }
            popup.appendChild(pickerGrid);

            const sizeLabel = document.createElement('div');
            sizeLabel.className = 'grid-picker-size';
            popup.appendChild(sizeLabel);

            const divider = document.createElement('hr');
            divider.className = 'grid-picker-divider';
            popup.appendChild(divider);

            const menuBtn = document.createElement('button');
            menuBtn.className = 'grid-picker-menu-btn';
            menuBtn.textContent = '레이아웃 설정';
            menuBtn.addEventListener('click', function (e) { e.stopPropagation(); self._closeGridPicker(); self._showLayoutForm(); });
            popup.appendChild(menuBtn);

            pickerWrap.appendChild(popup);
            this.toolbarEl.appendChild(pickerWrap);
            this.toolbarEl.appendChild(this._createSep());

            // 열/행 버튼 그룹
            const colRowGroup = document.createElement('div');
            colRowGroup.className = 'tb-btn-group';
            colRowGroup.appendChild(this._createTbBtn('tbAddRow', '행 추가', '<svg viewBox="0 0 16 16"><rect x="2" y="1" width="12" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2" y="8" width="12" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 1"/><path d="M6.5 10.5h3M8 9v3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>', function () { self.addRow(); }));
            colRowGroup.appendChild(this._createTbBtn('tbDelRow', '행 삭제', '<svg viewBox="0 0 16 16"><rect x="2" y="1" width="12" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2" y="8" width="12" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/><path d="M6.5 10.5h3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>', function () { self.removeRow(); }));
            colRowGroup.appendChild(this._createTbBtn('tbAddCol', '열 추가', '<svg viewBox="0 0 16 16"><rect x="1" y="2" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="8" y="2" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 1"/><path d="M10.5 6.5v3M9 8h3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>', function () { self.addColumn(); }));
            colRowGroup.appendChild(this._createTbBtn('tbDelCol', '열 삭제', '<svg viewBox="0 0 16 16"><rect x="1" y="2" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="8" y="2" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/><path d="M9 8h3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>', function () { self.removeColumn(); }));
            this.toolbarEl.appendChild(colRowGroup);
            this.toolbarEl.appendChild(this._createSep());

            // 병합·분할 버튼 그룹
            const mergeGroup = document.createElement('div');
            mergeGroup.className = 'tb-btn-group';
            mergeGroup.appendChild(this._createTbBtn('tbMerge', '셀 병합', '<svg viewBox="0 0 16 16"><rect x="1" y="3" width="9" height="9" rx="1.5" stroke="currentColor" stroke-width="1.5" fill="rgba(128,128,128,0.06)"/><rect x="6" y="4" width="9" height="9" rx="1.5" stroke="currentColor" stroke-width="1.5" fill="rgba(128,128,128,0.1)"/></svg>', function () { self.mergeCells(); }));
            mergeGroup.appendChild(this._createTbBtn('tbSplit', '셀 분할', '<svg viewBox="0 0 16 16"><rect x="1" y="3.5" width="6" height="9" rx="1.5" stroke="currentColor" stroke-width="1.5" fill="rgba(128,128,128,0.06)"/><rect x="9" y="3.5" width="6" height="9" rx="1.5" stroke="currentColor" stroke-width="1.5" fill="rgba(128,128,128,0.06)"/></svg>', function () { self.splitCell(); }));
            this.toolbarEl.appendChild(mergeGroup);

            this.toolbarEl.appendChild(this._createSep());
            // 우측 액션 버튼 그룹 (초기화, 저장, View/Edit)
            const actionGroup = document.createElement('div');
            actionGroup.className = 'tb-btn-group tb-action-group';

            actionGroup.appendChild(this._createTbBtn('tbReset', '초기화',
                '<svg viewBox="0 0 16 16"><path d="M2 8a6 6 0 0 1 10.3-4.2" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M14 8a6 6 0 0 1-10.3 4.2" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M12 1v4h-4" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
                function () { self._resetUserLayout(); }));

            actionGroup.appendChild(this._createTbBtn('tbSave', '저장',
                '<svg viewBox="0 0 16 16"><path d="M12.5 14h-9a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 3.5 2H10l4 4v6.5a1.5 1.5 0 0 1-1.5 1.5z" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M5 2v4h5V2" stroke="currentColor" stroke-width="1.2" fill="none"/><rect x="5" y="9" width="6" height="3" rx="0.5" stroke="currentColor" stroke-width="1" fill="rgba(128,128,128,0.1)"/></svg>',
                function () { self._saveUserLayout(); }));

            // 개인화 상태 배지
            this._userLayoutBadgeEl = document.createElement('span');
            this._userLayoutBadgeEl.className = 'tb-user-layout-badge';
            actionGroup.appendChild(this._userLayoutBadgeEl);
            this._updateUserLayoutBadge();

            this.toolbarEl.appendChild(actionGroup);

            // 상태 정보
            const info = document.createElement('div');
            info.className = 'toolbar-info';
            this.toolbarEl.appendChild(info);

            this.rootEl.insertBefore(this.toolbarEl, this.rootEl.firstChild);
            this._updateToolbarState();
        }

        private _createSep(): HTMLDivElement { const s = document.createElement('div'); s.className = 'toolbar-sep'; return s; }

        private _createTbBtn(id: string, label: string, svg: string, onClick: () => void): HTMLButtonElement {
            const btn = document.createElement('button');
            btn.className = 'tb-btn'; btn.id = id; btn.title = label;
            btn.innerHTML = svg + label;
            btn.addEventListener('click', function (e) { e.stopPropagation(); onClick(); });
            return btn;
        }

        // ── Grid Picker ──

        private _toggleGridPicker(): void { if (this._pickerOpen) this._closeGridPicker(); else this._openGridPicker(); }

        private _openGridPicker(): void {
            if (!this.toolbarEl) return;
            const popup = this.toolbarEl.querySelector('.grid-picker-popup') as HTMLDivElement;
            if (popup) { popup.classList.add('active'); this._pickerOpen = true; if (this._initialized) this._pickerHover(this._rows, this._cols); }
        }

        private _closeGridPicker(): void {
            if (!this.toolbarEl) return;
            const popup = this.toolbarEl.querySelector('.grid-picker-popup') as HTMLDivElement;
            if (popup) popup.classList.remove('active');
            this._pickerOpen = false;
        }

        private _pickerHover(hoverR: number, hoverC: number): void {
            if (!this.toolbarEl) return;
            const cells = this.toolbarEl.querySelectorAll('.grid-picker-cell');
            for (let i = 0; i < cells.length; i++) {
                const cr = parseInt(cells[i].getAttribute('data-r')!), cc = parseInt(cells[i].getAttribute('data-c')!);
                if (cr <= hoverR && cc <= hoverC) cells[i].classList.add('highlight'); else cells[i].classList.remove('highlight');
            }
            const sizeEl = this.toolbarEl.querySelector('.grid-picker-size');
            if (sizeEl) sizeEl.textContent = hoverC + ' x ' + hoverR;
        }

        private _pickerSelect(rows: number, cols: number): void {
            this._closeGridPicker();
            const wasInit = this._initialized;
            this._cols = cols; this._rows = rows; this._initialized = true;

            if (!wasInit) {
                // 초기 선택: 포틀릿 자동 배치
                this._cellMap = {};
                let idx = 0;
                for (let r = 1; r <= rows && idx < this.portlets.length; r++) {
                    for (let c = 1; c <= cols && idx < this.portlets.length; c++) {
                        this._cellMap[r + ',' + c] = idx; idx++;
                    }
                }
            } else {
                this._trimLayout();
            }
            this._selectedCells = [];
            this._render(); this._updateToolbarState(); this._updatePickerLabel(); this._fireLayoutChanged();
        }

        private _updatePickerLabel(): void {
            if (!this.toolbarEl) return;
            const label = this.toolbarEl.querySelector('.picker-label');
            if (label) label.textContent = this._initialized ? this._cols + ' x ' + this._rows : 'Grid';
        }

        // ── 레이아웃 설정 오버레이 ──

        private _showLayoutForm(): void {
            if (!this.boardEl || !this.boardEl.parentElement) return;
            if (this._layoutFormOverlay) this._removePortalOverlay(this._layoutFormOverlay);

            const overlay = document.createElement('div');
            overlay.className = 'layout-form-overlay active';
            this._layoutFormOverlay = overlay;
            const self = this;

            const gaps = [0, 2, 4, 6, 8, 10, 12, 16, 20, 30];
            let gapOptions = '';
            for (let i = 0; i < gaps.length; i++) gapOptions += '<option value="' + gaps[i] + '"' + (gaps[i] === this._gap ? ' selected' : '') + '>' + gaps[i] + 'px</option>';

            let colOptions = '', rowOptions = '';
            for (let i = 1; i <= this._maxCols; i++) colOptions += '<option value="' + i + '"' + (i === this._cols ? ' selected' : '') + '>' + i + '</option>';
            for (let i = 1; i <= this._maxRows; i++) rowOptions += '<option value="' + i + '"' + (i === this._rows ? ' selected' : '') + '>' + i + '</option>';

            overlay.innerHTML = '<div class="layout-form-card"><h4>레이아웃 설정</h4>'
                + '<div class="form-row"><label>열</label><select id="layoutCols">' + colOptions + '</select></div>'
                + '<div class="form-row"><label>행</label><select id="layoutRows">' + rowOptions + '</select></div>'
                + '<div class="form-row"><label>간격</label><select id="layoutGap">' + gapOptions + '</select></div>'
                + '<div class="form-actions"><button class="btn-cancel">취소</button><button class="btn-apply">확인</button></div></div>';

            overlay.querySelector('.btn-cancel')!.addEventListener('click', function () {
                self._removePortalOverlay(overlay);
                self._layoutFormOverlay = null;
            });
            overlay.querySelector('.btn-apply')!.addEventListener('click', function () {
                const c = parseInt((overlay.querySelector('#layoutCols') as HTMLSelectElement).value);
                const r = parseInt((overlay.querySelector('#layoutRows') as HTMLSelectElement).value);
                const g = parseInt((overlay.querySelector('#layoutGap') as HTMLSelectElement).value);
                self._gap = g;
                self._removePortalOverlay(overlay);
                self._layoutFormOverlay = null;
                self._pickerSelect(r, c);
            });

            this._appendOverlayToBody(overlay);
        }

        // ── 툴바 상태 업데이트 ���─


        /** 특정 셀이 다른 병합 영역에 속하는지 확인 */
        private _isCellInMergedArea(r: number, c: number, excludeAnchor?: string): boolean {
            for (var k in this._spanMap) {
                if (!this._spanMap.hasOwnProperty(k)) continue;
                if (excludeAnchor && k === excludeAnchor) continue;
                var sp = this._spanMap[k];
                if (sp.cs <= 1 && sp.rs <= 1) continue;
                var parts = k.split(',');
                var ar = parseInt(parts[0]), ac = parseInt(parts[1]);
                if (r >= ar && r < ar + sp.rs && c >= ac && c < ac + sp.cs) return true;
            }
            return false;
        }

        /** 병합 패치: 전체 grid 재구성 (_render 사용)
         *  과거에는 anchor span 변경 + 비anchor 셀 제거의 부분 패치였으나, 분할(_patchSplit)이
         *  전체 재구성을 쓰는 것과 비대칭이라 병합/해제를 반복하면 _cellMap/_spanMap/DOM 간
         *  좌표 불일치가 누적되어 포틀릿이 엉뚱한 셀로 밀려나는 현상이 있었다. iframe 보존은
         *  _render의 data-portlet-id 캐싱이 처리한다.
         */
        private _patchMerge(_anchorR: number, _anchorC: number, _rs: number, _cs: number): void {
            if (!this.gridEl) return;
            this._suppressCellAnim = true;
            this._render();
        }

        /** 분할 패치: 전체 grid 재구성 (_render 사용)
         *  과거에는 앵커 span 제거 + 새 빈 셀 부분 추가만 수행했으나, 새 셀이 명시 grid 좌표를
         *  쓰는 반면 _render가 만든 기존 셀들은 자연 흐름이라 인접 셀과 위치 정합이 어긋났다.
         *  그 결과 마우스 오버 시 hover-show 오버레이가 셀 경계를 넘어 인접 셀과 겹치며
         *  `:hover` 토글이 발생하는 떨림 현상이 있었다. iframe은 _render가 portlet id 기준으로
         *  보존하므로 부분 갱신과 동일하게 안전하다.
         */
        private _patchSplit(_anchorR: number, _anchorC: number, _oldRs: number, _oldCs: number): void {
            if (!this.gridEl) return;
            // 분할 직후 셀 등장 애니메이션이 재시작되면 scale(0.96)→scale(1) 변환과 :hover 박스가
            // 어긋나 마우스 오버 시 셀 가장자리에 가로 선이 떨리며 표시된다. 편집 액션에서는 애니메이션 OFF.
            this._suppressCellAnim = true;
            this._render();
        }

        private _updateToolbarState(): void {
            if (!this.toolbarEl) return;
            const self2 = this;
            const setBtnDisabled = function (id: string, disabled: boolean) {
                const btn = self2.toolbarEl ? self2.toolbarEl.querySelector('#' + id) as HTMLButtonElement : null;
                if (btn) btn.disabled = disabled;
            };
            setBtnDisabled('tbAddCol', this._cols >= this._maxCols);
            setBtnDisabled('tbDelCol', this._cols <= 1);
            setBtnDisabled('tbAddRow', this._rows >= this._maxRows);
            setBtnDisabled('tbDelRow', this._rows <= 1);

            const canMerge = this._selectedCells.length >= 2 && this._isRectSelection();
            setBtnDisabled('tbMerge', !canMerge);

            let canSplit = false;
            if (this._selectedCells.length === 1) {
                const sp = this._spanMap[this._selectedCells[0].r + ',' + this._selectedCells[0].c];
                canSplit = !!(sp && (sp.cs > 1 || sp.rs > 1));
            }
            setBtnDisabled('tbSplit', !canSplit);

            const info = this.toolbarEl.querySelector('.toolbar-info');
            if (info && this._initialized) {
                // 병합으로 흡수된 셀 수 — 각 병합 영역은 앵커 1칸만 슬롯으로 셈
                let mergedExtra = 0;
                for (let k in this._spanMap) {
                    if (this._spanMap.hasOwnProperty(k)) {
                        const sp = this._spanMap[k];
                        mergedExtra += (sp.cs * sp.rs) - 1;
                    }
                }
                const totalSlots = this._cols * this._rows - mergedExtra;   // 병합 반영한 실제 슬롯 수
                const placed = Object.keys(this._cellMap).length;            // 배치된 앵커 수
                const empty = Math.max(0, totalSlots - placed);
                info.textContent = '전체 ' + totalSlots + '칸 · 배치 ' + placed + '개 · 빈칸 ' + empty + '개';
            }
        }

        // ── 셀 선택 ──

        private _cellClick(r: number, c: number, e: MouseEvent): void {
            if (e.ctrlKey || e.metaKey) {
                const idx = this._findSelectedIdx(r, c);
                if (idx >= 0) this._selectedCells.splice(idx, 1); else this._selectedCells.push({ r, c });
            } else {
                if (this._selectedCells.length === 1 && this._selectedCells[0].r === r && this._selectedCells[0].c === c) this._selectedCells = [];
                else this._selectedCells = [{ r, c }];
            }
            // DOM 클래스만 토글
            if (this.gridEl) {
                const allCells = this.gridEl.querySelectorAll('.editor-cell');
                for (let i = 0; i < allCells.length; i++) {
                    const cr = parseInt(allCells[i].getAttribute('data-row')!), cc = parseInt(allCells[i].getAttribute('data-col')!);
                    if (this._isCellSelected(cr, cc)) allCells[i].classList.add('selected'); else allCells[i].classList.remove('selected');
                }
            }
            this._updateToolbarState();
            if (this.OnCellSelectionChanged) this.OnCellSelectionChanged({ selectedCells: this._selectedCells.slice() });
        }

        private _findSelectedIdx(r: number, c: number): number { for (let i = 0; i < this._selectedCells.length; i++) { if (this._selectedCells[i].r === r && this._selectedCells[i].c === c) return i; } return -1; }
        private _isCellSelected(r: number, c: number): boolean { return this._findSelectedIdx(r, c) >= 0; }

        private _isRectSelection(): boolean {
            if (this._selectedCells.length < 2) return false;
            const b = this._getSelectionBounds();
            if (!b) return false;
            return this._selectedCells.length === (b.maxR - b.minR + 1) * (b.maxC - b.minC + 1);
        }

        private _getSelectionBounds(): { minR: number; maxR: number; minC: number; maxC: number } | null {
            if (this._selectedCells.length === 0) return null;
            let minR = 999, maxR = 0, minC = 999, maxC = 0;
            for (let i = 0; i < this._selectedCells.length; i++) {
                const s = this._selectedCells[i];
                if (s.r < minR) minR = s.r; if (s.r > maxR) maxR = s.r;
                if (s.c < minC) minC = s.c; if (s.c > maxC) maxC = s.c;
            }
            return { minR, maxR, minC, maxC };
        }

        private _trimLayout(): void {
            const newCM: { [k: string]: number } = {};
            for (let k in this._cellMap) { if (!this._cellMap.hasOwnProperty(k)) continue; const p = k.split(','); if (parseInt(p[0]) <= this._rows && parseInt(p[1]) <= this._cols) newCM[k] = this._cellMap[k]; }
            this._cellMap = newCM;
            const newSM: { [k: string]: SpanInfo } = {};
            for (let k in this._spanMap) { if (!this._spanMap.hasOwnProperty(k)) continue; const p = k.split(','); const r = parseInt(p[0]), c = parseInt(p[1]); if (r <= this._rows && c <= this._cols) { const sp = this._spanMap[k]; const ns = { cs: Math.min(sp.cs, this._cols - c + 1), rs: Math.min(sp.rs, this._rows - r + 1) }; if (ns.cs > 1 || ns.rs > 1) newSM[k] = ns; } }
            this._spanMap = newSM;
        }

        // ── 데이터 로딩 ──

        private _loadFromGrid(): void {
            if (!this.grid || !this.boardEl) return;
            const rc = this.grid.GetRowCount();
            const cfg = this.config;
            // Deserialize로 복원된 포틀릿 보존
            var savedPortlets = this.portlets.slice();
            var savedCellMap: { [k: string]: number } = {};
            for (var sk in this._cellMap) { if (this._cellMap.hasOwnProperty(sk)) savedCellMap[sk] = this._cellMap[sk]; }
            this.portlets = [];
            this._cellMap = {};
            for (let r = 0; r < rc; r++) {
                const row = this.grid.GetRow(r);
                const p: PortletItem = {
                    id: String(row.GetValue(cfg.IdField || 'ID') || 'P' + r),
                    title: String(row.GetValue(cfg.TitleField || 'TITLE') || ''),
                    col: parseInt(String(row.GetValue(cfg.ColField || 'COL')), 10) || 0,
                    row: parseInt(String(row.GetValue(cfg.RowField || 'ROW')), 10) || 0,
                    colSpan: parseInt(String(row.GetValue(cfg.ColSpanField || 'COL_SPAN')), 10) || 1,
                    rowSpan: parseInt(String(row.GetValue(cfg.RowSpanField || 'ROW_SPAN')), 10) || 1,
                    color: String(row.GetValue(cfg.ColorField || 'COLOR') || ''),
                    icon: String(row.GetValue(cfg.IconField || 'ICON') || ''),
                    content: String(row.GetValue(cfg.ContentField || 'CONTENT') || ''),
                    previewUrl: String(row.GetValue(cfg.PreviewUrlField || 'PREVIEW_URL') || ''),
                    rowIndex: r, dataRow: row, visible: true, scale: 'fit', refreshInterval: 0
                };
                this.portlets.push(p);
                if (p.col >= 0 && p.row >= 0) this._cellMap[(p.row + 1) + ',' + (p.col + 1)] = r;
                if (p.colSpan > 1 || p.rowSpan > 1) this._spanMap[(p.row + 1) + ',' + (p.col + 1)] = { cs: p.colSpan, rs: p.rowSpan };
            }
            // Deserialize로 복원된 포틀릿 중 DataGrid에 없는 것 병합
            // savedCellMap의 id→key 역매핑 생성
            var savedIdToKey: { [id: string]: string } = {};
            for (var ck in savedCellMap) {
                if (savedCellMap.hasOwnProperty(ck)) {
                    var sidx = savedCellMap[ck];
                    if (savedPortlets[sidx]) savedIdToKey[savedPortlets[sidx].id] = ck;
                }
            }
            for (var si = 0; si < savedPortlets.length; si++) {
                var sp = savedPortlets[si];
                var exists = false;
                for (var sj = 0; sj < this.portlets.length; sj++) {
                    if (this.portlets[sj].id === sp.id) { exists = true; break; }
                }
                if (!exists) {
                    var newIdx = this.portlets.length;
                    this.portlets.push(sp);
                    // savedCellMap에서 원래 위치 복원
                    var savedKey = savedIdToKey[sp.id];
                    if (savedKey) {
                        this._cellMap[savedKey] = newIdx;
                    } else if (sp.col >= 0 && sp.row >= 0) {
                        this._cellMap[(sp.row + 1) + ',' + (sp.col + 1)] = newIdx;
                    }
                    if (sp.colSpan > 1 || sp.rowSpan > 1) {
                        var spanKey = savedKey || ((sp.row + 1) + ',' + (sp.col + 1));
                        this._spanMap[spanKey] = { cs: sp.colSpan, rs: sp.rowSpan };
                    }
                }
            }
            if (!this._initialized) {
                if (this._cols > 0 && this._rows > 0) { this._initialized = true; }
            }
            if (this._initialized) this._render();
            else this._showPresetSelect();
        }

        private _loadFromDataTable(dt: DataTable): void {
            if (!dt || !this.boardEl) return;
            const rc = dt.GetRowCount(); const cfg = this.config;
            this.portlets = []; this._cellMap = {};
            for (let r = 0; r < rc; r++) {
                const p: PortletItem = {
                    id: String(dt.getData(r, cfg.IdField || 'ID') || 'P' + r),
                    title: String(dt.getData(r, cfg.TitleField || 'TITLE') || ''),
                    col: parseInt(String(dt.getData(r, cfg.ColField || 'COL')), 10) || 0,
                    row: parseInt(String(dt.getData(r, cfg.RowField || 'ROW')), 10) || 0,
                    colSpan: parseInt(String(dt.getData(r, cfg.ColSpanField || 'COL_SPAN')), 10) || 1,
                    rowSpan: parseInt(String(dt.getData(r, cfg.RowSpanField || 'ROW_SPAN')), 10) || 1,
                    color: String(dt.getData(r, cfg.ColorField || 'COLOR') || ''),
                    icon: String(dt.getData(r, cfg.IconField || 'ICON') || ''),
                    content: String(dt.getData(r, cfg.ContentField || 'CONTENT') || ''),
                    previewUrl: String(dt.getData(r, cfg.PreviewUrlField || 'PREVIEW_URL') || ''),
                    rowIndex: r, dataRow: null, visible: true, scale: 'fit', refreshInterval: 0
                };
                this.portlets.push(p);
                if (p.col >= 0 && p.row >= 0) this._cellMap[(p.row + 1) + ',' + (p.col + 1)] = r;
                if (p.colSpan > 1 || p.rowSpan > 1) this._spanMap[(p.row + 1) + ',' + (p.col + 1)] = { cs: p.colSpan, rs: p.rowSpan };
            }
            if (this._initialized) this._render(); else this._showPresetSelect();
        }

        // ── 레이아웃 직렬화 ──

        private _getLayout(): any {
            const pl: any[] = [];
            var newCellMap: { [k: string]: number } = {};
            // cellMap 순회: 각 셀에 매핑된 포틀릿을 순서대로 저장
            for (var ck in this._cellMap) {
                if (this._cellMap.hasOwnProperty(ck)) {
                    var idx = this._cellMap[ck];
                    var p = this.portlets[idx];
                    if (p) {
                        var newIdx = pl.length;
                        var ckParts = ck.split(","); var cellRow = parseInt(ckParts[0]) - 1; var cellCol = parseInt(ckParts[1]) - 1;
                        pl.push({ id: p.id, title: p.title, col: cellCol, row: cellRow, colSpan: p.colSpan, rowSpan: p.rowSpan, color: p.color, icon: p.icon, content: p.content, previewUrl: p.previewUrl, visible: p.visible, scale: p.scale || 'fit', refreshInterval: p.refreshInterval || 0 });
                        newCellMap[ck] = newIdx;
                    }
                }
            }
            const sm: { [k: string]: string } = {};
            for (let k in this._spanMap) { if (this._spanMap.hasOwnProperty(k)) sm[k] = this._spanMap[k].cs + 'x' + this._spanMap[k].rs; }
            var layout: any = { cols: this._cols, rows: this._rows, gap: this._gap, spanMap: sm, cellMap: newCellMap, portlets: pl };
            // 비율은 있을 때만 — 균등이면 예전 형식 그대로다
            var cs = this.getColumnSizes(), rs = this.getRowSizes();
            if (cs) layout.colSizes = cs;
            if (rs) layout.rowSizes = rs;
            return layout;
        }

        private _applyLayout(layout: any): void {
            if (!layout) return;
            if (layout.cols) this._cols = layout.cols;
            if (layout.rows) this._rows = layout.rows;
            if (layout.gap !== undefined) this._gap = layout.gap;
            // 비율 — 키가 없으면 지금 값(옵션 · 스크립트가 준 것)을 둔다. 비율이 없던 때 저장된 레이아웃이 옵션을 지우지 않게.
            if (layout.colSizes !== undefined) this._colSizes = this._parseSizes(layout.colSizes);
            if (layout.rowSizes !== undefined) this._rowSizes = this._parseSizes(layout.rowSizes);
            this._initialized = this._cols > 0 && this._rows > 0;
            if (layout.spanMap) { this._spanMap = {}; for (let k in layout.spanMap) { if (layout.spanMap.hasOwnProperty(k)) { const p = layout.spanMap[k].split('x'); this._spanMap[k] = { cs: parseInt(p[0]) || 1, rs: parseInt(p[1]) || 1 }; } } }
            if (layout.cellMap) this._cellMap = layout.cellMap;
            if (layout.portlets) {
                for (let i = 0; i < layout.portlets.length; i++) {
                    const item = layout.portlets[i];
                    // 기존 portlets에서 id로 찾기
                    var found = false;
                    for (let j = 0; j < this.portlets.length; j++) {
                        if (this.portlets[j].id === item.id) {
                            this.portlets[j].col = item.col; this.portlets[j].row = item.row;
                            this.portlets[j].colSpan = item.colSpan; this.portlets[j].rowSpan = item.rowSpan;
                            if (item.visible !== undefined) this.portlets[j].visible = item.visible;
                            if (item.previewUrl) this.portlets[j].previewUrl = item.previewUrl;
                            if (item.title) this.portlets[j].title = item.title;
                            if (item.scale) this.portlets[j].scale = item.scale;
                            if (item.refreshInterval !== undefined) this.portlets[j].refreshInterval = item.refreshInterval;
                            found = true; break;
                        }
                    }
                    // 없으면 새로 추가 (디자이너에서 저장된 배치 복원)
                    if (!found) {
                        this.portlets.push({
                            id: item.id || 'P' + i, title: item.title || item.id || '',
                            col: item.col || 0, row: item.row || 0,
                            colSpan: item.colSpan || 1, rowSpan: item.rowSpan || 1,
                            color: item.color || '', icon: item.icon || '',
                            content: item.content || '', previewUrl: item.previewUrl || '',
                            rowIndex: this.portlets.length, dataRow: null,
                            visible: item.visible !== false,
                            scale: item.scale || 'fit',
                            refreshInterval: item.refreshInterval || 0
                        });
                    }
                }
            }
            this._render(); this._updateToolbarState(); this._updatePickerLabel();
        }

        // ══════════════════════════════════════
        // ── CSS Grid 렌더링 ──
        // ══════════════════════════════════════

        private _render(): void {
            if (!this.boardEl || !this._initialized) return;
            // iframe 보존: 기존 iframe을 자신의 data-portlet-id 기준으로 캐싱
            var savedIframes: { [id: string]: HTMLIFrameElement } = {};
            if (this.gridEl) {
                var existingCells = this.gridEl.querySelectorAll('.editor-cell');
                for (var ei = 0; ei < existingCells.length; ei++) {
                    var iframe = existingCells[ei].querySelector('iframe.cell-preview-iframe') as HTMLIFrameElement;
                    if (iframe && iframe.src && iframe.src !== 'about:blank') {
                        // iframe 자체에 저장된 portlet id 사용 (cellMap 변경과 무관)
                        var iframePid = iframe.getAttribute('data-portlet-id');
                        if (iframePid) {
                            savedIframes[iframePid] = iframe;
                            iframe.parentElement!.removeChild(iframe);
                        }
                    }
                }
            }
            this._savedIframes = savedIframes;

            // 보드 영역의 실제 사용 가능 높이/너비 계산
            const boardH = this.boardEl.clientHeight - 32; // padding 16*2 제외
            const toolbarH = this._showToolbar && this._editMode ? 38 : 0;
            const addRowH = this._editMode && this._rows < this._maxRows ? 48 : 0; // 행추가 버튼 + margin + shadow여유
            const addColW = this._editMode && this._cols < this._maxCols ? 44 : 0;
            const availH = Math.max(100, boardH - addRowH);

            this.gridEl = document.createElement('div');
            this.gridEl.className = 'portlet-grid' + (this._suppressCellAnim ? ' no-cell-anim' : '');
            this._suppressCellAnim = false;
            this._applyGridTemplate(availH);
            this.gridEl.style.gap = this._gap + 'px';

            const self = this;
            const coveredCells: { [k: string]: string } = {};
            for (let sk in this._spanMap) {
                if (!this._spanMap.hasOwnProperty(sk)) continue;
                const sp = this._spanMap[sk]; const skp = sk.split(',');
                const sr = parseInt(skp[0]), sc = parseInt(skp[1]);
                for (let dr = 0; dr < sp.rs; dr++) { for (let dc = 0; dc < sp.cs; dc++) { if (dr === 0 && dc === 0) continue; coveredCells[(sr + dr) + ',' + (sc + dc)] = sk; } }
            }

            for (let r = 1; r <= this._rows; r++) {
                for (let c = 1; c <= this._cols; c++) {
                    const key = r + ',' + c;
                    if (coveredCells[key]) continue;

                    const elIdx = this._cellMap[key];
                    const span = this._spanMap[key] || { cs: 1, rs: 1 };
                    const cellEl = document.createElement('div');
                    cellEl.setAttribute('data-row', String(r));
                    cellEl.setAttribute('data-col', String(c));
                    if (span.cs > 1) cellEl.style.gridColumn = 'span ' + span.cs;
                    if (span.rs > 1) cellEl.style.gridRow = 'span ' + span.rs;
                    const selClass = this._isCellSelected(r, c) ? ' selected' : '';

                    if (elIdx !== undefined && elIdx !== null && this.portlets[elIdx]) {
                        const p = this.portlets[elIdx];
                        const isHidden = p.visible === false;
                        cellEl.className = 'editor-cell occupied' + selClass + (isHidden ? ' cell-disabled' : '');

                        // ── 1. 셀 드래그 (mousedown 방식)
                        if (this._editMode && !isHidden) {
                            cellEl.addEventListener('mousedown', (function (row: number, col: number, idx: number, el: HTMLDivElement) {
                                return function (ev: MouseEvent) {
                                    if ((ev.target as HTMLElement).closest('.cell-menu-btn') || (ev.target as HTMLElement).closest('.cell-resize-handle')) return;
                                    // Ctrl/Meta + 클릭은 셀 다중 선택용이므로 드래그 시작을 건너뛰고 click 이벤트가 흐르도록 한다
                                    if (ev.ctrlKey || ev.metaKey) return;
                                    ev.preventDefault();
                                    self._startCellDrag(ev, row, col, idx, el);
                                };
                            })(r, c, elIdx, cellEl));
                        }

                        // 헤더
                        const header = document.createElement('div');
                        header.className = 'cell-header';
                        header.title = p.title;
                        if (p.color) header.style.borderLeftColor = p.color;
                        if (p.icon) { const iconEl = document.createElement('span'); iconEl.className = 'cell-icon'; iconEl.textContent = p.icon; header.appendChild(iconEl); }
                        const nameEl = document.createElement('span');
                        nameEl.className = 'cell-sc-name';
                        nameEl.textContent = p.title;
                        header.appendChild(nameEl);
                        cellEl.appendChild(header);

                        // 콘텐츠 또는 iframe 미리보기
                        const body = document.createElement('div');
                        body.className = 'cell-body';
                        this._fillCellBody(body, p);
                        cellEl.appendChild(body);

                        // ── 3. 셀 컨텍스트 메뉴
                        if (this._editMode) {
                            const menuBtn = document.createElement('button');
                            menuBtn.className = 'cell-menu-btn';
                            menuBtn.innerHTML = '<svg viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="3" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="8" cy="13" r="1.5"/></svg>';
                            menuBtn.addEventListener('click', (function (row: number, col: number) {
                                return function (ev: MouseEvent) { ev.stopPropagation(); self._showCellMenu(ev, row, col); };
                            })(r, c));
                            cellEl.appendChild(menuBtn);

                            // 리사이즈 핸들
                            const resizeHandle = document.createElement('div');
                            resizeHandle.className = 'cell-resize-handle';
                            resizeHandle.addEventListener('mousedown', (function (row: number, col: number) {
                                return function (ev: MouseEvent) { ev.preventDefault(); ev.stopPropagation(); self._startCellResize(ev, row, col); };
                            })(r, c));
                            cellEl.appendChild(resizeHandle);
                        }

                        // 클릭 이벤트
                        cellEl.addEventListener('click', (function (row: number, col: number, idx: number) {
                            return function (ev: MouseEvent) {
                                if (self._editMode) self._cellClick(row, col, ev);
                                if (self.OnPortletClick && self.portlets[idx]) { const pp = self.portlets[idx]; self.OnPortletClick({ id: pp.id, title: pp.title, dataRow: pp.dataRow }); }
                            };
                        })(r, c, elIdx));

                    } else {
                        // ── 2. 빈 ��
                        cellEl.className = 'editor-cell' + selClass;
                        const label = document.createElement('div');
                        label.className = 'cell-label';
                        label.textContent = '(' + r + ',' + c + ')';
                        cellEl.appendChild(label);

                        if (this._editMode) {
                            // 빈 셀 hover 오버레이 + 추가 버튼
                            const addOverlay = document.createElement('div');
                            addOverlay.className = 'cell-actions-overlay hover-show';

                            const addGroup = document.createElement('div');
                            addGroup.className = 'cell-actions-group';

                            const addBtn = document.createElement('button');
                            addBtn.className = 'cell-action-item';
                            addBtn.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 3v10M3 8h10"/></svg><span>추가</span>';
                            addBtn.addEventListener('click', (function (row: number, col: number) {
                                return function (ev: MouseEvent) {
                                    ev.stopPropagation();
                                    self._showSelectModal(row, col, 'add');
                                };
                            })(r, c));
                            addGroup.appendChild(addBtn);
                            addOverlay.appendChild(addGroup);
                            cellEl.appendChild(addOverlay);

                            // 리사이즈 핸들
                            const resizeHandle = document.createElement('div');
                            resizeHandle.className = 'cell-resize-handle';
                            resizeHandle.addEventListener('mousedown', (function (row: number, col: number) {
                                return function (ev: MouseEvent) { ev.preventDefault(); ev.stopPropagation(); self._startCellResize(ev, row, col); };
                            })(r, c));
                            cellEl.appendChild(resizeHandle);
                        }

                        // 클릭 (셀 선택)
                        cellEl.addEventListener('click', (function (row: number, col: number) {
                            return function (ev: MouseEvent) { if (self._editMode) self._cellClick(row, col, ev); };
                        })(r, c));

                    }

                    this.gridEl.appendChild(cellEl);
                }
            }
            // 그리드 + 가장자리 "+" 버튼 래퍼
            if (this._editMode) {
                const gridWrap = document.createElement('div');
                gridWrap.className = 'grid-with-add';

                const rowWrap = document.createElement('div');
                rowWrap.className = 'grid-row-wrap';
                rowWrap.appendChild(this.gridEl);

                // 오른쪽 열 추가 버튼
                if (this._cols < this._maxCols) {
                    const addColBtn = document.createElement('div');
                    addColBtn.className = 'grid-add-col';
                    addColBtn.textContent = '+';
                    addColBtn.title = '열 추가';
                    addColBtn.addEventListener('click', function () { self.addColumn(); });
                    rowWrap.appendChild(addColBtn);
                }

                gridWrap.appendChild(rowWrap);

                // 하단 행 추가 버튼
                if (this._rows < this._maxRows) {
                    const addRowBtn = document.createElement('div');
                    addRowBtn.className = 'grid-add-row';
                    addRowBtn.textContent = '+';
                    addRowBtn.title = '행 추가';
                    addRowBtn.addEventListener('click', function () { self.addRow(); });
                    gridWrap.appendChild(addRowBtn);
                }

                // 한 번에 교체 (깜빡임 방지)
                (this.boardEl as any).replaceChildren(gridWrap);
            } else {
                (this.boardEl as any).replaceChildren(this.gridEl);
            }
            // replaceChildren 이 바닥 띠(진입·종료)를 떼어내므로 다시 붙인다. 표시 여부는 setViewMode 가 display 로 관리한다.
            if (this._editBtnEl && !this._editBtnEl.isConnected) this.boardEl.appendChild(this._editBtnEl);
            if (this._viewBtnEl && !this._viewBtnEl.isConnected) this.boardEl.appendChild(this._viewBtnEl);
            this._updateToolbarState();
            this._rescaleAllWrappers();
        }

        // ── 1. 셀 드래그 (mousedown/mousemove/mouseup 방식) ──

        private _startCellDrag(e: MouseEvent, row: number, col: number, idx: number, cellEl: HTMLDivElement): void {

            // 이전 드래그 잔여 고스트 정리
            if (this._cellDragGhost && this._cellDragGhost.parentElement) {
                this._cellDragGhost.parentElement.removeChild(this._cellDragGhost);
                this._cellDragGhost = null;
            }
            if (this._cellDragMoveHandler) { document.removeEventListener('mousemove', this._cellDragMoveHandler); this._cellDragMoveHandler = null; }
            if (this._cellDragUpHandler) { document.removeEventListener('mouseup', this._cellDragUpHandler); this._cellDragUpHandler = null; }
            // 모든 셀에서 드래그 관련 클래스 제거
            if (this.gridEl) {
                var allCells = this.gridEl.querySelectorAll('.editor-cell');
                for (var ci = 0; ci < allCells.length; ci++) {
                    allCells[ci].classList.remove('dragging', 'cell-grabbing', 'drag-over');
                }
                this.gridEl.classList.remove('cell-dragging-active');
            }

            this._cellDragSource = { r: row, c: col, idx: idx };
            this._cellDragStartX = e.clientX;
            this._cellDragStartY = e.clientY;
            this._cellDragStarted = false;

            cellEl.classList.add('cell-grabbing');



            // cache cell rects in parent coordinate system
            this._cellDragCellRects = [];
            if (this.gridEl) {
                const allCells = this.gridEl.querySelectorAll('.editor-cell');
                for (let i = 0; i < allCells.length; i++) {
                    const cr = parseInt(allCells[i].getAttribute('data-row')!);
                    const cc = parseInt(allCells[i].getAttribute('data-col')!);
                    const rect = allCells[i].getBoundingClientRect();
                    this._cellDragCellRects.push({
                        row: cr, col: cc,
                        left: rect.left, top: rect.top,
                        right: rect.right, bottom: rect.bottom
                    });
                }
            }

            const self = this;
            this._cellDragMoveHandler = function (ev: MouseEvent) {
                const dx = ev.clientX - self._cellDragStartX;
                const dy = ev.clientY - self._cellDragStartY;

                if (!self._cellDragStarted) {
                    if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
                    self._cellDragStarted = true;
                    cellEl.classList.add('dragging');
                    if (self.OnCellDragStart) self.OnCellDragStart();

                    if (self.gridEl) self.gridEl.classList.add('cell-dragging-active');

                    // ghost: simple div on document.body (same as reportListComponent)
                    const key = row + ',' + col;
                    const pIdx = self._cellMap[key];
                    const p = (pIdx !== undefined) ? self.portlets[pIdx] : undefined;
                    const cellRect = cellEl.getBoundingClientRect();
                    const ghost = document.createElement('div');
                    ghost.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;' +
                        'width:' + cellRect.width + 'px;height:' + cellRect.height + 'px;' +
                        'opacity:0.7;transform:scale(0.92);border-radius:6px;overflow:hidden;' +
                        'box-shadow:0 8px 24px rgba(0,0,0,0.3),0 0 0 2px rgba(74,144,217,0.4);' +
                        'background:#fff;border:1.5px solid #4a90d9;' +
                        'transition:opacity 0.15s,transform 0.15s;';
                    // header
                    var hdr = document.createElement('div');
                    hdr.style.cssText = 'display:flex;align-items:center;gap:5px;height:30px;padding:0 10px;' +
                        'background:#f7f8fa;border-bottom:1px solid #e0e3e8;' +
                        'border-left:3px solid ' + ((p && p.color) ? p.color : '#4a90d9') + ';' +
                        'font-size:12px;color:#1e3a5f;font-weight:600;' +
                        'font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Malgun Gothic,sans-serif;';
                    if (p && p.icon) { var gi = document.createElement('span'); gi.textContent = p.icon; gi.style.fontSize = '15px'; hdr.appendChild(gi); }
                    var gt = document.createElement('span');
                    gt.textContent = (p && p.title) ? p.title : '';
                    gt.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    hdr.appendChild(gt);
                    if (p && p.id) {
                        var codeEl = document.createElement('span');
                        codeEl.textContent = '(' + p.id + ')';
                        codeEl.style.cssText = 'font-size:9px;color:#aaa;font-weight:400;font-family:SF Mono,Consolas,monospace;white-space:nowrap;';
                        hdr.appendChild(codeEl);
                    }
                    ghost.appendChild(hdr);
                    // body (preview area)
                    var bdy = document.createElement('div');
                    bdy.style.cssText = 'flex:1;display:flex;align-items:center;justify-content:center;' +
                        'background:linear-gradient(135deg,#f0f4f8 0%,#e8edf4 100%);' +
                        'color:#b0bec5;font-size:11px;min-height:' + Math.max(cellRect.height - 32, 40) + 'px;';
                    bdy.textContent = (p && p.title) ? p.title : '';
                    ghost.appendChild(bdy);
                    document.body.appendChild(ghost);
                    self._cellDragGhost = ghost as any;
                }

                if (self._cellDragGhost) {
                    self._cellDragGhost.style.left = (ev.clientX - 40) + 'px';
                    self._cellDragGhost.style.top = (ev.clientY - 30) + 'px';
                }

                // highlight drop target cell
                if (self.gridEl) {
                    const allCells = self.gridEl.querySelectorAll('.editor-cell');
                    for (let i = 0; i < allCells.length; i++) allCells[i].classList.remove('drag-over');
                }
                for (let i = 0; i < self._cellDragCellRects.length; i++) {
                    const r = self._cellDragCellRects[i];
                    if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
                        if (self.gridEl) {
                            const target = self.gridEl.querySelector('.editor-cell[data-row="' + r.row + '"][data-col="' + r.col + '"]');
                            if (target) target.classList.add('drag-over');
                        }
                        break;
                    }
                }
            };

            this._cellDragUpHandler = function (ev: MouseEvent) {
                if (self._cellDragMoveHandler) { document.removeEventListener('mousemove', self._cellDragMoveHandler); self._cellDragMoveHandler = null; }
                if (self._cellDragUpHandler) { document.removeEventListener('mouseup', self._cellDragUpHandler); self._cellDragUpHandler = null; }
                if (self._cellDragGhost && self._cellDragGhost.parentElement) { self._cellDragGhost.parentElement.removeChild(self._cellDragGhost); self._cellDragGhost = null; }
                cellEl.classList.remove('dragging');
                cellEl.classList.remove('cell-grabbing');
                if (self.OnCellDragEnd) self.OnCellDragEnd();

                if (self.gridEl) {
                    self.gridEl.classList.remove('cell-dragging-active');
                    const allCells = self.gridEl.querySelectorAll('.editor-cell');
                    for (let i = 0; i < allCells.length; i++) allCells[i].classList.remove('drag-over');
                }

                if (!self._cellDragStarted || !self._cellDragSource) {
                    self._cellDragSource = null;
                    return;
                }

                for (let i = 0; i < self._cellDragCellRects.length; i++) {
                    const r = self._cellDragCellRects[i];
                    if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
                        self._handleDrop(r.row, r.col);
                        return;
                    }
                }
                self._cellDragSource = null;
            };

            document.addEventListener('mousemove', this._cellDragMoveHandler);
            document.addEventListener('mouseup', this._cellDragUpHandler);
        }


        private _handleDrop(targetRow: number, targetCol: number): void {
            if (!this._cellDragSource) return;
            // 드롭 처리 중이면 재진입 방지
            if ((this as any)._cellDragProcessing) return;
            const srcKey = this._cellDragSource.r + ',' + this._cellDragSource.c;
            const tgtKey = targetRow + ',' + targetCol;
            if (srcKey === tgtKey) { this._cellDragSource = null; return; }
            // 드래그 소스 즉시 null 처리 (중복 방지)
            var draggedSource = this._cellDragSource;
            this._cellDragSource = null;
            (this as any)._cellDragProcessing = true;

            const srcIdx = draggedSource.idx;
            const tgtIdx = this._cellMap[tgtKey];
            const srcPortlet = this.portlets[srcIdx];
            const tgtPortlet = tgtIdx !== undefined ? this.portlets[tgtIdx] : null;
            const self = this;

            const srcRow = draggedSource.r;
            const srcCol = draggedSource.c;

            const doSwapOrMove = function () {
                var isSwap = tgtIdx !== undefined;
                if (isSwap) {
                    self._cellMap[tgtKey] = srcIdx;
                    self._cellMap[srcKey] = tgtIdx;
                } else {
                    delete self._cellMap[srcKey];
                    self._cellMap[tgtKey] = srcIdx;
                }

                // spanMap 처리: 병합은 위치(셀)의 속성이므로 내용 교체/이동과 무관하게 위치에 그대로 남아있어야 함
                var srcSpan = self._spanMap[srcKey];
                var tgtSpan = self._spanMap[tgtKey];
                // spanMap은 건드리지 않음 — 병합 정보는 위치 고정
                var hasSpan = !!srcSpan || !!tgtSpan;

                if (srcPortlet) {
                    srcPortlet.col = targetCol - 1; srcPortlet.row = targetRow - 1;
                    if (srcPortlet.dataRow) {
                        srcPortlet.dataRow.SetValue(self.config.ColField || 'COL', srcPortlet.col);
                        srcPortlet.dataRow.SetValue(self.config.RowField || 'ROW', srcPortlet.row);
                    }
                    if (self.OnPortletMoved) self.OnPortletMoved({ id: srcPortlet.id, col: srcPortlet.col, row: srcPortlet.row, colSpan: srcPortlet.colSpan, rowSpan: srcPortlet.rowSpan, dataRow: srcPortlet.dataRow });
                }
                // Swap의 경우 tgtPortlet도 위치 업데이트
                if (isSwap && tgtPortlet) {
                    tgtPortlet.col = (parseInt(srcKey.split(',')[1]) || 1) - 1;
                    tgtPortlet.row = (parseInt(srcKey.split(',')[0]) || 1) - 1;
                    if (tgtPortlet.dataRow) {
                        tgtPortlet.dataRow.SetValue(self.config.ColField || 'COL', tgtPortlet.col);
                        tgtPortlet.dataRow.SetValue(self.config.RowField || 'ROW', tgtPortlet.row);
                    }
                }
                if (srcPortlet) { self._autoSave(); }

                // 병합 셀이 관련되면 전체 리렌더, 아니면 DOM 교체
                if (hasSpan) { self._render(); } else { self._swapCellDom(srcRow, srcCol, targetRow, targetCol); self._updateToolbarState(); }

                self._fireLayoutChanged();
                (self as any)._cellDragProcessing = false;
            };

            // 배치된 셀에 드롭 → 스왑 확인 다이얼로그
            if (tgtPortlet) {
                this._showSwapConfirm(srcPortlet, tgtPortlet, doSwapOrMove, function () {
                    (self as any)._cellDragProcessing = false;
                });
            } else {
                doSwapOrMove();
            }
        }

        /** 두 셀의 DOM 내용만 교체 (전체 리렌더 방지 — iframe 보존) */
        /** 두 셀을 각각 다시 생성 (이벤트 핸들러의 row/col 바인딩 갱신) */
        private _swapCellDom(srcR: number, srcC: number, tgtR: number, tgtC: number): void {
            this._updateSingleCell(srcR, srcC);
            this._updateSingleCell(tgtR, tgtC);
        }

        // ── 3. 셀 컨텍스트 메뉴 ──

        private _showCellMenu(e: MouseEvent, row: number, col: number): void {
            if (!this.gridEl) return;
            const key = row + ',' + col;
            const idx = this._cellMap[key];
            const p = idx !== undefined ? this.portlets[idx] : null;
            const isHidden = p ? p.visible === false : false;

            // 해당 셀 DOM 찾기
            const cellEl = this.gridEl.querySelector('.editor-cell[data-row="' + row + '"][data-col="' + col + '"]') as HTMLDivElement;
            if (!cellEl) return;

            // 기존 오버레이 제거
            const existing = cellEl.querySelector('.cell-actions-overlay');
            if (existing) { existing.remove(); return; } // 토글

            const overlay = document.createElement('div');
            overlay.className = 'cell-actions-overlay';

            const btnGroup = document.createElement('div');
            btnGroup.className = 'cell-actions-group';

            const self = this;
            const items: { label: string; action: string; icon: string; cls: string }[] = [];

            items.push({ label: '확대', action: 'expand', cls: '', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 2h4v4M6 14H2v-4M14 2l-5 5M2 14l5-5"/></svg>' });
            items.push({ label: '교체', action: 'replace', cls: '', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 4l3-3 3 3M4 1v10"/><path d="M15 12l-3 3-3-3M12 15V5"/></svg>' });
            var currentInterval = p ? (p.refreshInterval || 0) : 0;
            items.push({ label: this._refreshIntervalLabel(currentInterval), action: 'toggleRefresh', cls: '', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 8a6 6 0 0 1 11.5-2.3" stroke-linecap="round"/><path d="M14 8a6 6 0 0 1-11.5 2.3" stroke-linecap="round"/><path d="M13 2v4h-4" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 14v-4h4" stroke-linecap="round" stroke-linejoin="round"/></svg>' });
            items.push({ label: '제거', action: 'remove', cls: 'action-remove', icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 4l8 8M12 4l-8 8"/></svg>' });

            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                const btn = document.createElement('button');
                btn.className = 'cell-action-item' + (item.cls ? ' ' + item.cls : '');
                btn.innerHTML = item.icon + '<span>' + item.label + '</span>';
                btn.addEventListener('click', (function (action: string, btnEl: HTMLButtonElement) {
                    return function (ev: MouseEvent) {
                        ev.stopPropagation();
                        if (action === 'toggleRefresh') {
                            // 메뉴 닫지 않고 주기 순환 후 라벨 업데이트
                            self._handleCellAction(action, row, col);
                            var k = row + ',' + col;
                            var ix = self._cellMap[k];
                            var pt = ix !== undefined ? self.portlets[ix] : null;
                            var cur = pt ? (pt.refreshInterval || 0) : 0;
                            var span = btnEl.querySelector('span');
                            if (span) span.textContent = self._refreshIntervalLabel(cur);
                            btnEl.className = 'cell-action-item';
                        } else {
                            overlay.remove();
                            self._handleCellAction(action, row, col);
                        }
                    };
                })(item.action, btn));
                btnGroup.appendChild(btn);
            }

            overlay.appendChild(btnGroup);

            // 오버레이 클릭 시 닫기
            overlay.addEventListener('click', function (ev: MouseEvent) {
                if (ev.target === overlay) overlay.remove();
            });

            cellEl.appendChild(overlay);
        }

        private _handleCellAction(action: string, row: number, col: number): void {
            const key = row + ',' + col;
            const idx = this._cellMap[key];
            const p = idx !== undefined ? this.portlets[idx] : null;

            if (this.OnCellAction) this.OnCellAction({ action, row, col, portlet: p });

            switch (action) {
                case 'enable':
                    this.enablePortlet(row, col);
                    break;
                case 'disable':
                    this.disablePortlet(row, col);
                    break;
                case 'remove':
                    this._removeFromCell(row, col);
                    break;
                case 'expand':
                    this._expandPortlet(row, col);
                    break;
                case 'replace':
                    this._showSelectModal(row, col, 'replace');
                    break;
                case 'refresh':
                    this.refreshCell(row, col);
                    break;
                case 'toggleRefresh':
                    if (p) {
                        var next = this.cycleCellRefreshInterval(row, col);
                        if (next > 0) this.refreshCell(row, col);
                    }
                    break;
            }
        }

        private _rescaleAllWrappers(): void { /* removed — iframe은 셀 크기 100%로 직접 렌더링 */ }


        // ── 보고서 선택 모달 ──

        private _selectModalOverlay: HTMLDivElement | null = null;
        private _selectModalSelected: any = null;
        private _selectModalIframe: HTMLIFrameElement | null = null;
        private _selectModalCollapsed: { [code: string]: boolean } = {};

        private _showSelectModal(row: number, col: number, mode?: 'add' | 'replace'): void {
            if (!this.rootEl) return;
            // 기존 모달 제거
            if (this._selectModalOverlay) {
                this._removePortalOverlay(this._selectModalOverlay);
                this._selectModalOverlay = null;
            }
            this._selectModalSelected = null;
            // 모드 미지정 시 셀 점유 여부로 자동 결정
            if (!mode) {
                var key = row + ',' + col;
                mode = (this._cellMap[key] !== undefined) ? 'replace' : 'add';
            }
            var modalTitle = (mode === 'replace') ? '보고서 교체' : '보고서 추가';

            var self = this;
            var audFullPath = ((window as any).AUD && (window as any).AUD.GlobalConfig) ? (window as any).AUD.GlobalConfig.AUD7_FULL_PATH : '';
            var webRoot = audFullPath ? audFullPath.replace(/\/AUD\/.*$/, '') : '/matrix';
            var themeImgPath = webRoot + '/portal/images/theme1';
            var reportIcoSrc = themeImgPath + '/product/i-aud_32px.png';
            var scIcoSrc = webRoot + '/servlet/Download.maf?resourceno=WEB_IMAGES/SC&flag=9';
            var folderIcoSrc = themeImgPath + '/tree/tree_folder.png';
            var folderOpenIcoSrc = themeImgPath + '/tree/tree_folder_open.png';
            var apiUrl = webRoot + '/portal/service/content_action.jsp';

            // 오버레이
            var overlay = document.createElement('div');
            overlay.className = 'select-modal-overlay';
            this._selectModalOverlay = overlay;

            // 모달
            var modal = document.createElement('div');
            modal.className = 'select-modal';

            // 헤더
            var header = document.createElement('div');
            header.className = 'select-modal-header';
            var h3 = document.createElement('h3');
            h3.textContent = modalTitle;
            header.appendChild(h3);
            var actions = document.createElement('div');
            actions.className = 'select-modal-header-actions';
            var selectBtn = document.createElement('button');
            selectBtn.className = 'select-modal-select-btn';
            selectBtn.textContent = '선택';
            selectBtn.addEventListener('click', function () {
                if (self._selectModalSelected) {
                    self._onSelectReport(row, col, self._selectModalSelected, audFullPath);
                    self._closeSelectModal();
                }
            });
            actions.appendChild(selectBtn);
            var closeBtn = document.createElement('button');
            closeBtn.className = 'select-modal-close';
            closeBtn.textContent = '×';
            closeBtn.addEventListener('click', function () { self._closeSelectModal(); });
            actions.appendChild(closeBtn);
            header.appendChild(actions);
            modal.appendChild(header);

            // 콘텐츠
            var contentDiv = document.createElement('div');
            contentDiv.className = 'select-modal-content';

            // 좌측: 트리
            var left = document.createElement('div');
            left.className = 'select-modal-left';

            // 검색
            var searchDiv = document.createElement('div');
            searchDiv.className = 'select-modal-search';
            var searchIco = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            searchIco.setAttribute('class', 'select-modal-search-ico');
            searchIco.setAttribute('viewBox', '0 0 24 24');
            searchIco.innerHTML = '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>';
            searchDiv.appendChild(searchIco);
            var searchInput = document.createElement('input');
            searchInput.type = 'text';
            searchInput.placeholder = '보고서 검색...';
            searchDiv.appendChild(searchInput);
            left.appendChild(searchDiv);

            // 트리 컨테이너
            var tree = document.createElement('div');
            tree.className = 'select-modal-tree';
            left.appendChild(tree);

            contentDiv.appendChild(left);

            // 우측: 미리보기
            var right = document.createElement('div');
            right.className = 'select-modal-right';
            var previewEmpty = document.createElement('div');
            previewEmpty.className = 'select-modal-preview-empty';
            previewEmpty.innerHTML = '<div class="empty-title">보고서를 선택하세요</div><div class="empty-sub">왼쪽 목록에서 보고서를 클릭하면<br/>미리보기가 표시됩니다</div>';
            right.appendChild(previewEmpty);
            contentDiv.appendChild(right);

            modal.appendChild(contentDiv);

            // 하단 정보 바 (처음엔 숨김)
            var infoBar = document.createElement('div');
            infoBar.className = 'select-modal-info-bar';
            infoBar.style.display = 'none';
            modal.appendChild(infoBar);

            overlay.appendChild(modal);
            overlay.addEventListener('click', function (e) { if (e.target === overlay) self._closeSelectModal(); });

            // Portal: document.body에 append (Shadow DOM 가림 방지)
            this._appendOverlayToBody(overlay);

            // SC 목록 로드 (ServerScript)
            var cachedNodes: any[] | null = null;
            this._loadScList(function (nodes: any[]) {
                cachedNodes = nodes;
                self._renderSelectTree(tree, nodes, reportIcoSrc, scIcoSrc, folderIcoSrc, folderOpenIcoSrc, right, infoBar, selectBtn, searchInput, audFullPath, row, col);
            });

            // 검색 이벤트 (캐시 데이터에서 필터)
            searchInput.addEventListener('input', function () {
                if (cachedNodes) {
                    while (tree.firstChild) tree.removeChild(tree.firstChild);
                    self._renderSelectTree(tree, cachedNodes, reportIcoSrc, scIcoSrc, folderIcoSrc, folderOpenIcoSrc, right, infoBar, selectBtn, searchInput, audFullPath, row, col);
                }
            });
        }

        private _closeSelectModal(): void {
            if (this._selectModalOverlay) {
                this._removePortalOverlay(this._selectModalOverlay);
                this._selectModalOverlay = null;
            }
            if (this._selectModalIframe) {
                this._selectModalIframe.src = 'about:blank';
                this._selectModalIframe = null;
            }
            this._selectModalSelected = null;
        }

        private _loadScList(callback: (nodes: any[]) => void): void {
            this._ensurePlatform();
            if (!this._viewer) { callback([]); return; }

            // 정렬 타입 조회 — 개인 옵션(OP03_RPT_SORT_BY_TOP) 우선, 없으면 전역(GFN_OPTION.OP03_RPT_SORT)
            var sortType = 0;
            try {
                // 1순위: 개인 옵션 — Content.jsp의 hidden input
                var userInput = (parent as any).document
                    && (parent as any).document.querySelector('input[name="OP03_RPT_SORT_BY_TOP"]');
                var userVal: string | null = userInput ? userInput.value : null;
                if (userVal && userVal !== "null" && userVal !== "undefined" && userVal !== "000" && userVal !== "0") {
                    var parsedUser = parseInt(userVal, 10);
                    if (!isNaN(parsedUser) && parsedUser !== 0) sortType = parsedUser;
                }
                // 2순위: 전역 옵션
                if (sortType === 0) {
                    var gfn = (parent as any).GFN_OPTION;
                    if (gfn && gfn.OP03_RPT_SORT) {
                        var parsed = parseInt(String(gfn.OP03_RPT_SORT), 10);
                        if (!isNaN(parsed)) sortType = parsed;
                    }
                }
            } catch (e) { }

            this._viewer.RunScriptEx("", "@EXT_PORTLET_DASHBOARD@PortletListSC", { SORT_TYPE: sortType }, function (p: any) {
                var nodes: any[] = [];
                try {
                    if (!p.Success || !p.DataSet) { callback([]); return; }
                    var rows = p.DataSet;
                    if (!rows || !rows.length) { callback([]); return; }

                    // folderMap 구성
                    var folderMap: any = {};

                    // 1차: 폴더 등록 (DB에서 온 DEFAULT 포함)
                    for (var i = 0; i < rows.length; i++) {
                        if (rows[i].TYPE === 'FL') {
                            folderMap[rows[i].CODE] = { code: rows[i].CODE, name: rows[i].NAME, children: [], reports: [] };
                        }
                    }
                    // DEFAULT가 없으면 수동 생성
                    if (!folderMap['DEFAULT']) {
                        folderMap['DEFAULT'] = { code: 'DEFAULT', name: 'DEFAULT', children: [], reports: [] };
                    }
                    var root = folderMap['DEFAULT'];

                    // 2차: 부모-자식 연결 + 보고서 배치
                    for (var j = 0; j < rows.length; j++) {
                        var row = rows[j];
                        var parentNode = folderMap[row.PARENT];
                        if (row.TYPE === 'FL') {
                            // 자기 자신이 루트면 skip (DEFAULT → -1)
                            if (row.CODE === 'DEFAULT') continue;
                            if (parentNode) {
                                parentNode.children.push(folderMap[row.CODE]);
                            }
                        } else {
                            if (parentNode) {
                                parentNode.reports.push({ code: row.CODE, name: row.NAME, type: row.TYPE });
                            }
                        }
                    }

                    // 3차: SC가 없는 빈 폴더 가지치기
                    var hasScInNode = function (node: any): boolean {
                        if (node.reports.length > 0) return true;
                        for (var c = 0; c < node.children.length; c++) {
                            if (hasScInNode(node.children[c])) return true;
                        }
                        return false;
                    };
                    var pruneEmpty = function (node: any): void {
                        var kept: any[] = [];
                        for (var c = 0; c < node.children.length; c++) {
                            if (hasScInNode(node.children[c])) {
                                pruneEmpty(node.children[c]);
                                kept.push(node.children[c]);
                            }
                        }
                        node.children = kept;
                    };
                    pruneEmpty(root);

                    nodes = [root];
                } catch (e) { }
                callback(nodes);
            });
        }

        private _loadSelectTree(apiUrl: string, rootFolder: string, callback: (nodes: any[]) => void): void {
            var nodes: any[] = [];
            var pending = 0;

            function fetchFolder(code: string, name: string, parent: any[], insertIndex: number) {
                pending++;
                // 미리 자리 확보 (응답 순서 무관하게 원래 위치 유지)
                var node: any = { code: code, name: name, children: [], reports: [] };
                if (insertIndex >= 0) {
                    parent[insertIndex] = node;
                } else {
                    parent.push(node);
                }

                var xhr = new XMLHttpRequest();
                xhr.open('POST', apiUrl, true);
                xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
                xhr.onload = function () {
                    pending--;
                    try {
                        var resp = JSON.parse(xhr.responseText);
                        if (resp.retList) {
                            // 폴더 수를 먼저 세서 children 배열 크기 확보
                            var folderIdx = 0;
                            for (var i = 0; i < resp.retList.length; i++) {
                                var item = resp.retList[i];
                                if (item.TYPE === 'FL') {
                                    node.children.length = folderIdx + 1;
                                    fetchFolder(item.CODE, item.NAME, node.children, folderIdx);
                                    folderIdx++;
                                } else {
                                    node.reports.push({ code: item.CODE, name: item.NAME, type: item.TYPE });
                                }
                            }
                        }
                    } catch (e) { }
                    if (pending === 0) callback(nodes);
                };
                xhr.onerror = function () { pending--; if (pending === 0) callback(nodes); };
                xhr.send('actionKey=searchMainMenuList&folderCode=' + encodeURIComponent(code));
            }

            fetchFolder(rootFolder, rootFolder, nodes, -1);
        }

        private _renderSelectTree(
            container: HTMLDivElement, nodes: any[],
            reportIcoSrc: string, scIcoSrc: string, folderIcoSrc: string, folderOpenIcoSrc: string,
            rightPanel: HTMLDivElement, infoBar: HTMLDivElement, selectBtn: HTMLButtonElement,
            searchInput: HTMLInputElement, audFullPath: string,
            targetRow: number, targetCol: number
        ): void {
            var self = this;
            var keyword = searchInput.value.toLowerCase().trim();

            function matchesSearch(name: string): boolean {
                return !keyword || name.toLowerCase().indexOf(keyword) >= 0;
            }

            function renderNode(node: any, parentEl: HTMLElement, depth: number) {
                // 루트 노드는 표시 안 함 (하위만)
                if (node.code === 'DEFAULT') {
                    for (var ci = 0; ci < node.children.length; ci++) renderNode(node.children[ci], parentEl, depth);
                    for (var ri = 0; ri < node.reports.length; ri++) renderReport(node.reports[ri], parentEl, depth);
                    return;
                }

                // 검색 시: 매칭되는 보고서가 있는 폴더만 표시
                var hasMatch = false;
                if (keyword) {
                    for (var mr = 0; mr < node.reports.length; mr++) {
                        if (matchesSearch(node.reports[mr].name) || matchesSearch(node.reports[mr].code)) { hasMatch = true; break; }
                    }
                    if (!hasMatch) {
                        for (var mc = 0; mc < node.children.length; mc++) {
                            if (hasMatchInNode(node.children[mc])) { hasMatch = true; break; }
                        }
                    }
                    if (!hasMatch && !matchesSearch(node.name)) return;
                }

                var isCollapsed = keyword ? false : self._selectModalCollapsed[node.code] !== false;

                // 폴더 버튼
                var folderBtn = document.createElement('button');
                folderBtn.className = 'select-modal-folder';
                folderBtn.style.paddingLeft = (depth * 16 + 8) + 'px';
                var arrowSvg = '<svg class="select-modal-folder-arrow' + (isCollapsed ? '' : ' open') + '" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
                var icoSrc = isCollapsed ? folderIcoSrc : folderOpenIcoSrc;
                folderBtn.innerHTML = arrowSvg + '<img src="' + icoSrc + '"><span>' + node.name + '</span>';
                parentEl.appendChild(folderBtn);

                // 하위 콘텐츠
                var childrenDiv = document.createElement('div');
                childrenDiv.className = 'select-modal-folder-children';
                if (isCollapsed) childrenDiv.style.maxHeight = '0';

                for (var ci2 = 0; ci2 < node.children.length; ci2++) renderNode(node.children[ci2], childrenDiv, depth + 1);
                for (var ri2 = 0; ri2 < node.reports.length; ri2++) {
                    if (!keyword || matchesSearch(node.reports[ri2].name) || matchesSearch(node.reports[ri2].code)) {
                        renderReport(node.reports[ri2], childrenDiv, depth + 1);
                    }
                }
                parentEl.appendChild(childrenDiv);

                // 접기/펼치기
                folderBtn.addEventListener('click', (function (code: string, btn: HTMLButtonElement, children: HTMLDivElement) {
                    return function () {
                        if (keyword) return;
                        var was = self._selectModalCollapsed[code] !== false;
                        self._selectModalCollapsed[code] = !was;
                        var arrow = btn.querySelector('.select-modal-folder-arrow');
                        if (arrow) { if (was) arrow.classList.add('open'); else arrow.classList.remove('open'); }
                        var imgs = btn.querySelectorAll('img');
                        if (imgs.length > 0) imgs[0].src = was ? folderOpenIcoSrc : folderIcoSrc;
                        if (was) {
                            children.style.maxHeight = children.scrollHeight + 'px';
                            children.addEventListener('transitionend', function h() { children.style.maxHeight = 'none'; children.removeEventListener('transitionend', h); });
                        } else {
                            children.style.maxHeight = children.scrollHeight + 'px';
                            requestAnimationFrame(function () { children.style.maxHeight = '0'; });
                        }
                    };
                })(node.code, folderBtn, childrenDiv));
            }

            function hasMatchInNode(node: any): boolean {
                for (var i = 0; i < node.reports.length; i++) {
                    if (matchesSearch(node.reports[i].name) || matchesSearch(node.reports[i].code)) return true;
                }
                for (var j = 0; j < node.children.length; j++) {
                    if (hasMatchInNode(node.children[j])) return true;
                }
                return false;
            }

            function renderReport(report: any, parentEl: HTMLElement, depth: number) {
                var icoSrc = (report.type === 'SC') ? scIcoSrc : reportIcoSrc;
                var btn = document.createElement('button');
                btn.className = 'select-modal-report';
                btn.style.paddingLeft = (depth * 16 + 8) + 'px';
                btn.innerHTML = '<img src="' + icoSrc + '"><span>' + report.name + '</span>';
                btn.addEventListener('click', function () {
                    // 선택 하이라이트
                    var allReports = container.querySelectorAll('.select-modal-report');
                    for (var i = 0; i < allReports.length; i++) allReports[i].classList.remove('selected');
                    btn.classList.add('selected');

                    self._selectModalSelected = report;
                    selectBtn.classList.add('active');

                    // 미리보기 업데이트
                    while (rightPanel.firstChild) rightPanel.removeChild(rightPanel.firstChild);
                    var previewHeader = document.createElement('div');
                    previewHeader.className = 'select-modal-preview-header';
                    previewHeader.innerHTML = '<img src="' + icoSrc + '"><div><div class="select-modal-preview-title">' + report.name + '</div><div class="select-modal-preview-code">' + report.code + '</div></div>';
                    rightPanel.appendChild(previewHeader);

                    var iframeWrap = document.createElement('div');
                    iframeWrap.style.cssText = 'flex:1;overflow:hidden;';
                    if (self._selectModalIframe) { self._selectModalIframe.src = 'about:blank'; }
                    self._selectModalIframe = document.createElement('iframe');
                    self._selectModalIframe.style.cssText = 'width:100%;height:100%;border:none;';
                    self._selectModalIframe.src = audFullPath + '/main.jsp?id=' + report.code;
                    iframeWrap.appendChild(self._selectModalIframe);
                    rightPanel.appendChild(iframeWrap);

                    // 하단 정보 바
                    infoBar.style.display = 'flex';
                    infoBar.innerHTML = '<img src="' + icoSrc + '"><div class="select-modal-info-name">' + report.name + '</div><div class="select-modal-info-code">' + report.code + '</div>';
                });
                parentEl.appendChild(btn);
            }

            // 렌더링 시작
            for (var ni = 0; ni < nodes.length; ni++) renderNode(nodes[ni], container, 0);
        }

        private _onSelectReport(row: number, col: number, report: any, audFullPath: string): void {
            var key = row + ',' + col;
            var existingSpan = this._spanMap[key];
            var cs = existingSpan ? existingSpan.cs : 1;
            var rs = existingSpan ? existingSpan.rs : 1;

            var newIdx = this.portlets.length;
            this.portlets.push({
                id: report.code || 'EXT_' + newIdx,
                title: report.name || '',
                col: col - 1, row: row - 1,
                colSpan: cs, rowSpan: rs,
                color: '', icon: '',
                content: '', previewUrl: audFullPath + '/main.jsp?id=' + report.code,
                rowIndex: newIdx, dataRow: null, visible: true, scale: 'fit', refreshInterval: 0
            });
            this._cellMap[key] = newIdx;
            this._updateSingleCell(row, col);
            this._updateToolbarState();
            this._fireLayoutChanged();
        }

        private _expandPortlet(row: number, col: number): void {
            const key = row + ',' + col;
            const idx = this._cellMap[key];
            if (idx === undefined || !this.portlets[idx]) return;
            const p = this.portlets[idx];
            if (!this.rootEl) return;

            // 기존 오버레이 제거
            if (this._expandOverlay) {
                this._removePortalOverlay(this._expandOverlay);
                this._expandOverlay = null;
            }

            const self = this;
            const overlay = document.createElement('div');
            overlay.className = 'expand-overlay';
            this._expandOverlay = overlay;

            const card = document.createElement('div');
            card.className = 'expand-card';

            // 헤더
            const header = document.createElement('div');
            header.className = 'expand-header';
            if (p.color) header.style.borderLeftColor = p.color;
            if (p.icon) { const iconEl = document.createElement('span'); iconEl.className = 'cell-icon'; iconEl.textContent = p.icon; header.appendChild(iconEl); }
            const titleEl = document.createElement('span');
            titleEl.className = 'expand-title';
            titleEl.textContent = p.title;
            header.appendChild(titleEl);

            const closeBtn = document.createElement('button');
            closeBtn.className = 'expand-close';
            closeBtn.innerHTML = '&times;';
            closeBtn.addEventListener('click', function () {
                self._removePortalOverlay(overlay);
                self._expandOverlay = null;
            });
            header.appendChild(closeBtn);
            card.appendChild(header);

            // 콘텐츠
            const body = document.createElement('div');
            body.className = 'expand-body';
            if (p.previewUrl) {
                const iframe = document.createElement('iframe');
                iframe.src = p.previewUrl;
                iframe.style.cssText = 'width:100%;height:100%;border:none;';
                body.appendChild(iframe);
            } else if (p.content) {
                body.innerHTML = p.content;
            }
            card.appendChild(body);

            overlay.appendChild(card);
            overlay.addEventListener('click', function (e) {
                if (e.target === overlay) {
                    self._removePortalOverlay(overlay);
                    self._expandOverlay = null;
                }
            });
            this._appendOverlayToBody(overlay);
        }

        /** 포틀릿 교체 모달 — 배치되지 않은 포틀릿 목록에서 선택 */
        private _showReplaceModal(row: number, col: number): void {
            if (!this.rootEl) return;
            if (this._replaceOverlay) {
                this._removePortalOverlay(this._replaceOverlay);
                this._replaceOverlay = null;
            }

            const key = row + ',' + col;
            const currentIdx = this._cellMap[key];
            const currentP = currentIdx !== undefined ? this.portlets[currentIdx] : null;

            // 현재 배치되지 않은 포틀릿 목록 수집
            const placedIndices: { [idx: number]: boolean } = {};
            for (let k in this._cellMap) {
                if (this._cellMap.hasOwnProperty(k)) placedIndices[this._cellMap[k]] = true;
            }
            const available: { idx: number; portlet: PortletItem }[] = [];
            for (let i = 0; i < this.portlets.length; i++) {
                if (!placedIndices[i]) available.push({ idx: i, portlet: this.portlets[i] });
            }

            const overlay = document.createElement('div');
            overlay.className = 'replace-overlay';
            this._replaceOverlay = overlay;
            const selfReplace = this;

            const card = document.createElement('div');
            card.className = 'replace-card';

            const header = document.createElement('div');
            header.className = 'replace-header';
            header.innerHTML = '<span>포틀릿 교체</span>';
            const closeBtn = document.createElement('button');
            closeBtn.className = 'expand-close';
            closeBtn.innerHTML = '&times;';
            closeBtn.addEventListener('click', function () {
                selfReplace._removePortalOverlay(overlay);
                selfReplace._replaceOverlay = null;
            });
            header.appendChild(closeBtn);
            card.appendChild(header);

            if (currentP) {
                const currentInfo = document.createElement('div');
                currentInfo.className = 'replace-current';
                currentInfo.innerHTML = '<span class="replace-label">현재:</span> '
                    + (currentP.icon ? '<span class="cell-icon">' + currentP.icon + '</span> ' : '')
                    + '<strong>' + currentP.title + '</strong>';
                card.appendChild(currentInfo);
            }

            const listWrap = document.createElement('div');
            listWrap.className = 'replace-list';

            const self = this;

            if (available.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'replace-empty';
                empty.textContent = '교체 가능한 포틀릿이 없습니다.';
                listWrap.appendChild(empty);
            } else {
                for (let i = 0; i < available.length; i++) {
                    const item = available[i];
                    const btn = document.createElement('button');
                    btn.className = 'replace-item';
                    btn.innerHTML = (item.portlet.icon ? '<span class="cell-icon">' + item.portlet.icon + '</span> ' : '')
                        + '<span class="replace-item-title">' + item.portlet.title + '</span>'
                        + '<span class="replace-item-id">' + item.portlet.id + '</span>';
                    if (item.portlet.color) btn.style.borderLeftColor = item.portlet.color;
                    btn.addEventListener('click', (function (newIdx: number) {
                        return function () {
                            // 교체 실행
                            self._cellMap[key] = newIdx;
                            const np = self.portlets[newIdx];
                            np.col = col - 1; np.row = row - 1;
                            if (np.dataRow) {
                                np.dataRow.SetValue(self.config.ColField || 'COL', np.col);
                                np.dataRow.SetValue(self.config.RowField || 'ROW', np.row);
                            }
                            self._removePortalOverlay(overlay);
                            self._replaceOverlay = null;
                            self._render();
                            self._fireLayoutChanged();
                        };
                    })(item.idx));
                    listWrap.appendChild(btn);
                }
            }

            card.appendChild(listWrap);
            overlay.appendChild(card);
            overlay.addEventListener('click', function (e) {
                if (e.target === overlay) {
                    selfReplace._removePortalOverlay(overlay);
                    selfReplace._replaceOverlay = null;
                }
            });
            this._appendOverlayToBody(overlay);
        }

        private _removeFromCell(r: number, c: number): void {
            const key = r + ',' + c;
            const idx = this._cellMap[key];
            if (idx === undefined) return;
            const p = this.portlets[idx];
            const self = this;

            const doRemove = function () {
                if (self.OnPortletClose && p) {
                    const closeArgs = { id: p.id, title: p.title, dataRow: p.dataRow, cancel: false };
                    self.OnPortletClose(closeArgs);
                    if (closeArgs.cancel) return;
                }
                delete self._cellMap[key];
                self._updateSingleCell(r, c);
                self._updateToolbarState();
                self._fireLayoutChanged();
            };

            const name = p ? (p.title || p.id) : '';
            this._showConfirm('포틀릿 제거', name + ' 포틀릿을 제거하시겠습니까?', [], doRemove);
        }

        // ── 셀 크기 변경 ──

        private _startCellResize(e: MouseEvent, row: number, col: number): void {
            if (!this.gridEl) return;
            const cellRects: { row: number; col: number; left: number; top: number; right: number; bottom: number }[] = [];
            const allCells = this.gridEl.querySelectorAll('.editor-cell');
            for (let i = 0; i < allCells.length; i++) {
                const cr = parseInt(allCells[i].getAttribute('data-row')!), cc = parseInt(allCells[i].getAttribute('data-col')!);
                const rect = allCells[i].getBoundingClientRect();
                const sp = this._spanMap[cr + ',' + cc];
                if (sp && (sp.cs > 1 || sp.rs > 1)) {
                    const sw = (rect.right - rect.left) / sp.cs, sh = (rect.bottom - rect.top) / sp.rs;
                    for (let dr = 0; dr < sp.rs; dr++) { for (let dc = 0; dc < sp.cs; dc++) { cellRects.push({ row: cr + dr, col: cc + dc, left: rect.left + sw * dc, top: rect.top + sh * dr, right: rect.left + sw * (dc + 1), bottom: rect.top + sh * (dr + 1) }); } }
                } else { cellRects.push({ row: cr, col: cc, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }); }
            }

            this._resizing = { row, col, cellRects, lastTargetR: row, lastTargetC: col };
            this._resizePreviewEl = document.createElement('div');
            this._resizePreviewEl.className = 'resize-preview';
            this.gridEl.style.position = 'relative';
            this.gridEl.appendChild(this._resizePreviewEl);

            const initSpan = this._spanMap[row + ',' + col] || { cs: 1, rs: 1 };
            this._updateResizePreview(row, col, initSpan.rs, initSpan.cs);

            const self = this;
            this._resizeMoveHandler = function (ev: MouseEvent) { self._onResizeMove(ev); };
            this._resizeUpHandler = function (ev: MouseEvent) { self._onResizeEnd(ev); };
            document.addEventListener('mousemove', this._resizeMoveHandler);
            document.addEventListener('mouseup', this._resizeUpHandler);
            document.body.style.userSelect = 'none';
        }

        private _onResizeMove(e: MouseEvent): void {
            if (!this._resizing || !this.gridEl) return;
            const rects = this._resizing.cellRects;
            var foundCell = false;
            let targetR = this._resizing.row, targetC = this._resizing.col;
            for (let i = 0; i < rects.length; i++) {
                if (e.clientX >= rects[i].left && e.clientX <= rects[i].right && e.clientY >= rects[i].top && e.clientY <= rects[i].bottom) {
                    targetR = rects[i].row; targetC = rects[i].col; foundCell = true; break;
                }
            }
            // gap 영역이면 마지막 셀 유지
            if (!foundCell && this._resizing.lastTargetR !== undefined) {
                targetR = this._resizing.lastTargetR; targetC = this._resizing.lastTargetC;
            } else {
                this._resizing.lastTargetR = targetR; this._resizing.lastTargetC = targetC;
            }

            var rs = Math.max(1, Math.min(targetR - this._resizing.row + 1, this._rows - this._resizing.row + 1));
            var cs = Math.max(1, Math.min(targetC - this._resizing.col + 1, this._cols - this._resizing.col + 1));

            // 이전과 동일하면 스킵
            if (this._resizePreviewEl && (this._resizePreviewEl as any)._cs === cs && (this._resizePreviewEl as any)._rs === rs) return;

            // 병합 불가 영역 체크
            if (rs > 1 || cs > 1) {
                var canResize = true;
                var ak = this._resizing.row + ',' + this._resizing.col;
                for (var dr = 0; dr < rs; dr++) {
                    for (var dc = 0; dc < cs; dc++) {
                        if (dr === 0 && dc === 0) continue;
                        if (this._isCellInMergedArea(this._resizing.row + dr, this._resizing.col + dc, ak)) { canResize = false; break; }
                    }
                    if (!canResize) break;
                }
                if (!canResize) return;
            }

            this._updateResizePreview(this._resizing.row, this._resizing.col, rs, cs);

            // 빗금 클래스 적용
            const allCells = this.gridEl.querySelectorAll('.editor-cell');
            for (let i = 0; i < allCells.length; i++) {
                allCells[i].classList.remove('resize-anchor', 'resize-target');
            }
            const anchorRow = this._resizing.row, anchorCol = this._resizing.col;
            for (let dr = 0; dr < rs; dr++) {
                for (let dc = 0; dc < cs; dc++) {
                    const cr = anchorRow + dr, cc = anchorCol + dc;
                    const cellEl = this.gridEl.querySelector('.editor-cell[data-row="' + cr + '"][data-col="' + cc + '"]');
                    if (cellEl) {
                        if (dr === 0 && dc === 0) cellEl.classList.add('resize-anchor');
                        else cellEl.classList.add('resize-target');
                    }
                }
            }
        }

        private _onResizeEnd(_e: MouseEvent): void {
            if (!this._resizing) return;
            const row = this._resizing.row, col = this._resizing.col;
            const rs = Math.max(1, this._resizing.lastTargetR - row + 1), cs = Math.max(1, this._resizing.lastTargetC - col + 1);

            // 리사이즈 UI 정리 (빗금 클래스 제거)
            if (this.gridEl) {
                const allCells = this.gridEl.querySelectorAll('.editor-cell');
                for (let i = 0; i < allCells.length; i++) allCells[i].classList.remove('resize-anchor', 'resize-target');
            }
            if (this._resizeMoveHandler) { document.removeEventListener('mousemove', this._resizeMoveHandler); this._resizeMoveHandler = null; }
            if (this._resizeUpHandler) { document.removeEventListener('mouseup', this._resizeUpHandler); this._resizeUpHandler = null; }
            if (this._resizePreviewEl && this._resizePreviewEl.parentElement) this._resizePreviewEl.parentElement.removeChild(this._resizePreviewEl);
            this._resizePreviewEl = null; this._resizing = null;
            document.body.style.userSelect = '';

            // 이미 병합된 셀이 영역에 포함되어 있으면 차단
            const ak = row + ',' + col;
            if (rs > 1 || cs > 1) {
                for (let dr = 0; dr < rs; dr++) {
                    for (let dc = 0; dc < cs; dc++) {
                        if (dr === 0 && dc === 0) continue;
                        if (this._isCellInMergedArea(row + dr, col + dc, ak)) return;
                    }
                }
            }

            // 영향받는 포틀릿 수집
            const affected: string[] = [];
            if (rs > 1 || cs > 1) {
                for (let dr = 0; dr < rs; dr++) {
                    for (let dc = 0; dc < cs; dc++) {
                        const k = (row + dr) + ',' + (col + dc);
                        if (k !== ak && this._cellMap[k] !== undefined) {
                            const p = this.portlets[this._cellMap[k]];
                            if (p) affected.push(p.title || p.id);
                        }
                    }
                }
            }

            const self = this;
            const doResize = function () {
                // 이전 span 가져오기
                var oldSp = self._spanMap[ak];
                var oldRs = oldSp ? oldSp.rs : 1, oldCs = oldSp ? oldSp.cs : 1;

                // 1) 이전 병합 해제 (이전 영역 셀 복구)
                if (oldRs > 1 || oldCs > 1) {
                    delete self._spanMap[ak];
                    self._patchSplit(row, col, oldRs, oldCs);
                }

                // 2) 새 병합 적용
                if (rs > 1 || cs > 1) {
                    for (let dr = 0; dr < rs; dr++) {
                        for (let dc = 0; dc < cs; dc++) {
                            const k = (row + dr) + ',' + (col + dc);
                            if (k !== ak && self._cellMap[k] !== undefined) delete self._cellMap[k];
                        }
                    }
                    self._spanMap[ak] = { cs, rs };
                    self._patchMerge(row, col, rs, cs);
                }
                self._updateToolbarState(); self._fireLayoutChanged();
            };

            if (affected.length > 0) {
                this._showConfirm('셀 크기 변경', '리사이즈 영역의 포틀릿이 제거됩니다.', affected, doResize);
            } else {
                doResize();
            }
        }

        private _updateResizePreview(row: number, col: number, rs: number, cs: number): void {
            if (!this._resizePreviewEl || !this._resizing) return;
            const gridRect = this.gridEl!.getBoundingClientRect();
            const rects = this._resizing.cellRects;
            let minL = Infinity, minT = Infinity, maxR = 0, maxB = 0;
            for (let dr = 0; dr < rs; dr++) { for (let dc = 0; dc < cs; dc++) { const tr = row + dr, tc = col + dc; for (let i = 0; i < rects.length; i++) { if (rects[i].row === tr && rects[i].col === tc) { if (rects[i].left < minL) minL = rects[i].left; if (rects[i].top < minT) minT = rects[i].top; if (rects[i].right > maxR) maxR = rects[i].right; if (rects[i].bottom > maxB) maxB = rects[i].bottom; break; } } } }
            if (minL < Infinity) {
                this._resizePreviewEl.style.left = (minL - gridRect.left) + 'px';
                this._resizePreviewEl.style.top = (minT - gridRect.top) + 'px';
                this._resizePreviewEl.style.width = (maxR - minL) + 'px';
                this._resizePreviewEl.style.height = (maxB - minT) + 'px';
                this._resizePreviewEl.innerHTML = '<span class="resize-preview-label">' + cs + ' x ' + rs + '</span>';
                (this._resizePreviewEl as any)._cs = cs; (this._resizePreviewEl as any)._rs = rs;
            }
        }

        // ── 4. 확인 다이얼로그 ──

        private _showConfirm(title: string, msg: string, items: string[], onOk: () => void): void {
            if (!this.rootEl) return;
            this._closeActiveOverlay();

            const overlay = document.createElement('div');
            overlay.className = 'confirm-overlay';

            const dialog = document.createElement('div');
            dialog.className = 'confirm-dialog';

            // 헤더: 아이콘 + 제목
            let html = '<div class="confirm-dialog-header">'
                + '<div class="confirm-dialog-icon"><svg viewBox="0 0 20 20" fill="none" stroke="#2a4b78" stroke-width="1.5"><circle cx="10" cy="10" r="8"/><path d="M10 6v5M10 13.5v.5"/></svg></div>'
                + '<span class="confirm-dialog-title">' + title + '</span>'
                + '</div>';

            // 본문: 메시지 + 아이템 목록
            html += '<div class="confirm-dialog-body">';
            html += '<p class="confirm-dialog-msg">' + msg + '</p>';
            if (items.length > 0) {
                html += '<div class="confirm-dialog-items">';
                for (let i = 0; i < items.length; i++) {
                    html += '<div class="confirm-item-card">'
                        + '<div class="confirm-item-icon"><svg viewBox="0 0 16 16" fill="none" stroke="#2a4b78" stroke-width="1.5"><rect x="2" y="2" width="12" height="12" rx="2"/><path d="M5 8h6"/></svg></div>'
                        + '<div class="confirm-item-info"><span class="confirm-item-name">' + items[i] + '</span></div>'
                        + '</div>';
                }
                html += '</div>';
            }
            html += '</div>';

            // 푸터: 취소/확인 버튼
            html += '<div class="confirm-dialog-footer">'
                + '<button class="confirm-btn-cancel">취소</button>'
                + '<button class="confirm-btn-ok">확인</button>'
                + '</div>';

            dialog.innerHTML = html;

            const self2 = this;
            dialog.querySelector('.confirm-btn-cancel')!.addEventListener('click', function () { self2._closeActiveOverlay(); });
            dialog.querySelector('.confirm-btn-ok')!.addEventListener('click', function () { self2._closeActiveOverlay(); onOk(); });

            overlay.appendChild(dialog);
            overlay.addEventListener('click', function (e) { if (e.target === overlay) self2._closeActiveOverlay(); });
            this._appendOverlayToBody(overlay);
            this._activeOverlay = overlay;
        }

        // ── 이벤트 발화 ──

        /** 스왑 확인 다이얼로그 — OLD ↕ NEW 카드 비교 */
        private _activeOverlay: HTMLDivElement | null = null;

        // 다음 _render()에서 셀 등장 애니메이션을 끄기 위한 1회성 플래그 (병합/분할 같은 편집 액션용)
        private _suppressCellAnim: boolean = false;

        // iframe lazy loading
        private _savedIframes: { [id: string]: HTMLIFrameElement } = {};
        private _deferredIframes: { body: HTMLDivElement; url: string; timer: any }[] = [];

        private _fillCellBody(body: HTMLDivElement, p: PortletItem): void {
            if (p.previewUrl) {
                body.classList.add('cell-body-preview');
                // 기존 iframe 재사용
                if (this._savedIframes[p.id]) {
                    body.appendChild(this._savedIframes[p.id]);
                    delete this._savedIframes[p.id];
                    return;
                }
                // placeholder first
                var ph = document.createElement('div');
                ph.className = 'cell-preview-placeholder';
                // 투명 셀(TransparentCells) + 보기 모드면 자리 상자를 칠하지 않는다 — 회색 상자가 먼저 떴다 사라지는 깜빡임을 없앤다.
                var quiet = this._transparentCells && this.rootEl && this.rootEl.classList.contains('view-mode');
                ph.style.cssText = quiet
                    ? 'width:100%;height:100%;'
                    : 'display:flex;align-items:center;justify-content:center;width:100%;height:100%;background:linear-gradient(135deg,#f0f4f8 0%,#e8edf4 100%);color:#b0bec5;font-size:11px;';
                if (!quiet) ph.textContent = p.title || p.id;
                body.appendChild(ph);
                // Designer 실행 전에는 iframe 로드를 스킵 (배치만 표시)
                if (this._isDesigner && !this._hasRun) {
                    return;
                }
                var self = this;
                var portletRef = p;
                // 지연 0 이면 바로 싣는다(PreviewLoadDelay). 아니면 그 시간 뒤에 — 편집 중 무거운 보고서를 바로 싣지 않으려는 지연이다.
                if (this._previewLoadDelay <= 0) {
                    this._loadIframeInto(body, p.previewUrl, p);
                    return;
                }
                var timer = setTimeout(function () {
                    self._loadIframeInto(body, portletRef.previewUrl, portletRef);
                }, this._previewLoadDelay);
                this._deferredIframes.push({ body: body, url: p.previewUrl, timer: timer });
            } else if (p.content) {
                body.innerHTML = p.content;
            }
        }

        private _loadIframeInto(body: HTMLDivElement, url: string, p?: PortletItem): void {
            // remove placeholder
            var ph = body.querySelector('.cell-preview-placeholder');
            if (ph) ph.remove();
            // skip if already has iframe
            if (body.querySelector('iframe')) return;
            var iframe = document.createElement('iframe');
            iframe.className = 'cell-preview-iframe';
            iframe.src = url;
            iframe.setAttribute('loading', 'lazy');
            iframe.setAttribute('frameborder', '0');
            iframe.setAttribute('scrolling', 'no');
            if (p && p.id) iframe.setAttribute('data-portlet-id', p.id);
            body.appendChild(iframe);
            // 투명 셀 보기 모드: 셀 안 뷰어 페이지가 기본 회색 배경을 칠하기 전에 투명 스타일을 끼워 넣는다 (숨기지 않으므로 지연 없음)
            if (this._transparentCells && this.rootEl && this.rootEl.classList.contains('view-mode')) {
                this._injectTransparentBackdrop(iframe);
            }
        }

        // 같은 출처 iframe 의 문서가 생기는 즉시 <style> 을 넣는다. 부모의 rAF 는 그 프레임의 페인트보다 먼저 실행되므로
        // 문서의 첫 페인트 전에 들어간다. 문서가 load 되면 루프를 끝낸다. 다른 출처면 접근 예외가 나므로 조용히 끝낸다.
        private _injectTransparentBackdrop(iframe: HTMLIFrameElement): void {
            var STYLE_ID = 'portlet-transparent-backdrop';
            var done = false;
            iframe.addEventListener('load', function () { done = true; });
            var tick = function () {
                if (done || !iframe.isConnected) return;
                try {
                    var doc = iframe.contentDocument;
                    var head = doc && (doc.head || doc.documentElement);
                    if (head && !doc.getElementById(STYLE_ID) && doc.location && doc.location.href !== 'about:blank') {
                        var st = doc.createElement('style');
                        st.id = STYLE_ID;
                        // iframe 을 품은 조상(폼·웹컨테이너 래퍼)도 투명 — clearBackdrop() 이 로드 뒤에 하는 일을 첫 페인트부터. :has() 미지원 브라우저는 로드 뒤 clearBackdrop() 에 맡긴다
                        st.textContent = 'html, body, #AudViewer { background: transparent !important; }'
                            + ' :has(iframe) { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }';
                        head.insertBefore(st, head.firstChild);
                    }
                } catch (e) { done = true; return; }
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        }

        private _cancelDeferredIframes(): void {
            for (var i = 0; i < this._deferredIframes.length; i++) {
                clearTimeout(this._deferredIframes[i].timer);
            }
            this._deferredIframes = [];
        }

        private _closeActiveOverlay(): void {
            if (this._activeOverlay) {
                this._removePortalOverlay(this._activeOverlay);
            }
            this._activeOverlay = null;
            // 이 인스턴스가 띄운 confirm-overlay가 추적 배열에 남아있으면 모두 제거
            if (this._portalOverlays) {
                for (let i = this._portalOverlays.length - 1; i >= 0; i--) {
                    const ov = this._portalOverlays[i];
                    if (ov && ov.classList && ov.classList.contains('confirm-overlay')) {
                        this._removePortalOverlay(ov);
                    }
                }
            }
        }

        private _showSwapConfirm(srcPortlet: any, tgtPortlet: any, onOk: () => void, onCancel: () => void): void {
            if (!this.rootEl) { onCancel(); return; }
            this._closeActiveOverlay();

            const overlay = document.createElement('div');
            overlay.className = 'confirm-overlay';

            const dialog = document.createElement('div');
            dialog.className = 'confirm-dialog';

            // 헤더
            const header = document.createElement('div');
            header.className = 'confirm-dialog-header';
            header.innerHTML = '<div class="confirm-dialog-icon"><svg viewBox="0 0 20 20" fill="none" stroke="#2a4b78" stroke-width="1.5"><path d="M4 8l6-6 6 6M4 12l6 6 6-6"/></svg></div><span class="confirm-dialog-title">셀 교체</span>';
            dialog.appendChild(header);

            // 본문
            const body = document.createElement('div');
            body.className = 'confirm-dialog-body';

            const msg = document.createElement('p');
            msg.className = 'confirm-dialog-msg';
            msg.textContent = '두 셀의 포틀릿 위치가 교체됩니다.';
            body.appendChild(msg);

            const makeCard = function (p: any, label: string, labelCls: string): HTMLDivElement {
                const card = document.createElement('div');
                card.className = 'confirm-replace-card';
                card.innerHTML = '<div class="replace-ico">' + (p.icon || '📄') + '</div>'
                    + '<div class="replace-info"><div class="replace-name">' + (p.title || p.id) + '</div><div class="replace-code">' + p.id + '</div></div>'
                    + '<span class="replace-label ' + labelCls + '">' + label + '</span>';
                return card;
            };

            body.appendChild(makeCard(tgtPortlet, 'OLD', 'old'));

            const arrow = document.createElement('div');
            arrow.className = 'confirm-replace-arrow';
            arrow.textContent = '⇅';
            body.appendChild(arrow);

            body.appendChild(makeCard(srcPortlet, 'NEW', 'new'));
            dialog.appendChild(body);

            // 푸터
            const footer = document.createElement('div');
            footer.className = 'confirm-dialog-footer';

            const cancelBtn = document.createElement('button');
            cancelBtn.className = 'confirm-btn-cancel';
            cancelBtn.textContent = '취소';
            const self = this;
            cancelBtn.addEventListener('click', function () { self._closeActiveOverlay(); onCancel(); });
            footer.appendChild(cancelBtn);

            const okBtn = document.createElement('button');
            okBtn.className = 'confirm-btn-ok';
            okBtn.textContent = '교체';
            okBtn.addEventListener('click', function () { self._closeActiveOverlay(); onOk(); });
            footer.appendChild(okBtn);

            dialog.appendChild(footer);
            overlay.appendChild(dialog);
            overlay.addEventListener('click', function (e) { if (e.target === overlay) { self._closeActiveOverlay(); onCancel(); } });
            this._appendOverlayToBody(overlay);
            this._activeOverlay = overlay;
        }

        /** 플랫폼 참조 자동 감지 (Matrix, AUD, Designer 모드 등) */
        private _detectPlatform(): void {
            try {
                // ExternalComponent 참조 (mSetting 보유) - DOM walk (먼저 탐색)
                this._findEcRef();

                // AUD 경로
                var _AUD = (window as any).AUD || (parent as any).AUD;
                if (_AUD && _AUD.GlobalConfig) {
                    this._audFullPath = _AUD.GlobalConfig.AUD7_FULL_PATH || '';
                }

                // AUD.GetMainViewer()로 Viewer 접근
                var _viewer: any = null;
                try {
                    if (_AUD && _AUD.GetMainViewer) {
                        _viewer = _AUD.GetMainViewer();
                        this._viewer = _viewer;
                    }
                } catch (e) { }

                // Edit 모드 감지 (viewer.Mode === 0)
                if (_viewer && _viewer.Mode !== undefined) {
                    this._isDesigner = _viewer.Mode === 0;
                } else {
                    try {
                        this._isDesigner = window.location.href.indexOf('designer.jsp') >= 0;
                    } catch (e) { }
                }

                // 보고서 코드 — Viewer에서 직접 가져오기
                if (!this._reportCode && _viewer && _viewer.GetReportInfo) {
                    try {
                        var info = _viewer.GetReportInfo();
                        this._reportCode = (info && info.CODE) || '';
                    } catch (e) { }
                }

                // Matrix(ScriptMatrix) — Viewer에서 가져오기
                if (!this._matrix && _viewer) {
                    try {
                        this._matrix = _viewer.ScriptMatrix || _viewer.mScriptMatrix || null;
                    } catch (e) { }
                }
                // fallback: window.Matrix → parent.Matrix → parent.parent.Matrix
                if (!this._matrix) {
                    this._matrix = (window as any).Matrix || null;
                }
                if (!this._matrix) {
                    try { this._matrix = (parent as any).Matrix || null; } catch (e) { }
                }
                if (!this._matrix) {
                    try { this._matrix = (parent as any).parent.Matrix || null; } catch (e) { }
                }
                // fallback: iframe 체인에서 AUD.GetMainViewer 탐색
                if (!this._matrix) {
                    try {
                        var w: any = window;
                        for (var depth = 0; depth < 5 && w; depth++) {
                            if (w.AUD && w.AUD.GetMainViewer) {
                                var v = w.AUD.GetMainViewer();
                                if (v) { this._matrix = v.ScriptMatrix || v.mScriptMatrix || null; }
                                if (this._matrix) break;
                            }
                            if (w === w.parent) break;
                            w = w.parent;
                        }
                    } catch (e) { }
                }

                // 컴포넌트 이름 — Viewer에서 mBridge === this인 ExternalComponent 탐색
                if (this._componentName === '*' && _viewer) {
                    try {
                        var self = this;
                        if (_viewer.Document && _viewer.Document.GetAllControls) {
                            _viewer.Document.GetAllControls(function (ctrl: any) {
                                if (ctrl.Type === 'ExternalComponent' && ctrl.mBridge === self && ctrl.Name) {
                                    self._componentName = ctrl.Name;
                                }
                            });
                        }
                    } catch (e) { }
                }
            } catch (e) { }
        }

        /** ExternalComponent(mSetting 보유) DOM 참조 탐색 */
        private _findEcRef(): void {
            if (this._ecRef) return;
            if (!this.container) return;
            var walker: any = this.container;
            while (walker) {
                if (walker.mSetting && walker.mSetting.ComponentData !== undefined) {
                    this._ecRef = walker;
                    return;
                }
                walker = walker.parentElement || (walker.getRootNode && walker.getRootNode() !== walker ? (walker.getRootNode() as any).host : null);
            }
        }

        private _autoSerialize(): void {
            try {
                var ec = (this as any)._ecRef;
                if (!ec && this.container) {
                    // Shadow DOM host에서 ExternalComponent 참조 찾기
                    var shadowRoot = this.container.getRootNode && this.container.getRootNode();
                    if (shadowRoot && (shadowRoot as any).host) {
                        var host = (shadowRoot as any).host;
                        // AUD ExternalComponent의 mSetting.ComponentData에 직접 저장
                        if (host.parentElement && (host.parentElement as any).mSetting) {
                            ec = host.parentElement;
                        }
                    }
                }
                // mSetting.ComponentData에 직접 저장
                if (this.container) {
                    var root = this.container.getRootNode && this.container.getRootNode();
                    if (root) {
                        // AUD 프레임워크의 ExternalComponent 인스턴스를 통해 ComponentData 업데이트
                        var componentData: any = {};
                        this.Serialize(componentData);
                        // mSetting에 접근 가능한 경우
                        var walker: any = this.container;
                        while (walker) {
                            if (walker.mSetting && walker.mSetting.ComponentData !== undefined) {
                                walker.mSetting.ComponentData = componentData;
                                break;
                            }
                            walker = walker.parentElement || (walker.getRootNode && walker.getRootNode() !== walker ? (walker.getRootNode() as any).host : null);
                        }
                    }
                }
            } catch (e) { }
        }

        /** Designer 모드에서 자동 저장 (Matrix.SaveReport 호출) */
        private _autoSave(): void {
            this._ensurePlatform();
            if (!this._isDesigner) return;
            var _sm = this._matrix || (this._viewer && (this._viewer.ScriptMatrix || this._viewer.mScriptMatrix)) || null;
            if (!_sm) return;
            var self = this;

            // ComponentData 동기화
            this._autoSerialize();

            if (this._saveTimer) clearTimeout(this._saveTimer);
            if (this._isSaving) {
                // 저장 중이면 3초 후 재시도
                this._saveTimer = setTimeout(function () { self._autoSave(); }, 3000);
                return;
            }
            var delay = (parseInt(this.config.AutoSaveDelay) || 1) * 1000;
            this._saveTimer = setTimeout(function () {
                self._isSaving = true;
                try {
                    var info = _sm.GetReportInfo();
                    _sm.SaveReport(info.CODE, info.NAME, info.PARENT, info.DESC || '');
                } catch (e) { }
                setTimeout(function () { self._isSaving = false; }, 5000);
            }, delay);
        }

        /** 알림 메시지 표시 (AUD.MessageBox > alert fallback) */
        private _showAlert(msg: string): void {
            try {
                var _AUD = (window as any).AUD || (parent as any).AUD;
                if (_AUD && _AUD.MessageBox && _AUD.MessageBox.Information) {
                    _AUD.MessageBox.Information(msg, '');
                    return;
                }
            } catch (e) { }
            alert(msg);
        }

        /** 플랫폼 참조가 비어있으면 재감지 */
        private _ensurePlatform(): void {
            if (!this._viewer || !this._audFullPath || !this._reportCode) {
                this._detectPlatform();
            }
        }

        /** 개인화 레이아웃 저장 (DB) */
        /** 툴바 개인화 배지 업데이트 */
        private _updateUserLayoutBadge(): void {
            if (!this._userLayoutBadgeEl) return;
            if (this._hasUserLayout) {
                this._userLayoutBadgeEl.className = 'tb-user-layout-badge tb-badge-on';
                this._userLayoutBadgeEl.textContent = '개인화됨';
                this._userLayoutBadgeEl.title = '현재 사용자의 개인화 레이아웃이 저장되어 있습니다';
            } else {
                this._userLayoutBadgeEl.className = 'tb-user-layout-badge tb-badge-off';
                this._userLayoutBadgeEl.textContent = '기본';
                this._userLayoutBadgeEl.title = '저장된 개인화가 없습니다 (기본 레이아웃)';
            }
        }

        /** 개인화 존재 여부 확인 */
        private _checkUserLayoutExists(): void {
            if (!this._viewer || !this._reportCode) return;
            var self = this;
            this._viewer.RunScriptEx("", "@EXT_PORTLET_DASHBOARD@PortletGetLayout", {
                VS_REPORT_CODE: this._reportCode,
                VS_COMPONENT_NAME: this._componentName
            }, function (p: any) {
                try {
                    if (p.Success && p.DataSet) {
                        self._hasUserLayout = !!p.DataSet.exists;
                    }
                } catch (e) { }
                self._updateUserLayoutBadge();
            });
        }

        // quiet: true 면 성공 알림을 띄우지 않는다(편집 종료 확인창에서 저장할 때). 실패 알림은 항상 띄운다.
        private _saveUserLayout(quiet?: boolean): void {
            var layoutJson = this.getLayoutForSave();
            // 외부 이벤트 핸들러 호출 (호환성)
            if (this.OnSaveUserLayout) {
                this.OnSaveUserLayout({ layoutJson: layoutJson });
                return; // 외부에서 처리
            }
            // 내장 처리 (ServerScript)
            this._ensurePlatform();
            if (!this._viewer || !this._reportCode) return;
            var self = this;
            this._viewer.RunScriptEx("", "@EXT_PORTLET_DASHBOARD@PortletSaveLayout", {
                VS_REPORT_CODE: this._reportCode,
                VS_COMPONENT_NAME: this._componentName,
                VS_LAYOUT_JSON: layoutJson
            }, function (p: any) {
                try {
                    if (p.Success && p.DataSet) {
                        var resp = p.DataSet;
                        if (resp.success) {
                            self._hasUserLayout = true;
                            self._updateUserLayoutBadge();
                            if (!quiet) self._showAlert('개인화 저장 완료');
                        } else {
                            self._showAlert('저장 실패: ' + (resp.error || ''));
                        }
                    } else {
                        self._showAlert('저장 실패: ' + (p.Message || ''));
                    }
                } catch (e) {
                    self._showAlert('저장 응답 오류');
                }
            });
        }

        /** 개인화 레이아웃 초기화 (DB 삭제 + 기본 레이아웃 복원)
         *  quiet: true 면 알림을 띄우지 않고 기본 레이아웃 재로드도 하지 않는다(편집 종료 때 이미 기본과 같은 상태에서 서버 개인화만 지울 때). */
        private _resetUserLayout(quiet?: boolean): void {
            // 외부 이벤트 핸들러 호출 (호환성)
            if (this.OnResetUserLayout) {
                this.OnResetUserLayout();
                return; // 외부에서 처리
            }
            // 내장 처리 (ServerScript)
            this._ensurePlatform();
            if (!this._viewer || !this._reportCode) return;
            var self = this;
            this._viewer.RunScriptEx("", "@EXT_PORTLET_DASHBOARD@PortletResetLayout", {
                VS_REPORT_CODE: this._reportCode,
                VS_COMPONENT_NAME: this._componentName
            }, function (p: any) {
                try {
                    if (p.Success && p.DataSet && p.DataSet.success) {
                        var defaultJson = self.getDefaultLayoutJson();
                        if (defaultJson && !quiet) { self.loadUserLayout(defaultJson); }
                        self._hasUserLayout = false;
                        self._updateUserLayoutBadge();
                        if (!quiet) self._showAlert('초기화 완료 — 기본 레이아웃으로 복원됨');
                    } else {
                        self._showAlert('초기화 실패: ' + ((p.DataSet && p.DataSet.error) || p.Message || ''));
                    }
                } catch (e) {
                    self._showAlert('초기화 응답 오류');
                }
            });
        }

        /** CardList 컴포넌트 자동 연결 (드래그&드롭, 패널 접기/펼치기) */
        private _connectCardList(): void {
            var cardListName = this.config.CardListName || '';
            var ecCardList: any = null;

            // 1. CardListName 옵션이 지정된 경우 — ScriptMatrix.getObject()로 조회
            var _sm = this._matrix || (this._viewer && (this._viewer.ScriptMatrix || this._viewer.mScriptMatrix)) || null;
            if (cardListName && _sm) {
                try { ecCardList = _sm.getObject(cardListName); } catch (e) { }
            }

            // 2. 지정되지 않았거나 못 찾았으면 — Viewer.Document에서 자동 탐색
            if (!ecCardList && this._viewer && this._viewer.Document && this._viewer.Document.GetAllControls) {
                try {
                    var candidates: any[] = [];
                    this._viewer.Document.GetAllControls(function (ctrl: any) {
                        if (ctrl.Type === 'ExternalComponent' && ctrl.mSetting &&
                            (ctrl.mSetting.ComponentId === 'reportListComponent' ||
                             ctrl.mSetting.ClassName === 'ReportListComponent')) {
                            candidates.push(ctrl);
                        }
                    });
                    // CardListName이 지정되어 있으면 Name 일치 확인
                    if (cardListName) {
                        for (var i = 0; i < candidates.length; i++) {
                            if (candidates[i].Name === cardListName) { ecCardList = candidates[i]; break; }
                        }
                    } else if (candidates.length === 1) {
                        // 1개만 있으면 자동 연결
                        ecCardList = candidates[0];
                    }
                } catch (e) { }
            }

            if (!ecCardList) return;

            var self = this;
            var baseUrl = this._audFullPath ? this._audFullPath + '/main.jsp' : '';

            if (ecCardList.IsReady) {
                this._bindCardListModel(ecCardList, baseUrl);
            } else {
                var origReady = ecCardList.OnComponentReady;
                ecCardList.OnComponentReady = function (sender: any, args: any) {
                    if (origReady) origReady(sender, args);
                    self._bindCardListModel(ecCardList, baseUrl);
                };
            }
        }

        /** CardList 모델 이벤트 바인딩 */
        private _bindCardListModel(ecCardList: any, baseUrl: string): void {
            var listModel: any = null;
            try { listModel = ecCardList.getModel(); } catch (e) { }
            if (!listModel) return;

            listModel.config.DataMode = 'API';
            listModel._loadFromAPI();

            var self = this;

            listModel.OnItemDragStart = function (args: any) {
                self.setDropCandidate({
                    id: args.code, title: args.name, icon: args.icon, color: args.color,
                    previewUrl: baseUrl + '?id=' + args.code, content: ''
                });
            };

            listModel.OnItemDragEnd = function () {
                var dropPoint = listModel.getLastDropPoint();
                var cell = self.getCellAtPoint(dropPoint.x, dropPoint.y);
                if (cell) {
                    self.dropToCell(cell.row, cell.col);
                } else {
                    self.clearDropCandidate();
                }
            };

            this.OnCellDragStart = function () { listModel.pauseLoading(); };
            this.OnCellDragEnd = function () { listModel.resumeLoading(); };

            var origWidth = ecCardList.Width || 320;
            var collapsedWidth = 36;
            var ecLayout = this._ecRef;

            listModel.OnPanelCollapse = function () {
                self.setViewMode(true);
                if (ecLayout && ecCardList) {
                    var diff = origWidth - collapsedWidth;
                    ecCardList.Width = collapsedWidth;
                    ecLayout.Left = ecLayout.Left - diff;
                    ecLayout.Width = ecLayout.Width + diff;
                }
            };
            listModel.OnPanelExpand = function () {
                if (ecLayout && ecCardList) {
                    var diff = origWidth - collapsedWidth;
                    ecCardList.Width = origWidth;
                    ecLayout.Left = ecLayout.Left + diff;
                    ecLayout.Width = ecLayout.Width - diff;
                }
                self.setViewMode(false);
            };
        }

        private _fireLayoutChanged(): void {
            // 레이아웃 변경 시 ComponentData 자동 업데이트
            this._autoSerialize();
            // Designer 모드 자동 저장
            this._autoSave();
            if (!this.OnLayoutChanged) return;
            const sm: { [k: string]: string } = {};
            for (let k in this._spanMap) { if (this._spanMap.hasOwnProperty(k)) sm[k] = this._spanMap[k].cs + 'x' + this._spanMap[k].rs; }
            const cm: { [k: string]: string } = {};
            for (let k in this._cellMap) { if (this._cellMap.hasOwnProperty(k)) { const idx = this._cellMap[k]; cm[k] = this.portlets[idx] ? this.portlets[idx].id : String(idx); } }
            this.OnLayoutChanged({ cols: this._cols, rows: this._rows, gap: this._gap, spanMap: sm, cellMap: cm, colSizes: this.getColumnSizes(), rowSizes: this.getRowSizes() });
        }
    }

    global.AUD = global.AUD || {};
    global.AUD.PortletLayoutComponent = PortletLayoutComponent;

})(window);