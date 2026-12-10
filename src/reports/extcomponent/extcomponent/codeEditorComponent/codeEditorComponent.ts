import { DataSet } from "@AUD_CLIENT/data/DataSet";

(function (global: any) {
    'use strict';

    interface SyntaxRules {
        keywordMap: Record<string, boolean>;
        keywordsCaseSensitive: boolean;
        lineComment: string | null;
        blockOpen: string | null;
        blockClose: string | null;
        stringQuotes: string;
        tripleQuotes: boolean;
        jsonKeyOnly: boolean;
    }

    function buildKeywordMap(words: string[]): Record<string, boolean> {
        const map: Record<string, boolean> = {};
        for (let i = 0; i < words.length; i++) { map[words[i]] = true; }
        return map;
    }

    const JS_KEYWORDS: string[] = [
        'var', 'let', 'const', 'function', 'return', 'if', 'else', 'for', 'while', 'do',
        'switch', 'case', 'break', 'continue', 'new', 'this', 'typeof', 'instanceof',
        'try', 'catch', 'finally', 'throw', 'class', 'extends', 'import', 'export',
        'default', 'from', 'async', 'await', 'yield', 'null', 'undefined', 'true',
        'false', 'void', 'delete', 'in', 'of'
    ];

    const SQL_KEYWORDS: string[] = [
        'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'INSERT',
        'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'TABLE',
        'INDEX', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'AS', 'ORDER', 'BY',
        'GROUP', 'HAVING', 'UNION', 'ALL', 'DISTINCT', 'TOP', 'LIMIT', 'OFFSET',
        'BETWEEN', 'LIKE', 'EXISTS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'COUNT',
        'SUM', 'AVG', 'MAX', 'MIN', 'COALESCE', 'ISNULL', 'CAST', 'CONVERT', 'DECLARE',
        'BEGIN', 'COMMIT', 'ROLLBACK', 'EXEC', 'EXECUTE', 'PROCEDURE', 'VIEW'
    ];

    const JSON_KEYWORDS: string[] = ['true', 'false', 'null'];

    const PY_KEYWORDS: string[] = [
        'def', 'class', 'if', 'elif', 'else', 'for', 'while', 'return', 'import',
        'from', 'as', 'try', 'except', 'finally', 'raise', 'with', 'yield', 'lambda',
        'pass', 'break', 'continue', 'and', 'or', 'not', 'in', 'is', 'None', 'True',
        'False', 'self', 'print', 'global', 'nonlocal', 'assert', 'del'
    ];

    const KEYWORDS: Record<string, SyntaxRules | null> = {
        'javascript': {
            keywordMap: buildKeywordMap(JS_KEYWORDS),
            keywordsCaseSensitive: true,
            lineComment: '//',
            blockOpen: '/*',
            blockClose: '*/',
            stringQuotes: '"\'`',
            tripleQuotes: false,
            jsonKeyOnly: false
        },
        'typescript': null,
        'sql': {
            keywordMap: buildKeywordMap(SQL_KEYWORDS),
            keywordsCaseSensitive: false,
            lineComment: '--',
            blockOpen: '/*',
            blockClose: '*/',
            stringQuotes: "'",
            tripleQuotes: false,
            jsonKeyOnly: false
        },
        'json': {
            keywordMap: buildKeywordMap(JSON_KEYWORDS),
            keywordsCaseSensitive: true,
            lineComment: null,
            blockOpen: null,
            blockClose: null,
            stringQuotes: '"',
            tripleQuotes: false,
            jsonKeyOnly: true
        },
        'python': {
            keywordMap: buildKeywordMap(PY_KEYWORDS),
            keywordsCaseSensitive: true,
            lineComment: '#',
            blockOpen: null,
            blockClose: null,
            stringQuotes: '"\'',
            tripleQuotes: true,
            jsonKeyOnly: false
        }
    };
    KEYWORDS['typescript'] = KEYWORDS['javascript'];

    class CodeEditorComponent implements IComponentBridge {
        private container: HTMLElement | null = null;
        private config: any = {};
        private wrapperEl: HTMLDivElement | null = null;
        private textareaEl: HTMLTextAreaElement | null = null;
        private highlightEl: HTMLPreElement | null = null;
        private lineNumbersEl: HTMLDivElement | null = null;
        private codeValue: string = '';
        private resizeObserver: ResizeObserver | null = null;

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = config || {};
            const theme: string = this.config.Theme || 'dark';
            const fontSize: number = this.config.FontSize || 13;
            const showLines: boolean = this.config.ShowLineNumbers !== false;
            const readOnly: boolean = this.config.ReadOnly === true;

            this.wrapperEl = document.createElement('div');
            this.wrapperEl.className = 'code-editor-wrapper code-theme-' + theme;
            this.wrapperEl.style.fontSize = fontSize + 'px';

            if (showLines) {
                this.lineNumbersEl = document.createElement('div');
                this.lineNumbersEl.className = 'code-line-numbers';
                this.lineNumbersEl.textContent = '1';
                this.wrapperEl.appendChild(this.lineNumbersEl);
                const self0 = this;
                this.lineNumbersEl.addEventListener('wheel', function (e: WheelEvent) {
                    if (self0.textareaEl) { self0.textareaEl.scrollTop += e.deltaY; }
                });
            }

            const editArea: HTMLDivElement = document.createElement('div');
            editArea.className = 'code-edit-area';

            this.highlightEl = document.createElement('pre');
            this.highlightEl.className = 'code-highlight';
            this.highlightEl.setAttribute('aria-hidden', 'true');
            editArea.appendChild(this.highlightEl);

            this.textareaEl = document.createElement('textarea');
            this.textareaEl.className = 'code-textarea';
            this.textareaEl.spellcheck = false;
            this.textareaEl.readOnly = readOnly;

            if (this.config.WordWrap) {
                this.textareaEl.style.whiteSpace = 'pre-wrap';
                this.highlightEl.style.whiteSpace = 'pre-wrap';
            }

            editArea.appendChild(this.textareaEl);
            this.wrapperEl.appendChild(editArea);
            container.appendChild(this.wrapperEl);

            const self = this;
            this.textareaEl.addEventListener('input', function () { self._onInput(); });
            this.textareaEl.addEventListener('scroll', function () { self._syncScroll(); });
            this.textareaEl.addEventListener('keydown', function (e: KeyboardEvent) { self._onKeyDown(e); });

            /*
             * 호스트가 팝업/탭처럼 처음엔 숨겨진 상태로 컴포넌트를 생성하는 경우(예: 비활성 Form 안의
             * ExternalComponent), Create() 시점의 container 크기가 0이거나 실제 표시 크기와 다를 수 있고
             * 이후 호스트가 Resize()를 다시 호출해 주지 않으면 wrapperEl이 그 크기로 굳어버려 내용이
             * 화면보다 커도 스크롤 영역 자체가 어긋난다. ResizeObserver로 container의 실제 렌더 크기를
             * 직접 관찰해 wrapperEl을 항상 맞춰준다.
             */
            if (typeof ResizeObserver !== 'undefined') {
                this.resizeObserver = new ResizeObserver(function () { self._syncSize(); });
                this.resizeObserver.observe(container);
            }
        }

        Resize(width: number, height: number): void {
            if (this.wrapperEl) {
                this.wrapperEl.style.width = width + 'px';
                this.wrapperEl.style.height = height + 'px';
            }
        }

        private _syncSize(): void {
            if (!this.container || !this.wrapperEl) return;
            const rect = this.container.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                this.wrapperEl.style.width = rect.width + 'px';
                this.wrapperEl.style.height = rect.height + 'px';
            }
        }

        Dispose(): void {
            if (this.resizeObserver) { this.resizeObserver.disconnect(); this.resizeObserver = null; }
            if (this.container) { this.container.innerHTML = ''; }
            this.container = null;
            this.wrapperEl = null;
            this.textareaEl = null;
            this.highlightEl = null;
            this.lineNumbersEl = null;
            this.codeValue = '';
        }
        ApplyDataSource(ds:DataSet):void{

        }
        SetData(data: any): void {
            if (!data) return;
            let code: string = '';
            if (typeof data === 'string') { code = data; }
            else if (data.text || data.code) { code = data.text || data.code; }
            else if (data.rows && data.rows.length > 0) {
                const row = (data.rows || data.Rows)[0];
                code = String(Array.isArray(row) ? row[0] : row[Object.keys(row)[0]] || '');
            }
            this._setCode(code);
        }

        GetValue(): string[] { return [this.codeValue]; }

        SetValue(values: string[]): void {
            if (values && values.length > 0) { this._setCode(values[0]); }
        }

        Serialize(target: any): void { target.codeValue = this.codeValue; }

        Deserialize(source: any): void {
            if (source && source.codeValue) { this._setCode(source.codeValue); }
        }

        setLanguage(lang: string): void { this.config.Language = lang; this._highlight(); }

        setTheme(theme: string): void {
            if (this.wrapperEl) { this.wrapperEl.className = 'code-editor-wrapper code-theme-' + theme; }
        }

        getCode(): string { return this.codeValue; }

        setCode(code: string): void { this._setCode(code); }

        clear(): void { this._setCode(''); }

        setReadOnly(readOnly: boolean): void {
            if (this.textareaEl) { this.textareaEl.readOnly = readOnly; }
        }

        /*
         * \r\n(또는 단독 \r)이 codeValue에 그대로 남아있으면, 하이라이트 결과를 innerHTML로 주입할 때
         * 브라우저의 HTML 입력 스트림 전처리 단계에서 <span> 안에 갇힌 \r가 \n으로 다시 변환되어
         * 실제 줄바꿈(뒤따르는 진짜 \n)과 합쳐지지 않고 별도의 줄바꿈으로 렌더링된다. 그 결과 해당 줄이
         * 화면에는 2줄로 보이는데 줄번호는 1개만 매겨져 있어, 그 아래 모든 줄번호가 밀려버린다.
         * 소스를 저장하는 시점에 전부 \n으로 정규화해 이 문제를 원천 차단한다.
         */
        private _normalizeNewlines(text: string): string {
            return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        }

        private _setCode(code: string): void {
            this.codeValue = this._normalizeNewlines(code || '');
            if (this.textareaEl) { this.textareaEl.value = this.codeValue; }
            this._highlight();
            this._updateLineNumbers();
        }

        private _onInput(): void {
            this.codeValue = this._normalizeNewlines(this.textareaEl!.value);
            this._highlight();
            this._updateLineNumbers();
        }

        private _onKeyDown(e: KeyboardEvent): void {
            if (e.key === 'Tab') {
                e.preventDefault();
                const ta = this.textareaEl!;
                const start: number = ta.selectionStart;
                const end: number = ta.selectionEnd;
                const tabSize: number = this.config.TabSize || 4;
                let spaces: string = '';
                for (let i = 0; i < tabSize; i++) spaces += ' ';
                ta.value = ta.value.substring(0, start) + spaces + ta.value.substring(end);
                ta.selectionStart = ta.selectionEnd = start + tabSize;
                this._onInput();
            }
        }

        private _syncScroll(): void {
            if (this.highlightEl && this.textareaEl) {
                this.highlightEl.scrollTop = this.textareaEl.scrollTop;
                this.highlightEl.scrollLeft = this.textareaEl.scrollLeft;
            }
            if (this.lineNumbersEl && this.textareaEl) {
                this.lineNumbersEl.scrollTop = this.textareaEl.scrollTop;
            }
        }

        private _highlight(): void {
            if (!this.highlightEl) return;
            const lang: string = (this.config.Language || 'text').toLowerCase();
            this.highlightEl.innerHTML = this._tokenize(this.codeValue, lang) + '\n';
        }

        private _tokenize(code: string, lang: string): string {
            const rules: SyntaxRules | null | undefined = KEYWORDS[lang];
            if (!rules) return this._escapeHtml(code);

            let out: string = '';
            const n: number = code.length;
            let i: number = 0;

            while (i < n) {
                const ch: string = code.charAt(i);

                if (rules.blockOpen && code.substring(i, i + rules.blockOpen.length) === rules.blockOpen) {
                    const closeIdx: number = code.indexOf(rules.blockClose!, i + rules.blockOpen.length);
                    const end: number = closeIdx < 0 ? n : closeIdx + rules.blockClose!.length;
                    out += '<span class="hl-comment">' + this._escapeHtml(code.substring(i, end)) + '</span>';
                    i = end;
                    continue;
                }

                if (rules.lineComment && code.substring(i, i + rules.lineComment.length) === rules.lineComment) {
                    const nl: number = code.indexOf('\n', i);
                    const end: number = nl < 0 ? n : nl;
                    out += '<span class="hl-comment">' + this._escapeHtml(code.substring(i, end)) + '</span>';
                    i = end;
                    continue;
                }

                if (rules.stringQuotes.indexOf(ch) >= 0) {
                    const end: number = this._scanString(code, i, ch, rules.tripleQuotes);
                    const text: string = code.substring(i, end);
                    if (rules.jsonKeyOnly) {
                        let k: number = end;
                        while (k < n && (code.charAt(k) === ' ' || code.charAt(k) === '\t')) k++;
                        if (code.charAt(k) === ':') {
                            out += '<span class="hl-string">' + this._escapeHtml(text) + '</span>';
                        } else {
                            out += this._escapeHtml(text);
                        }
                    } else {
                        out += '<span class="hl-string">' + this._escapeHtml(text) + '</span>';
                    }
                    i = end;
                    continue;
                }

                if (ch >= '0' && ch <= '9') {
                    let j: number = i;
                    while (j < n) {
                        const c: string = code.charAt(j);
                        if ((c >= '0' && c <= '9') || c === '.') j++;
                        else break;
                    }
                    out += '<span class="hl-number">' + this._escapeHtml(code.substring(i, j)) + '</span>';
                    i = j;
                    continue;
                }

                if (this._isWordStart(ch)) {
                    let j: number = i;
                    while (j < n && this._isWordPart(code.charAt(j))) j++;
                    const word: string = code.substring(i, j);
                    const lookupKey: string = rules.keywordsCaseSensitive ? word : word.toUpperCase();
                    if (rules.keywordMap[lookupKey]) {
                        out += '<span class="hl-keyword">' + this._escapeHtml(word) + '</span>';
                    } else {
                        out += this._escapeHtml(word);
                    }
                    i = j;
                    continue;
                }

                out += this._escapeHtml(ch);
                i++;
            }

            return out;
        }

        private _scanString(code: string, start: number, quote: string, supportsTriple: boolean): number {
            const n: number = code.length;
            if (supportsTriple && code.charAt(start + 1) === quote && code.charAt(start + 2) === quote) {
                let j: number = start + 3;
                while (j < n) {
                    if (code.charAt(j) === quote && code.charAt(j + 1) === quote && code.charAt(j + 2) === quote) {
                        return j + 3;
                    }
                    j++;
                }
                return n;
            }
            let j: number = start + 1;
            while (j < n) {
                const c: string = code.charAt(j);
                if (c === '\\') { j += 2; continue; }
                if (c === quote) { return j + 1; }
                if (c === '\n' && quote !== '`') { return j; }
                j++;
            }
            return n;
        }

        private _isWordStart(ch: string): boolean {
            if (ch === '_') return true;
            if (ch >= 'a' && ch <= 'z') return true;
            if (ch >= 'A' && ch <= 'Z') return true;
            return false;
        }

        private _isWordPart(ch: string): boolean {
            if (this._isWordStart(ch)) return true;
            if (ch >= '0' && ch <= '9') return true;
            return false;
        }

        private _updateLineNumbers(): void {
            if (!this.lineNumbersEl) return;
            const lines: string[] = this.codeValue.split('\n');
            const nums: string[] = [];
            for (let i = 1; i <= lines.length; i++) { nums.push(String(i)); }
            this.lineNumbersEl.innerHTML = nums.join('\n');
        }

        private _escapeHtml(text: string): string {
            return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        }


    }

    global.AUD = global.AUD || {};
    global.AUD.CodeEditorComponent = CodeEditorComponent;

})(window);
