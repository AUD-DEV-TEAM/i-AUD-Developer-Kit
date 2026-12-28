# i-AUD Developer Kit

## 1. 소개 
### 1.1. AUD Platform
- AUD플랫폼은 업무시스템 화면 개발을 위한 솔루션으로 기존 <BI 툴>, <리포팅 툴>, <시각화 분석 툴>,
<UI/UX 툴>, <JSP/Java 개발>로 해 왔던 다양한 화면 개발이 가능한 통합 UI 개발 플랫폼입니다.
하나의 플랫폼에서 정형/비정형 보고서, OLAP, Dashboard, Report 등 다양한 형태의 화면을 제작할 수 있으며,
지금까지 UI / UX 툴로 개발했던 각종 웹 화면이나 JSP / Java로 개발했던 화면들도 복잡하고 어려운 개발과정 없이 쉽고 빠르게 개발할 수 있습니다. 
또한 Low Code 개발을 위한 다양한 AI 기술이 적용되어 있어 코딩을 모르는 사용자도 쉽게 업무용 화면을 개발할 수 있습니다.  


### 1.2. i-AUD
- i-AUD는 AUD Platform의 핵심 도구로, WYSIWYG(위지윅) 방식의 웹 애플리케이션 개발 환경을 제공합니다.
- TypeScript(JavaScript) 기반의 단일 언어로 **클라이언트(Client Script)**와 서버(Server Script) 개발이 모두 가능하며,
Java, Python, .NET, Perl 등의 별도 언어 학습 없이도 손쉽게 접근할 수 있습니다.

### 1.3. i-AUD Developer Kit 
**i-AUD Developer Kit**은 [Visual Studio Code (VS Code)](https://code.visualstudio.com/)에서 **i-AUD 보고서 및 스크립트**를 개발할 수 있도록 지원하는 공식 확장(extension) 도구입니다.

이 확장을 통해 다음과 같은 작업을 손쉽게 수행할 수 있습니다:

- i-AUD 보고서의 다운로드 및 업로드
- TypeScript 기반 클라이언트/서버 스크립트 개발
- 자동 빌드 및 배포
- 명령어 기반 보고서 실행 및 테스트
- 보고서 컨트롤에 대한 코드 자동 생성
- AI 바이브 코딩을 위한 MCP 서버 및 Claude Skills 제공

> 💡 또한, GitHub Copilot 기반의 AI 코딩 에디터인 **[Cursor](https://www.cursor.so/)**에서도 완벽하게 호환됩니다.

### 주요 기능 요약

| 기능 | 설명 |
|------|------|
| **보고서 다운로드 / 업로드** | 서버와 로컬 간 프로그램 및 디자인 동기화 |
| **스크립트 자동 생성** | 클라이언트 및 서버 스크립트 기본 구조 자동 생성 |
| **Control 변수 자동 생성** | 보고서 내 모든 UI 컨트롤에 대한 변수 선언 자동화 |
| **TypeScript 지원** | `.ts` 확장자로 스크립트를 개발 및 자동 빌드 지원 |
| **SQL 실행 도우미** | SQL을 선택 후 실행하여 결과를 콘솔에 출력 |
| **JavaScript ↔ Text 변환** | JS 배열 문자열 ↔ 일반 텍스트 변환 도구 제공 |
| **인증 갱신** | 서버 세션 만료 시 인증 정보 갱신 |
| **AI 바이브 코딩** | Claude Code + MCP 서버를 활용한 AI 보고서 개발 |
 

## 2. i-AUD 개발 환경 설정

### 2.1 자동 설치 (권장, Windows)

설치 관리자 `install.cmd` 가 개발에 필요한 프로그램 설치부터 seed project 구성까지 한 번에 처리합니다.
Windows 10(1809) 이상 64비트와 인터넷 연결이 필요합니다.

1. [install.cmd](https://raw.githubusercontent.com/AUD-DEV-TEAM/i-AUD-Developer-Kit/main/install.cmd) 를 내려받아 더블클릭합니다. (이미 이 저장소를 받았다면 폴더 안의 `install.cmd` 를 실행합니다.)
2. `1) 설치` 를 고르고 seed project 를 둘 폴더, AUD 서버 주소, 사용자 ID, API Key 를 입력합니다. 사내 프록시를 쓰면 프록시 주소도 입력합니다.
3. 설치가 끝나면 점검 결과 표가 나옵니다. `[실패]` 항목이 있으면 해결한 뒤 다시 실행합니다. 이미 설치된 항목은 건너뜁니다.
4. VS Code 로 프로젝트 폴더를 열고, Claude 확장에 로그인한 뒤 `.mcp.json` 의 MCP 서버 사용을 허용합니다.

| 설치·구성 항목 | 방법 |
|------|------|
| Git, Node.js LTS, VS Code, Chrome | `winget` 으로 설치 (없을 때만. Node.js 는 20.19 미만이면 LTS 로 올림) |
| TypeScript | `npm install -g typescript` (전역 `tsc` 가 없을 때만) |
| i-AUD Developer Kit 확장 | 이 저장소의 [GitHub 릴리스](https://github.com/AUD-DEV-TEAM/i-AUD-Developer-Kit/releases) 에 올라온 vsix 를 내려받아 설치 |
| Claude 확장 (Claude Code) | VS Code Marketplace 에서 설치 |
| seed project | 이 저장소를 `git clone` 한 뒤 `npm install` |
| `.vscode/settings.json` | 입력한 서버 주소, 사용자 ID, API Key 로 `aud.config` 생성 |
| `.mcp.json` | `aud_mcp_server`, `chrome-devtools` MCP 서버 등록 |
| `.claude/settings.json` | AUD 표준 자동 검사 hook 등록 (5.6 참고. 이미 있는 설정은 그대로 두고 이 항목만 추가) |

설치 관리자는 세 가지 모드로 실행할 수 있습니다.

| 모드 | 실행 | 하는 일 |
|------|------|------|
| 설치 | `install.cmd -Mode install` | 위 표의 항목을 구성합니다. 이미 있는 것은 건너뜁니다. |
| 업데이트 | `install.cmd -Mode update` | 확장과 킷 파일(`types`, `.claude`, `CLAUDE.md`)을 최신으로 바꿉니다. `.mcp.json` 과 hook 등록에 빠진 항목이 있으면 채웁니다. `src/reports` 와 `.vscode/settings.json` 은 건드리지 않습니다. |
| 점검 | `install.cmd -Mode check` | 아무것도 바꾸지 않고 현재 상태만 확인합니다. |

```bat
:: 묻지 않고 설치 (API Key 는 설치 후 .vscode/settings.json 에 직접 입력)
install.cmd -Mode install -ProjectPath D:\aud_report -ServiceUrl http://aaa.com:8080 -UserName myid -Yes

:: 내려받아 둔 vsix 로 확장 설치
install.cmd -Mode install -VsixPath D:\download\i-aud-0.1.105.vsix
```

> - AUD 서버 계정에는 **i-AUD Designer 권한과 개발자 권한**이 모두 있어야 합니다.
> - API Key 발급 방법은 2.2 의 설정 예시에 있는 `<인증키 생성 방법>` 을 참고하세요.
> - Claude 계정 로그인과 AUD 로그인은 설치 관리자가 대신하지 않습니다.
> - 프록시·방화벽이 있는 환경에서는 `github.com`, `registry.npmjs.org`, `marketplace.visualstudio.com`, `api.anthropic.com`, `claude.ai` 접속이 허용되어야 합니다.

### 2.2 수동 설치

#### 1) 프로그램을 설치합니다.
- [Git](https://git-scm.com/), [Node.js](https://nodejs.org/) 20.19 이상, [VS Code](https://code.visualstudio.com/), TypeScript(`npm install -g typescript`)
- VS Code 확장: i-AUD Developer Kit ([GitHub 릴리스](https://github.com/AUD-DEV-TEAM/i-AUD-Developer-Kit/releases)의 vsix 를 `code --install-extension <파일>.vsix` 로 설치), Claude Code

#### 2) GitHub에서 개발 환경에 필요한 seed project를 다운로드 합니다.
- GIT-URL : https://github.com/AUD-DEV-TEAM/i-AUD-Developer-Kit 
- 터미널에서 아래 명령어를 실행 하여, 프로젝트 빌드에 필요한 외부 라이브러리를 설치하고 VS Code 로 엽니다.
```sh
git clone https://github.com/AUD-DEV-TEAM/i-AUD-Developer-Kit.git D:\aud_report
cd D:\aud_report
npm install
code .
```
#### 3) 개발 서버에 연결을 위한 정보를 셋팅 합니다.
  - vs-code 작업디렉토리 하위에 `.vscode/settings.json` 파일을 추가하고 아래와 같이 설정 합니다.

```json
{
    "aud.config": {
        "SourcePath": "", // 소스 디렉토리. 비워 두면 tsconfig.json 위치를 기준으로 src\reports 를 자동으로 찾습니다.
        "OutputPath": "", // 출력 디렉토리. 비워 두면 tsconfig.json 의 outDir 를 기준으로 out\src\reports 를 자동으로 찾습니다.
        "ServiceURL": "http://aaa.com:8080",  // AUD Platform 서버 주소 
        "UserName": "{your account name}",  // AUD Platform 서버의 계정이름
        "ApiKey": "{your api key}",  // API Key
                                    // <인증키 생성 방법> 
                                    //  1. AUD Platform Admin의 시스템 옵션에서 개인 인증키 활성화 정보를 등록 합니다.
                                    //      USE_PRIVATE_AUTH_KEY=Y
                                    //  2. 인증 키 관리 메뉴에서 "개인용 Access Token 발급"에서 "Access Token 생성"을 통해 발급받습니다.
        "AutoBuild": false,      // 스크립트 저장에서 tsc 빌드를 자동으로 실행할지 여부 (`tsc --w` 명령어를 통해 수정된 파일이 실시간으로 빌드하는 방법을 추천합니다.)
        "MX_GRID_BACKUP": true, //MX-GRID 디자인 정보를 다운로드 할지 여부를 설정합니다.
        "MX_GRID_JSON_PRETTY": true,  //i-AUD 보고서 파일 (json 구조)을 자동 formatting할 지 여부를 설정합니다.        
        "QueryResultLimit":100,    //쿼리 출력 최대 건수 입니다.
        "QueryResultFileName" : "QueryResult.txt", //쿼리 출력 파일명 , 값이 없으면 console에 출력 됩니다.
        "MakeBuildSource" : false // __build 소스 생성여부

    }
}
```

#### 4) 한 번 빌드합니다.
- 빌드 출력 폴더(`out\src\reports`)가 없으면 확장 명령이 OutputPath 오류를 냅니다. 터미널에서 한 번 빌드해 폴더를 만들어 둡니다.
```sh
npx tsc
```

## 3. 보고서 개발 절차

### 3.1. i-AUD Designer에서 새로운 보고서를 저장 합니다.
- i-AUD Designer에서 필요한 컴포넌트를 배치 및 디자인을 합니다.


### 3.2. vs-code에서 생성된 보고서를 다운로드 합니다.
- `AUD:Download Report` 명령어를 실행하여 저장된 보고서를 다운로드 합니다.
- 다운로드된 폴더를 작업하고자 하는 위치로 이동합니다.

### 3.3. TypeScript 개발 준비
- TypeScript로 개발하기 위해서 {폴더명}.script.js 파일의 확장자를 .ts 로 변경합니다.
   (Client Script는 {폴더명}.script.ts 파일을 우선으로 탐색합니다. js로 개발하실 경우 {폴더명}.script.js 파일을 유지하셔도 됩니다.)
- `AUD: Generate starter code`를 실행하여 TypeScript 빌드에 필요한 모듈을 import 합니다.
```ts
import { Matrix } from "@AUD_CLIENT/control/Matrix";
import { NumberBox } from "@AUD_CLIENT/control/NumberBox";
import { CheckBox } from "@AUD_CLIENT/control/CheckBox";
import { Label } from "@AUD_CLIENT/control/Label";
import { iGrid } from "@AUD_CLIENT/control/iGrid";
import { ComboBox } from "@AUD_CLIENT/control/ComboBox";
import { Image } from "@AUD_CLIENT/control/Image";
import { ColorPicker } from "@AUD_CLIENT/control/ColorPicker";
import { Button } from "@AUD_CLIENT/control/Button";
import { TextBox } from "@AUD_CLIENT/control/TextBox";
import { RadioButton } from "@AUD_CLIENT/control/RadioButton";
import { RichTextBox } from "@AUD_CLIENT/control/RichTextBox";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { Group } from "@AUD_CLIENT/control/Group";
import { Chart } from "@AUD_CLIENT/control/Chart";
import { OlapGrid } from "@AUD_CLIENT/control/OlapGrid";
import { Control } from "@AUD_CLIENT/control/Control";
import { event } from "jquery";
let Matrix : Matrix; 
```
 
### 3.4. 소스 변경 시 자동으로 TypeScript 빌드를 하도록 자동 감시모드(watch mode)를 실행합니다.

- 터미널에서 아래 명령어를 실행하여 TypeScript watch mode로 설정해 줍니다.
```sh
tsc --w
```

### 3.5. 소스 수정 반영 테스트
- command palette(`Ctrl + Shift + P`로 실행)에서 `AUD: Publish Script`를 실행하여 현재 변경된 내용을 저장 합니다.
- `AUD: Run Designer`를 실행하여 chrome를 통해 실행된 프로그램을 테스트 합니다.

## 4. i-AUD Developer Kit - Command Palette

- **AUD: Download Report**
  - 서버에서 특정 이름을 가진 프로그램을 다운로드 합니다.
  - reports 폴더에 다운로드 되며, 원하시는 경로로 이동하실 수 있습니다.

- **AUD: Download Folder**
  - 서버에서 특정 폴더(폴더 코드 기중) 하위의 모든 보고서를 압축해서 다운로드 합니다.

- **AUD: Pull Report**
  - 현재 편집기에서 활성화된 프로그램을 서버의 최신 정보를 기준으로 업데이트 합니다.
  - 주로 i-AUD 디자이너로 저장한 보고서의 정보를 갱신하기 위해 사용합니다.

- **AUD: Publish Script**
  - 현재 작성한 프로그램을 서버에 배포합니다.
  - 배포 대상은 Client Script, Server Script, DataSource 이며, 서버의 프로그램을 배포 후 i-AUD 디자이너에서 수정된 내용은 자동으로 동기화 됩니다.
  - 단축키 : `ctrl+alt+S`
  - 서버에 처음 저장하는 프로그램이면 서버 폴더를 고르는 창이 먼저 뜹니다. 쓰기 권한이 있는 폴더만 고를 수 있고, 고른 폴더에 같은 이름의 프로그램이 있으면 이름을 바꿔야 저장됩니다. 창을 닫으면 저장하지 않습니다.

- **AUD: Set Save Folder**
  - 서버에 처음 저장할 프로그램의 서버 폴더와 이름을 미리 정해 `.design.json` 에 기록합니다.
  - Claude Code(MCP `save_report`)로 저장할 때 폴더를 트리에서 직접 고르고 싶으면 이 명령을 먼저 실행합니다.

- **AUD: Run Designer**
  - 현재 편집기에서 활성화된 프로그램을 브라우저로 실행합니다.
  - 단축키 : `ctrl+alt+D`

- **AUD: Deploy Report**
  - 현재 편집기에서 활성화된 프로그램을 서버에 배포합니다. (디자인 정보를 포함한 서버의 프로그램 자체를 변경합니다.)
  - GIT을 통해 버전 관리를 하는 경우 버전 별로 배포해서 테스트가 가능합니다.  

- **AUD: Generate Starter Code**
  - 서버 스크립트 또는 클라이언트 스크립트를 TypeScript로 작성하기 위한 기본 구조를 생성해 줍니다.
  - 각 스크립트에서 사용할 수 있는 소스 파일에 대한 참조를 자동 추가하고, 필수 변수등을 자동 선언해 줍니다.

- **AUD: Execute Query**
  - 데이터 소스 편집 화면에서 선택한 영역을 SQL을 실행하여 해당 결과를 console에 출력합니다.
  - 단축키 : `ctrl+F5`
      
- **AUD: Generate Control Variables**
  - Generates scripts that declare all controls within the report.

- **AUD: Convert to JavaScript**
  - 선택한 코드를 JavaScript 배열 문자열 형식으로 변환합니다.
  - SQL을 JavaScript로 변환할 때 유용합니다.

- **AUD: Convert to Text**
  - 선택한 JavaScript 배열 문자열 내용을 일반 텍스트로 다시 변환합니다.

- **AUD: Update Credentials**
  - 서버의 인증 정보(세션)를 갱신합니다.
  - API Key 기반 인증의 동시 접속 세션이 만료되었을 때 사용합니다.
  - 세션 만료로 인해 Publish Script, Pull Report 등의 명령이 실패할 경우 이 명령을 먼저 실행해 주세요.

## 5. Claude Code를 활용한 AI 바이브 코딩

### 5.1. 개요

i-AUD Developer Kit은 **Claude Code**와 함께 사용하면 AI를 활용한 **바이브 코딩(Vibe Coding)**이 가능합니다.
자연어로 요구사항을 설명하면, AI가 보고서 UI(MTSD), 클라이언트 스크립트, 서버 스크립트, SQL 데이터소스를 자동으로 생성하고 수정합니다.

이를 위해 보고서 개발 프로젝트에는 다음 구성 요소가 미리 들어 있습니다:

| 구성 요소 | 파일/폴더 | 역할 |
|-----------|----------|------|
| **CLAUDE.md** | 프로젝트 루트 | Claude Code가 프로젝트 구조, API, 규칙을 이해하기 위한 가이드 |
| **MCP 서버** | `.mcp.json` | `aud_mcp_server`(MTSD 생성·검증, 보고서 배포, DB 스키마 조회), `chrome-devtools`(배포한 보고서를 브라우저에서 점검) |
| **Skills** | `.claude/skills/` | 영역별 전문 가이드 (클라이언트/서버 스크립트, SQL, OLAP 수식 등) |
| **Sub-Agents** | `.claude/agents/` | 화면 개발 역할 분담 (UI 구성, 클라이언트/서버 스크립트, AUD 표준 검토) |
| **Hook** | `.claude/settings.json`, `.claude/hooks/` | 보고서 소스를 수정할 때마다 AUD 표준 위반 자동 검사 (5.6 참고) |

### 5.2. 설정 방법

> 2.1 의 자동 설치(`install.cmd`)를 사용했다면 1단계는 이미 끝나 있습니다.

#### 1단계: Claude Code 설치

VS Code 확장 탭에서 **Claude Code** 를 설치하고 Claude 계정으로 로그인합니다. ([Claude Code 공식 문서](https://docs.anthropic.com/en/docs/claude-code))

- MCP 서버는 `npx` 로 실행되므로 Node.js 20.19 이상이 필요합니다.
- 브라우저 점검(`chrome-devtools`)에는 Chrome 이 필요합니다.

#### 2단계: 보고서 개발 폴더에서 Claude Code 실행

i-AUD Developer Kit의 보고서 개발 폴더를 VS Code에서 열고 Claude Code를 실행합니다.
프로젝트에 이미 포함된 `CLAUDE.md`, `.mcp.json`, `.claude/skills/`가 자동으로 인식됩니다.
처음 실행할 때 `.mcp.json` 의 MCP 서버를 사용할지 물으면 허용합니다.

```
보고서 개발 프로젝트/
├── CLAUDE.md                    # Claude Code 프로젝트 가이드
├── .mcp.json                    # MCP 서버 설정 (자동 실행)
├── install.cmd / install.ps1    # 개발 환경 설치 관리자 (설치·업데이트·점검)
├── .claude/
│   ├── skills/                  # 영역별 전문 가이드
│   │   ├── iaud-client-script/  # 클라이언트 스크립트 가이드
│   │   ├── iaud-server-script/  # 서버 스크립트 가이드
│   │   ├── iaud-mtsd-create/    # MTSD 보고서 생성 가이드
│   │   ├── iaud-sql-guide/      # SQL 작성 가이드
│   │   └── ...
│   └── agents/                  # 화면 개발 Sub-Agents
├── .vscode/
│   └── settings.json            # AUD 서버 연결 설정 (MCP 서버가 자동 탐색)
├── src/
│   └── reports/                 # 보고서 소스
└── types/                       # API 타입 정의 (자동완성 지원)
```

#### 3단계: AI와 대화하며 개발

```
예시 질문:
  "매출 현황을 조회하는 화면을 만들어줘. 조건에 기간, 부서를 넣고 그리드로 결과를 보여줘"
  "이 보고서에 차트를 추가해서 월별 추이를 보여줘"
  "서버 스크립트에서 DB 조회 후 엑셀 파일로 내보내는 기능을 만들어줘"
  "이 SQL의 성능을 개선해줘 - 테이블 구조를 확인해서"
  "방금 배포한 보고서를 브라우저로 열어서 조회 버튼이 동작하는지 확인해줘"
```

### 5.3. MCP 서버가 제공하는 AI 개발 도구

`.mcp.json`에는 두 개의 MCP 서버가 설정되어 있습니다.

```json
{
  "mcpServers": {
    "aud_mcp_server": {
      "command": "npx",
      "args": ["-y", "@bimatrix-aud-platform/aud_mcp_server@latest"]
    },
    "chrome-devtools": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "chrome-devtools-mcp@latest"]
    }
  }
}
```

#### aud_mcp_server

`.vscode/settings.json`의 `aud.config`를 자동으로 찾아 AUD 서버에 연결하며, Claude Code에 다음 도구들을 제공합니다:

| 구분 | 도구 | 설명 |
|------|------|------|
| 보고서 생성 | `build_mtsd` / `get_preset` | MtsdBuilder 스크립트로 새 MTSD 문서 생성 / 검증된 화면 골격(CRUD, 팝업, 대시보드 등) 제공 |
| 보고서 생성 | `generate_element` / `generate_grid_column` / `generate_datasource` / `generate_olap_fields` | Element, 그리드 컬럼, DataSource, OLAP 필드 JSON 생성 |
| 보고서 생성 | `generate_uuid` | 보고서용 UUID 생성 |
| 검증·보정 | `fix_mtsd` | MTSD 파일 자동 보정 |
| 검증·보정 | `validate_mtsd` / `validate_part` | MTSD 문서 전체 또는 일부 스키마 검증 |
| 검증·보정 | `validate_script` | 스크립트 사전 검증 (문법 규칙, 존재하지 않는 API, 호출 순서) |
| 검증·보정 | `validate_mxgrid` / `validate_module` | MX-GRID 파일(.json2/.ds), 모듈 JSON 스키마 검증 |
| 스키마 조회 | `get_element_types` / `get_schema_info` / `get_root_structure` / `get_control_info` | Element 타입, 속성 스키마, 문서 구조, 컨트롤 Name↔Type 조회 |
| 배포·동기화 | `pull_report` / `save_report` / `run_designer` | 서버 → 로컬 동기화 / 로컬 → 서버 배포 / 브라우저에서 Designer 실행 |
| 스타일 | `get_boxstyle_list` / `save_boxstyle` | 서버 공통 스타일(BoxStyle) 조회·저장 |
| 모듈 | `get_module_list` / `get_module_params` | WorkFlow 모듈 목록·파라미터 조회 |
| 데이터베이스 | `get_dbms_list` / `get_table_list` / `get_table_columns` | DB 연결 목록, 테이블/컬럼 구조 조회 |
| 데이터베이스 | `execute_query` | SQL 실행 및 결과 반환 |
| 지식 검색 | `get_api_info` | 스크립트 API(클래스/멤버) 존재 확인 |
| 지식 검색 | `search_docs` / `read_doc` | 내장 지식 문서(API 레퍼런스, 실무 패턴, 샘플) 검색·열람 |

#### chrome-devtools

Chrome 을 직접 조작하는 MCP 서버입니다. 배포한 보고서를 브라우저에서 열어 화면 배치, 버튼 클릭, 알림창, 서버 서비스 동작을 확인하고 화면을 캡처할 때 사용합니다. 사용 절차는 `/iaud-report-browser-check` Skill 에 있습니다.

- AUD 로그인은 사용자가 직접 합니다. 자동화 Chrome 창에 로그인 화면이 뜨면 로그인해 주세요.
- 저장·삭제처럼 데이터를 바꾸는 버튼은 AI가 누르기 전에 사용자에게 먼저 묻습니다.

### 5.4. Skills 활용

Claude Code에서 `/` 명령어로 각 영역별 전문 가이드를 호출할 수 있습니다:

| Skill | 사용 시기 |
|-------|----------|
| `/iaud-project-guide` | 프로젝트 구조, 폴더 설명, VS Code 명령어 |
| `/iaud-report-structure` | 보고서 폴더 구조, .design.json, .mtsd 등 |
| `/iaud-mtsd-create` | MTSD 보고서 화면 생성, Element/DataSource 추가 |
| `/iaud-client-script` | 버튼 이벤트, 그리드 조작, UI 제어 등 |
| `/iaud-server-script` | DB 조회, 파일 처리, 서비스 개발 등 |
| `/iaud-sql-guide` | SQL 파라미터 바인딩, Dynamic SQL 등 |
| `/iaud-ts-conversion` | JavaScript → TypeScript 전환 |
| `/iaud-grid-guide` | DataGrid/GroupGrid/TreeGrid CRUD, 이벤트, 필터/정렬, 셀 서식 |
| `/iaud-olapgrid-guide` | OlapGrid 필드 관리, 필터/정렬, Write-Back, 이벤트 |
| `/iaud-schedulegrid-guide` | ScheduleGrid(간트 차트) 초기화, 시간축, 셀 이벤트 |
| `/iaud-mxgrid-guide` | MX-GRID(엑셀 그리드) 서버/클라이언트 스크립트, 예약어 |
| `/iaud-olap-formula` | OLAP 수식 작성 |
| `/iaud-formula` | 컨트롤 계산수식 작성 |
| `/iaud-boxstyle-guide` | BoxStyle 공통 스타일 적용 |
| `/iaud-base-control` | BaseControl(HTML/CSS 커스텀 UI) 개발 |
| `/iaud-grid-html-view` | GridHtmlView(카드 리스트, 입력 폼) 템플릿 |
| `/iaud-extcomponent` | ExternalComponent(외부 라이브러리 래핑) 개발 |
| `/iaud-module-create` | 프로세스 봇 모듈 생성 |
| `/iaud-processbot-guide` | ProcessBot(WorkFlow) 모듈 연결, 이벤트 트리거, 분기 |
| `/iaud-report-browser-check` | 배포한 보고서를 브라우저에서 열어 점검 (chrome-devtools MCP) |

### 5.5. Sub-Agents

화면(보고서) 개발을 요청하면 Claude Code 가 설계를 맡고, 구현은 `.claude/agents/`의 전문 Sub-Agent 에게 나눠 맡깁니다.

| Agent | 담당 |
|-------|------|
| `aud-ui-builder` | 화면 UI(`.design.json`) 생성/수정 |
| `aud-client-script-dev` | 클라이언트 스크립트(`.script.ts`) 개발 |
| `aud-server-script-dev` | 서버 스크립트, DataSource SQL 개발 |
| `aud-standards-reviewer` | AUD 표준 준수, 스키마, 빌드 오류 검토 |

### 5.6. AUD 표준 자동 검사 (Hook)

Claude Code 가 보고서 소스(`src/reports` 아래의 `.script.ts`, `ServerScript/*.ts`, `.sql`)를 수정할 때마다 `.claude/hooks/check-aud-standards.js` 가 자동으로 실행되어 AUD 표준 위반을 검사합니다. 위반이 있으면 그 내용이 Claude 에게 바로 전달되어 스스로 고칩니다.

| 대상 | 검사 내용 |
|------|----------|
| 클라이언트 스크립트 | DOM 직접 조작, `innerHTML`, `as any`, `Element.style` 직접 접근, 소문자 `matrix`, `fetch`/XHR 직접 호출 |
| 서버 스크립트 | Rhino(ES5)에서 지원하지 않는 문법(`Object.assign`, `Map`, `Promise` 등), `as any` |
| DB 연결 | 샘플 코드의 연결 코드 규칙 (경고) |

- 등록 위치는 `.claude/settings.json` 의 `hooks.PostToolUse` 입니다. 이 프로젝트를 Claude Code 로 열면 별도 승인 없이 이 로컬 스크립트(Node.js)가 실행됩니다. 끄려면 `.claude/settings.json` 의 `hooks` 항목을 지웁니다.
- 꼭 필요한 예외는 해당 줄에 `// aud-allow: 사유` 주석을 달면 검사에서 제외됩니다.
- 파일 전체를 검사하므로, 예전 위반이 남아 있는 기존 보고서를 수정하면 손대지 않은 줄도 함께 지적될 수 있습니다.
- 폴더 전체를 직접 검사하려면 `node .claude/hooks/check-aud-standards.js --scan src/reports/<보고서 폴더>` 를 실행합니다.

