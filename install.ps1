<#
.SYNOPSIS
    i-AUD Developer Kit + Claude 개발 환경 설치 관리자 (Windows, 온라인 설치)

.DESCRIPTION
    install : Git, Node.js, VS Code, Chrome, TypeScript, VS Code 확장(i-AUD Developer Kit, Claude),
              seed 프로젝트, .vscode/settings.json, .mcp.json, AUD 표준 검사 hook(.claude/settings.json)을 구성한다.
              이미 있는 것은 건너뛴다.
    update  : 확장과 seed 의 킷 파일(types, .claude, CLAUDE.md)만 최신으로 바꾸고, .mcp.json 과 hook 등록에 빠진 항목을 채운다.
              src/reports 와 .vscode/settings.json 은 건드리지 않는다.
    check   : 아무것도 바꾸지 않고 현재 상태만 점검한다.

    이 파일은 UTF-8(BOM) 로 저장해야 한다. Windows PowerShell 5.1 은 BOM 이 없으면 한글을 깨뜨린다.

.EXAMPLE
    install.cmd
    install.cmd -Mode check -ProjectPath C:\iAUD-Developer-Kit
    powershell -ExecutionPolicy Bypass -File install.ps1 -Mode install -ProjectPath D:\aud -ServiceUrl http://server:8080 -UserName hong -Yes
#>
[CmdletBinding()]
param(
    [ValidateSet('', 'install', 'update', 'check')]
    [string]$Mode = '',
    # seed 프로젝트를 둘 폴더
    [string]$ProjectPath = '',
    # AUD 서버 연결 정보 (.vscode/settings.json 의 aud.config)
    [string]$ServiceUrl = '',
    [string]$UserName = '',
    [string]$ApiKey = '',
    # 사내 프록시 주소 (예: http://proxy.company.com:8080)
    [string]$Proxy = '',
    # GitHub 릴리스 대신 쓸 i-AUD Developer Kit vsix 파일
    [string]$VsixPath = '',
    [switch]$SkipChrome,
    # 묻지 않고 기본값으로 진행
    [switch]$Yes
)

$ErrorActionPreference = 'Continue'

# ── 배포 대상 ─────────────────────────────────────────────────────────
$RepoOwner          = 'AUD-DEV-TEAM'
$RepoName           = 'i-AUD-Developer-Kit'
$RepoUrl            = "https://github.com/$RepoOwner/$RepoName.git"
$ExtAud             = 'bimatrix-aud-team.i-aud'
$ExtClaude          = 'anthropic.claude-code'
$MinNode            = [version]'20.19.0'      # chrome-devtools-mcp 요구 버전 (aud_mcp_server 는 18 이상)
$DefaultProjectPath = 'C:\iAUD-Developer-Kit'
$McpServers = [ordered]@{
    'aud_mcp_server'  = [ordered]@{ command = 'npx'; args = @('-y', '@bimatrix-aud-platform/aud_mcp_server@latest') }
    'chrome-devtools' = [ordered]@{ command = 'cmd'; args = @('/c', 'npx', '-y', 'chrome-devtools-mcp@latest') }
}
# AUD 표준 검사 hook. seed 의 .claude/settings.json 과 같은 값이어야 한다.
# hook 명령은 Git Bash 에서 실행되므로 $CLAUDE_PROJECT_DIR 는 bash 변수다(작은따옴표라 PowerShell 이 풀지 않는다).
$HookScript         = '.claude/hooks/check-aud-standards.js'
$HookCommand        = 'node "$CLAUDE_PROJECT_DIR/' + $HookScript + '"'
$HookCommandOld     = 'node ' + $HookScript
$HookMatcher        = 'Write|Edit'

$script:HasFailure = $false
$script:WebArgs = @{}

# ── 출력 ──────────────────────────────────────────────────────────────
function Write-Step([string]$Text) { Write-Host ''; Write-Host "== $Text" -ForegroundColor Cyan }
function Write-Info([string]$Text) { Write-Host "   $Text" }
function Write-Good([string]$Text) { Write-Host "   [OK]   $Text" -ForegroundColor Green }
function Write-Warn([string]$Text) { Write-Host "   [주의] $Text" -ForegroundColor Yellow }
function Write-Bad([string]$Text) { Write-Host "   [실패] $Text" -ForegroundColor Red; $script:HasFailure = $true }

# ── 입력 ──────────────────────────────────────────────────────────────
function Read-Value([string]$Prompt, [string]$Default = '') {
    if ($Yes) { return $Default }
    $label = $Prompt
    if ($Default) { $label = "$Prompt [$Default]" }
    $value = Read-Host "   $label"
    if ([string]::IsNullOrWhiteSpace($value)) { return $Default }
    return $value.Trim()
}

function Read-Secret([string]$Prompt) {
    if ($Yes) { return '' }
    $secure = Read-Host "   $Prompt" -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { return ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)).Trim() }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

# ── JSON ──────────────────────────────────────────────────────────────
# PowerShell 5.1 의 ConvertTo-Json 은 들여쓰기가 지저분하고 ' < > 를 \u 로 바꾼다.
# 사용자가 직접 열어 보는 설정 파일이므로 따로 포맷한다.
function ConvertTo-JsonText([string]$Text) {
    $t = $Text.Replace('\', '\\').Replace('"', '\"').Replace("`r", '\r').Replace("`n", '\n').Replace("`t", '\t')
    return '"' + $t + '"'
}

function ConvertTo-PrettyJson($Value, [int]$Indent = 0) {
    $inner = ' ' * ($Indent + 2)
    $outer = ' ' * $Indent
    if ($null -eq $Value) { return 'null' }
    if ($Value -is [bool]) { if ($Value) { return 'true' } else { return 'false' } }
    if ($Value -is [string]) { return (ConvertTo-JsonText $Value) }
    if ($Value -is [int] -or $Value -is [long] -or $Value -is [double] -or $Value -is [decimal]) {
        return [string]::Format([Globalization.CultureInfo]::InvariantCulture, '{0}', $Value)
    }
    $pairs = $null
    if ($Value -is [System.Collections.IDictionary]) {
        $pairs = @(); foreach ($key in $Value.Keys) { $pairs += , @([string]$key, $Value[$key]) }
    } elseif ($Value -is [System.Management.Automation.PSCustomObject]) {
        $pairs = @(); foreach ($prop in $Value.PSObject.Properties) { $pairs += , @($prop.Name, $prop.Value) }
    }
    if ($null -ne $pairs) {
        if ($pairs.Count -eq 0) { return '{}' }
        $lines = @()
        foreach ($pair in $pairs) {
            $lines += $inner + (ConvertTo-JsonText $pair[0]) + ': ' + (ConvertTo-PrettyJson -Value $pair[1] -Indent ($Indent + 2))
        }
        return "{`r`n" + ($lines -join ",`r`n") + "`r`n" + $outer + '}'
    }
    if ($Value -is [System.Collections.IEnumerable]) {
        $items = @(); foreach ($item in $Value) { $items += (ConvertTo-PrettyJson -Value $item -Indent ($Indent + 2)) }
        if ($items.Count -eq 0) { return '[]' }
        # 문자열·숫자만 있는 짧은 배열은 한 줄로 쓴다 ("args": ["-y", "..."])
        if (-not ($items | Where-Object { $_.Contains("`n") })) { return '[' + ($items -join ', ') + ']' }
        $lines = @(); foreach ($item in $items) { $lines += $inner + $item }
        return "[`r`n" + ($lines -join ",`r`n") + "`r`n" + $outer + ']'
    }
    return (ConvertTo-JsonText ([string]$Value))
}

# BOM 없이 쓴다. 확장과 MCP 서버가 JSON.parse 로 읽는데 BOM 이 있으면 실패한다.
function Write-TextFile([string]$Path, [string]$Text) {
    $dir = Split-Path -Parent $Path
    if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [System.IO.File]::WriteAllText($Path, $Text, (New-Object System.Text.UTF8Encoding($false)))
}

function Read-JsonFile([string]$Path) {
    $text = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
    return ($text | ConvertFrom-Json -ErrorAction Stop)
}

# ── 도구 찾기 ─────────────────────────────────────────────────────────
function Update-SessionPath {
    # winget / npm 설치 직후에는 현재 창의 PATH 에 반영되지 않는다.
    $parts = @(
        [Environment]::GetEnvironmentVariable('Path', 'Machine'),
        [Environment]::GetEnvironmentVariable('Path', 'User'),
        (Join-Path $env:ProgramFiles 'Git\cmd'),
        (Join-Path $env:ProgramFiles 'nodejs'),
        (Join-Path $env:APPDATA 'npm'),
        (Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\bin'),
        (Join-Path $env:ProgramFiles 'Microsoft VS Code\bin')
    )
    $env:Path = ($parts | Where-Object { $_ }) -join ';'
}

# 확장자까지 적어서 찾는다. npm 은 확장자 없는 셸 스크립트도 같이 깔아서 이름만으로 찾으면 그쪽이 잡힌다.
function Get-CommandPath([string]$FileName) {
    $cmd = Get-Command $FileName -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($cmd) { return $cmd.Source }
    return $null
}

function Get-NodeVersion {
    $node = Get-CommandPath 'node.exe'
    if (-not $node) { return $null }
    try { return [version]((& $node -v).Trim().TrimStart('v')) } catch { return $null }
}

function Get-ChromePath {
    foreach ($key in @('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe',
                       'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe')) {
        $item = Get-ItemProperty -Path $key -ErrorAction SilentlyContinue
        if ($item -and $item.'(default)' -and (Test-Path $item.'(default)')) { return $item.'(default)' }
    }
    foreach ($root in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)) {
        if (-not $root) { continue }
        $path = Join-Path $root 'Google\Chrome\Application\chrome.exe'
        if (Test-Path $path) { return $path }
    }
    return $null
}

function Install-WithWinget([string]$Id, [string]$Label) {
    $winget = Get-CommandPath 'winget.exe'
    if (-not $winget) {
        Write-Bad "$Label 을(를) 설치하려면 winget 이 필요합니다. Microsoft Store 에서 '앱 설치 관리자'를 설치(업데이트)한 뒤 다시 실행해 주세요."
        return
    }
    Write-Info "$Label 설치 중... (관리자 권한 확인 창이 뜨면 허용해 주세요)"
    & $winget install --id $Id --exact --source winget --silent --accept-package-agreements --accept-source-agreements | Out-Host
    Update-SessionPath
}

function Test-Reachable([string]$Uri, [switch]$Direct) {
    $webArgs = @{}
    if (-not $Direct) { $webArgs = $script:WebArgs }
    try {
        $null = Invoke-WebRequest -Uri $Uri -UseBasicParsing -TimeoutSec 10 @webArgs
        return $true
    } catch {
        # 404·401 같은 HTTP 오류 응답도 서버에는 닿은 것이다.
        if ($_.Exception.Response) { return $true }
        return $false
    }
}

# ── VS Code 확장 ──────────────────────────────────────────────────────
function Get-InstalledExtensions([string]$Code) {
    $map = @{}
    foreach ($line in @(& $Code --list-extensions --show-versions)) {
        if ($line -match '^(?<id>[^@\s]+)@(?<ver>\S+)$') { $map[$Matches['id'].ToLower()] = $Matches['ver'] }
    }
    return $map
}

function Get-VersionFromText([string[]]$Texts) {
    foreach ($text in $Texts) {
        if ($text -match '(\d+\.\d+\.\d+)') { return [version]$Matches[1] }
    }
    return $null
}

# vsix 를 가진 가장 최근 릴리스를 찾는다. (최신 릴리스에 vsix 가 없을 수도 있어 10개까지 본다)
function Get-ReleaseVsix {
    $uri = "https://api.github.com/repos/$RepoOwner/$RepoName/releases?per_page=10"
    $webArgs = $script:WebArgs
    try {
        $releases = Invoke-RestMethod -Uri $uri -Headers @{ 'User-Agent' = 'iaud-devkit-installer' } -TimeoutSec 20 @webArgs
    } catch {
        return $null
    }
    foreach ($release in @($releases)) {
        if ($release.draft -or $release.prerelease) { continue }
        foreach ($asset in @($release.assets)) {
            if ($asset.name -like '*.vsix') {
                return @{ Name = $asset.name; Url = $asset.browser_download_url; Version = (Get-VersionFromText @($asset.name, $release.tag_name)) }
            }
        }
    }
    return $null
}

function Get-LocalVsix {
    $candidates = @()
    if ($VsixPath) {
        if (-not (Test-Path $VsixPath)) { Write-Bad "vsix 파일이 없습니다: $VsixPath"; return $null }
        $candidates = @(Get-Item $VsixPath)
    } elseif ($PSScriptRoot) {
        $candidates = @(Get-ChildItem -Path $PSScriptRoot -Filter '*.vsix' -File -ErrorAction SilentlyContinue)
    }
    $best = $null
    foreach ($file in $candidates) {
        $version = Get-VersionFromText @($file.Name)
        if (-not $best -or ($version -and $best.Version -and $version -gt $best.Version)) {
            $best = @{ Name = $file.Name; Path = $file.FullName; Version = $version }
        }
    }
    return $best
}

function Install-Extensions([bool]$ForceLatest) {
    Write-Step 'VS Code 확장'
    $code = Get-CommandPath 'code.cmd'
    if (-not $code) { Write-Bad 'VS Code 명령(code)을 찾을 수 없어 확장을 설치하지 못했습니다.'; return }
    $installed = Get-InstalledExtensions $code

    # Claude: Marketplace 에서 설치
    if ($installed.ContainsKey($ExtClaude) -and -not $ForceLatest) {
        Write-Good "Claude 확장 $($installed[$ExtClaude]) (설치되어 있음)"
    } else {
        Write-Info 'Claude 확장 설치 중...'
        if ($ForceLatest) { & $code --install-extension $ExtClaude --force | Out-Host }
        else { & $code --install-extension $ExtClaude | Out-Host }
        $installed = Get-InstalledExtensions $code
        if ($installed.ContainsKey($ExtClaude)) { Write-Good "Claude 확장 $($installed[$ExtClaude])" }
        else { Write-Bad 'Claude 확장 설치에 실패했습니다. VS Code 확장 탭에서 "Claude Code" 를 직접 설치해 주세요.' }
    }

    # i-AUD Developer Kit: 지정한 vsix > 스크립트 옆의 vsix > GitHub 릴리스
    $source = Get-LocalVsix
    if (-not $source) { $source = Get-ReleaseVsix }
    $current = $null
    if ($installed.ContainsKey($ExtAud)) { $current = Get-VersionFromText @($installed[$ExtAud]) }

    if (-not $source) {
        if ($current) { Write-Warn "i-AUD Developer Kit 확장 $current (설치되어 있음, GitHub 릴리스에서 vsix 를 찾지 못해 최신 여부는 확인하지 못함)" }
        else { Write-Bad "i-AUD Developer Kit 확장을 설치하지 못했습니다. https://github.com/$RepoOwner/$RepoName/releases 에 vsix 가 없습니다. vsix 파일을 받아 -VsixPath 로 지정해 주세요." }
        return
    }
    if ($current -and $source.Version -and $current -ge $source.Version) {
        Write-Good "i-AUD Developer Kit 확장 $current (최신)"
        return
    }

    $vsixFile = $source.Path
    if (-not $vsixFile) {
        $vsixFile = Join-Path $env:TEMP $source.Name
        Write-Info "i-AUD Developer Kit 확장 내려받는 중... ($($source.Name))"
        $webArgs = $script:WebArgs
        try { Invoke-WebRequest -Uri $source.Url -OutFile $vsixFile -UseBasicParsing @webArgs -ErrorAction Stop }
        catch { Write-Bad "vsix 내려받기에 실패했습니다: $($_.Exception.Message)"; return }
    }
    Write-Info 'i-AUD Developer Kit 확장 설치 중...'
    & $code --install-extension $vsixFile --force | Out-Host
    $installed = Get-InstalledExtensions $code
    if ($installed.ContainsKey($ExtAud)) { Write-Good "i-AUD Developer Kit 확장 $($installed[$ExtAud])" }
    else { Write-Bad 'i-AUD Developer Kit 확장 설치에 실패했습니다.' }
}

# ── 프로그램 설치 ─────────────────────────────────────────────────────
function Install-Tools {
    Write-Step '프로그램 (Git, Node.js, VS Code, Chrome)'

    if (-not (Get-CommandPath 'git.exe')) { Install-WithWinget 'Git.Git' 'Git' }
    if (Get-CommandPath 'git.exe') { Write-Good ((& (Get-CommandPath 'git.exe') --version) -join ' ') } else { Write-Bad 'Git 이 설치되지 않았습니다.' }

    $nodeVersion = Get-NodeVersion
    if (-not $nodeVersion -or $nodeVersion -lt $MinNode) {
        if ($nodeVersion) { Write-Info "Node.js $nodeVersion 은(는) $MinNode 보다 낮아 최신 LTS 로 올립니다." }
        Install-WithWinget 'OpenJS.NodeJS.LTS' 'Node.js LTS'
        $nodeVersion = Get-NodeVersion
    }
    if (-not $nodeVersion) { Write-Bad 'Node.js 가 설치되지 않았습니다.' }
    elseif ($nodeVersion -lt $MinNode) { Write-Warn "Node.js $nodeVersion (브라우저 점검용 chrome-devtools MCP 는 $MinNode 이상이 필요합니다. 다른 방법으로 설치한 Node.js 가 먼저 잡히는지 확인해 주세요)" }
    else { Write-Good "Node.js $nodeVersion" }

    if (-not (Get-CommandPath 'code.cmd')) { Install-WithWinget 'Microsoft.VisualStudioCode' 'Visual Studio Code' }
    if (Get-CommandPath 'code.cmd') { Write-Good "VS Code $(@(& (Get-CommandPath 'code.cmd') --version)[0])" } else { Write-Bad 'VS Code 가 설치되지 않았습니다.' }

    if ($SkipChrome) { Write-Info 'Chrome 은 건너뜁니다 (-SkipChrome).' }
    else {
        if (-not (Get-ChromePath)) { Install-WithWinget 'Google.Chrome' 'Chrome' }
        if (Get-ChromePath) { Write-Good 'Chrome' } else { Write-Warn 'Chrome 이 없습니다. 브라우저 점검 스킬(chrome-devtools MCP)을 쓰려면 설치해 주세요.' }
    }

    Write-Step 'TypeScript'
    $npm = Get-CommandPath 'npm.cmd'
    if (-not $npm) { Write-Bad 'npm 을 찾을 수 없어 TypeScript 를 설치하지 못했습니다.'; return }
    if (-not (Get-CommandPath 'tsc.cmd')) {
        # 확장의 자동 빌드(AutoBuild)가 전역 tsc 를 부른다.
        Write-Info 'TypeScript 전역 설치 중... (npm install -g typescript)'
        & $npm install -g typescript | Out-Host
        Update-SessionPath
    }
    if (Get-CommandPath 'tsc.cmd') { Write-Good ((& (Get-CommandPath 'tsc.cmd') -v) -join ' ') } else { Write-Bad 'TypeScript(tsc) 가 설치되지 않았습니다.' }
}

# ── seed 프로젝트 ─────────────────────────────────────────────────────
function Test-SeedProject([string]$Path) {
    if (-not $Path -or -not (Test-Path $Path)) { return $false }
    return (Test-Path (Join-Path $Path 'tsconfig.json')) -and (Test-Path (Join-Path $Path 'package.json')) -and (Test-Path (Join-Path $Path 'types'))
}

function Invoke-NpmInstall([string]$Path) {
    $npm = Get-CommandPath 'npm.cmd'
    if (-not $npm) { Write-Bad 'npm 을 찾을 수 없어 프로젝트 라이브러리를 설치하지 못했습니다.'; return }
    Write-Info '프로젝트 라이브러리 설치 중... (npm install)'
    Push-Location $Path
    try { & $npm install --no-audit --no-fund | Out-Host } finally { Pop-Location }
    if (Test-Path (Join-Path $Path 'node_modules\typescript')) { Write-Good 'npm install 완료' } else { Write-Bad 'npm install 에 실패했습니다.' }
}

function Install-Project([string]$Path) {
    Write-Step "seed 프로젝트 ($Path)"
    if (Test-SeedProject $Path) {
        Write-Good '이미 있는 프로젝트를 그대로 씁니다. (킷 파일을 최신으로 바꾸려면 업데이트 모드를 쓰세요)'
    } else {
        if ((Test-Path $Path) -and @(Get-ChildItem -Path $Path -Force).Count -gt 0) {
            Write-Bad '폴더가 비어 있지 않고 i-AUD Developer Kit 프로젝트도 아닙니다. 빈 폴더나 새 폴더를 지정해 주세요.'
            return $false
        }
        $git = Get-CommandPath 'git.exe'
        if (-not $git) { Write-Bad 'Git 이 없어 seed 프로젝트를 받지 못했습니다.'; return $false }
        Write-Info "seed 프로젝트 내려받는 중... ($RepoUrl)"
        & $git clone --quiet $RepoUrl $Path | Out-Host
        if (-not (Test-SeedProject $Path)) { Write-Bad 'seed 프로젝트 내려받기에 실패했습니다.'; return $false }
        Write-Good 'seed 프로젝트 내려받기 완료'
    }
    if (-not (Test-Path (Join-Path $Path 'node_modules\typescript'))) { Invoke-NpmInstall $Path }
    Invoke-FirstBuild $Path
    return $true
}

# 확장은 빌드 출력 폴더(out\src\reports)가 없으면 모든 명령에서 OutputPath 오류를 낸다.
# 새로 받은 프로젝트에는 이 폴더가 없으므로 한 번 빌드해 둔다. 타입 오류가 있어도 tsc 는 .js 를 출력한다.
function Invoke-FirstBuild([string]$Path) {
    $outDir = Join-Path $Path 'out\src\reports'
    if (Test-Path $outDir) { return }
    $localTsc = Join-Path $Path 'node_modules\.bin\tsc.cmd'
    if (Test-Path $localTsc) {
        Write-Info '첫 빌드 중... (tsc)'
        Push-Location $Path
        try { $null = @(& $localTsc -p .) } finally { Pop-Location }
    }
    if (Test-Path $outDir) { Write-Good '첫 빌드 완료 (out 폴더 생성)' }
    else {
        $null = New-Item -ItemType Directory -Path $outDir -Force
        Write-Warn '빌드 출력이 없어 out 폴더만 만들었습니다. 프로젝트 폴더에서 npx tsc 로 빌드해 주세요.'
    }
}

# 킷이 관리하는 파일만 최신으로 바꾼다. 사용자의 보고서(src/reports)와 설정은 건드리지 않는다.
function Update-Project([string]$Path) {
    Write-Step "seed 프로젝트 업데이트 ($Path)"
    if (-not (Test-SeedProject $Path)) { Write-Bad 'i-AUD Developer Kit 프로젝트 폴더가 아닙니다. 먼저 설치 모드로 실행해 주세요.'; return }
    $git = Get-CommandPath 'git.exe'
    if (-not $git) { Write-Bad 'Git 이 없어 업데이트하지 못했습니다.'; return }

    $temp = Join-Path $env:TEMP ("iaud-devkit-seed-" + [Guid]::NewGuid().ToString('N'))
    Write-Info '최신 seed 내려받는 중...'
    & $git clone --quiet --depth 1 $RepoUrl $temp | Out-Host
    if (-not (Test-SeedProject $temp)) { Write-Bad '최신 seed 를 내려받지 못했습니다.'; return }
    try {
        # types 는 킷 전용 폴더라 지워진 파일까지 맞춘다(/MIR). .claude 는 사용자가 추가한 스킬이 있을 수 있어 덮어쓰기만 한다(/E).
        $jobs = @(
            @{ Sub = 'types';          Opts = @('/MIR') },
            @{ Sub = '.claude\skills'; Opts = @('/E') },
            @{ Sub = '.claude\agents'; Opts = @('/E') },
            @{ Sub = '.claude\hooks';  Opts = @('/E') }
        )
        foreach ($job in $jobs) {
            $from = Join-Path $temp $job.Sub
            if (-not (Test-Path $from)) { continue }
            $opts = $job.Opts
            & robocopy.exe $from (Join-Path $Path $job.Sub) @opts /NJH /NJS /NDL /NFL /NP /R:1 /W:1 | Out-Null
            if ($LASTEXITCODE -ge 8) { Write-Bad "$($job.Sub) 복사에 실패했습니다. (robocopy $LASTEXITCODE)" } else { Write-Good "$($job.Sub) 갱신" }
        }
        Copy-Item -Path (Join-Path $temp 'CLAUDE.md') -Destination (Join-Path $Path 'CLAUDE.md') -Force
        Write-Good 'CLAUDE.md 갱신'
    } finally {
        Remove-Item -Path $temp -Recurse -Force -ErrorAction SilentlyContinue
    }
    Invoke-NpmInstall $Path
    Invoke-FirstBuild $Path
}

# ── 설정 파일 ─────────────────────────────────────────────────────────
function Test-Placeholder([string]$Value) {
    return [string]::IsNullOrWhiteSpace($Value) -or $Value.StartsWith('{') -or $Value -eq 'http://audserver.com:8080'
}

# State: missing(파일 없음) / incomplete(값이 비었음) / ok / unparseable(주석 등으로 읽지 못함)
function Get-AudConfigState([string]$Path) {
    $file = Join-Path $Path '.vscode\settings.json'
    if (-not (Test-Path $file)) { return @{ State = 'missing'; File = $file; Json = $null } }
    try { $json = Read-JsonFile $file } catch { return @{ State = 'unparseable'; File = $file; Json = $null } }
    $config = $null
    if ($json -and $json.PSObject.Properties['aud.config']) { $config = $json.'aud.config' }
    if (-not $config -or (Test-Placeholder $config.ServiceURL) -or (Test-Placeholder $config.ApiKey) -or (Test-Placeholder $config.UserName)) {
        return @{ State = 'incomplete'; File = $file; Json = $json }
    }
    return @{ State = 'ok'; File = $file; Json = $json }
}

function Set-AudConfig([string]$Path) {
    Write-Step 'AUD 서버 연결 설정 (.vscode/settings.json)'
    $state = Get-AudConfigState $Path
    if ($state.State -eq 'ok') { Write-Good '이미 설정되어 있어 그대로 둡니다.'; return }
    if ($state.State -eq 'unparseable') {
        Write-Warn "settings.json 을 읽지 못해 수정하지 않았습니다(주석이 있으면 읽지 못합니다). aud.config 의 ServiceURL, UserName, ApiKey 를 직접 넣어 주세요: $($state.File)"
        return
    }
    $values = [ordered]@{ ServiceURL = $ServiceUrl.Trim().TrimEnd('/'); UserName = $UserName.Trim(); ApiKey = $ApiKey.Trim() }
    $json = $state.Json
    if (-not $json) { $json = New-Object PSObject }
    if ($json.PSObject.Properties['aud.config']) {
        # 이미 있는 항목은 두고 비어 있는 세 값만 채운다.
        $config = $json.'aud.config'
        foreach ($key in $values.Keys) {
            if (-not $values[$key]) { continue }
            if ($config.PSObject.Properties[$key]) { $config.$key = $values[$key] } else { $config | Add-Member -NotePropertyName $key -NotePropertyValue $values[$key] }
        }
    } else {
        $config = [ordered]@{
            SourcePath          = ''
            OutputPath          = ''
            ServiceURL          = $values.ServiceURL
            UserName            = $values.UserName
            ApiKey              = $values.ApiKey
            AutoBuild           = $false
            MX_GRID_BACKUP      = $true
            MX_GRID_JSON_PRETTY = $true
            QueryResultLimit    = 100
            QueryResultFileName = ''
            MakeBuildSource     = $false
        }
        $json | Add-Member -NotePropertyName 'aud.config' -NotePropertyValue $config
    }
    Write-TextFile $state.File ((ConvertTo-PrettyJson $json) + "`r`n")
    if ($values.ServiceURL -and $values.UserName -and $values.ApiKey) { Write-Good "저장했습니다: $($state.File)" }
    else { Write-Warn "비어 있는 값이 있습니다. ServiceURL, UserName, ApiKey 를 채워 주세요: $($state.File)" }
}

function Set-McpConfig([string]$Path) {
    Write-Step 'MCP 서버 설정 (.mcp.json)'
    $file = Join-Path $Path '.mcp.json'
    $json = $null
    if (Test-Path $file) {
        try { $json = Read-JsonFile $file } catch { Write-Warn ".mcp.json 을 읽지 못해 수정하지 않았습니다: $file"; return }
    }
    if (-not $json) { $json = New-Object PSObject }
    if (-not $json.PSObject.Properties['mcpServers']) { $json | Add-Member -NotePropertyName 'mcpServers' -NotePropertyValue (New-Object PSObject) }
    $added = @()
    foreach ($name in $McpServers.Keys) {
        if (-not $json.mcpServers.PSObject.Properties[$name]) {
            $json.mcpServers | Add-Member -NotePropertyName $name -NotePropertyValue $McpServers[$name]
            $added += $name
        }
    }
    if ($added.Count -eq 0) { Write-Good 'aud_mcp_server, chrome-devtools 가 이미 등록되어 있습니다.'; return }
    Write-TextFile $file ((ConvertTo-PrettyJson $json) + "`r`n")
    Write-Good "추가했습니다: $($added -join ', ')"
}

# 프로젝트의 .claude/settings.json 에서 AUD 표준 검사 hook 등록 상태를 본다.
# State: noscript(검사 스크립트 없음) / missing(등록 없음) / outdated(예전 상대 경로 명령) / custom(사용자가 바꾼 명령) / ok / unparseable
function Get-ClaudeHookState([string]$Path) {
    $result = @{ State = 'missing'; File = (Join-Path $Path '.claude\settings.json'); Json = $null; Hook = $null }
    if (-not (Test-Path (Join-Path $Path $HookScript.Replace('/', '\')))) { $result.State = 'noscript'; return $result }
    if (-not (Test-Path $result.File)) { return $result }
    try { $result.Json = Read-JsonFile $result.File } catch { $result.State = 'unparseable'; return $result }
    $json = $result.Json
    if (-not $json -or -not $json.PSObject.Properties['hooks'] -or -not $json.hooks -or -not $json.hooks.PSObject.Properties['PostToolUse']) { return $result }
    foreach ($entry in @($json.hooks.PostToolUse)) {
        if (-not $entry -or -not $entry.PSObject.Properties['hooks']) { continue }
        foreach ($hook in @($entry.hooks)) {
            if (-not $hook -or -not $hook.PSObject.Properties['command']) { continue }
            $command = [string]$hook.command
            if ($command -notlike '*check-aud-standards*') { continue }
            $result.Hook = $hook
            if ($command -eq $HookCommand) { $result.State = 'ok' }
            elseif ($command -eq $HookCommandOld) { $result.State = 'outdated' }
            else { $result.State = 'custom' }
            return $result
        }
    }
    return $result
}

# Claude 가 보고서 소스를 고칠 때마다 AUD 표준 검사가 돌도록 hook 을 등록한다.
# 이미 있는 settings.json 의 다른 설정과 다른 hook 은 그대로 두고 이 항목만 더한다.
function Set-ClaudeHook([string]$Path) {
    Write-Step 'AUD 표준 검사 hook (.claude/settings.json)'
    $state = Get-ClaudeHookState $Path
    switch ($state.State) {
        'noscript'    { Write-Warn "검사 스크립트($HookScript)가 없어 hook 을 등록하지 않았습니다."; return }
        'unparseable' { Write-Warn "settings.json 을 읽지 못해 수정하지 않았습니다(주석이 있으면 읽지 못합니다): $($state.File)"; return }
        'ok'          { Write-Good '이미 등록되어 있습니다.'; return }
        'custom'      { Write-Good '직접 바꾼 hook 명령이 있어 그대로 둡니다.'; return }
    }
    $json = $state.Json
    if (-not $json) { $json = New-Object PSObject }
    if ($state.State -eq 'outdated') {
        # 예전 명령은 상대 경로라서 작업 폴더가 하위 폴더로 옮겨지면 스크립트를 찾지 못한다. 명령만 바꾼다.
        $state.Hook.command = $HookCommand
        Write-TextFile $state.File ((ConvertTo-PrettyJson $json) + "`r`n")
        Write-Good '등록된 명령을 최신 형식으로 바꿨습니다.'
        return
    }
    if ($json.PSObject.Properties['hooks'] -and -not $json.hooks) { $json.PSObject.Properties.Remove('hooks') }
    if (-not $json.PSObject.Properties['hooks']) { $json | Add-Member -NotePropertyName 'hooks' -NotePropertyValue (New-Object PSObject) }
    $entries = @()
    if ($json.hooks.PSObject.Properties['PostToolUse']) {
        $entries = @($json.hooks.PostToolUse | Where-Object { $null -ne $_ })
        $json.hooks.PSObject.Properties.Remove('PostToolUse')
    }
    $entry = [ordered]@{ matcher = $HookMatcher; hooks = @([ordered]@{ type = 'command'; command = $HookCommand }) }
    $json.hooks | Add-Member -NotePropertyName 'PostToolUse' -NotePropertyValue (@($entries) + @($entry))
    Write-TextFile $state.File ((ConvertTo-PrettyJson $json) + "`r`n")
    Write-Good "등록했습니다: $($state.File)"
}

# Claude 가 Anthropic 서버에 프록시로 나가도록 사용자 설정에 기록한다.
function Set-ClaudeProxy([string]$AudUrl) {
    Write-Step 'Claude 프록시 설정'
    $file = Join-Path $env:USERPROFILE '.claude\settings.json'
    $json = $null
    if (Test-Path $file) {
        try { $json = Read-JsonFile $file } catch { Write-Warn "Claude 설정을 읽지 못했습니다. env 에 HTTPS_PROXY=$Proxy 를 직접 넣어 주세요: $file"; return }
    }
    if (-not $json) { $json = New-Object PSObject }
    if (-not $json.PSObject.Properties['env']) { $json | Add-Member -NotePropertyName 'env' -NotePropertyValue (New-Object PSObject) }
    # 사내 AUD 서버는 프록시를 거치지 않게 한다.
    $noProxy = @('localhost', '127.0.0.1')
    try { if ($AudUrl) { $noProxy += ([Uri]$AudUrl).Host } } catch { }
    $entries = [ordered]@{ HTTPS_PROXY = $Proxy; HTTP_PROXY = $Proxy; NO_PROXY = ($noProxy -join ',') }
    foreach ($key in $entries.Keys) {
        if ($json.env.PSObject.Properties[$key]) { $json.env.$key = $entries[$key] } else { $json.env | Add-Member -NotePropertyName $key -NotePropertyValue $entries[$key] }
    }
    Write-TextFile $file ((ConvertTo-PrettyJson $json) + "`r`n")
    Write-Good "저장했습니다: $file"
}

# ── 점검 ──────────────────────────────────────────────────────────────
function Invoke-Check([string]$Path) {
    Write-Step '점검'
    $rows = New-Object System.Collections.ArrayList
    function Add-Row([string]$Status, [string]$Name, [string]$Detail) { $null = $rows.Add(@{ Status = $Status; Name = $Name; Detail = $Detail }) }

    $git = Get-CommandPath 'git.exe'
    if ($git) { Add-Row 'OK' 'Git' ((& $git --version) -join ' ') } else { Add-Row 'FAIL' 'Git' '없음' }

    $nodeVersion = Get-NodeVersion
    if (-not $nodeVersion) { Add-Row 'FAIL' 'Node.js' '없음' }
    elseif ($nodeVersion -lt $MinNode) { Add-Row 'WARN' 'Node.js' "$nodeVersion ($MinNode 이상 권장)" }
    else { Add-Row 'OK' 'Node.js' "$nodeVersion" }

    $tsc = Get-CommandPath 'tsc.cmd'
    if ($tsc) { Add-Row 'OK' 'TypeScript' ((& $tsc -v) -join ' ') } else { Add-Row 'FAIL' 'TypeScript' '전역 tsc 없음 (npm install -g typescript)' }

    $code = Get-CommandPath 'code.cmd'
    $installed = @{}
    if ($code) { Add-Row 'OK' 'VS Code' (@(& $code --version)[0]); $installed = Get-InstalledExtensions $code } else { Add-Row 'FAIL' 'VS Code' '없음' }

    if ($installed.ContainsKey($ExtAud)) {
        $release = Get-ReleaseVsix
        $current = Get-VersionFromText @($installed[$ExtAud])
        if ($release -and $release.Version -and $current -lt $release.Version) { Add-Row 'WARN' 'i-AUD 확장' "$current (최신 $($release.Version), 업데이트 모드로 올릴 수 있음)" }
        else { Add-Row 'OK' 'i-AUD 확장' "$current" }
    } else { Add-Row 'FAIL' 'i-AUD 확장' '없음' }
    if ($installed.ContainsKey($ExtClaude)) { Add-Row 'OK' 'Claude 확장' $installed[$ExtClaude] } else { Add-Row 'FAIL' 'Claude 확장' '없음' }

    if (Get-ChromePath) { Add-Row 'OK' 'Chrome' '설치됨' } else { Add-Row 'WARN' 'Chrome' '없음 (브라우저 점검 스킬을 쓸 수 없음)' }

    $audUrl = ''
    if (-not (Test-SeedProject $Path)) {
        Add-Row 'FAIL' 'seed 프로젝트' "없음: $Path"
    } else {
        Add-Row 'OK' 'seed 프로젝트' $Path
        if (Test-Path (Join-Path $Path 'node_modules\typescript')) { Add-Row 'OK' '프로젝트 라이브러리' 'node_modules 있음' } else { Add-Row 'FAIL' '프로젝트 라이브러리' 'node_modules 없음 (npm install 필요)' }
        if (Test-Path (Join-Path $Path 'out\src\reports')) { Add-Row 'OK' '빌드 출력 폴더' 'out\src\reports 있음' } else { Add-Row 'FAIL' '빌드 출력 폴더' 'out\src\reports 없음 (프로젝트 폴더에서 npx tsc 실행 필요)' }

        $state = Get-AudConfigState $Path
        switch ($state.State) {
            'ok'          { $audUrl = $state.Json.'aud.config'.ServiceURL; Add-Row 'OK' 'AUD 연결 설정' "$audUrl (사용자 $($state.Json.'aud.config'.UserName), ApiKey 있음)" }
            'incomplete'  { Add-Row 'FAIL' 'AUD 연결 설정' 'ServiceURL / UserName / ApiKey 중 비어 있는 값이 있음' }
            'missing'     { Add-Row 'FAIL' 'AUD 연결 설정' '.vscode/settings.json 없음' }
            'unparseable' { Add-Row 'WARN' 'AUD 연결 설정' 'settings.json 을 읽지 못해 확인하지 못함 (주석 포함)' }
        }

        $mcpFile = Join-Path $Path '.mcp.json'
        $missing = @($McpServers.Keys)
        if (Test-Path $mcpFile) {
            try { $mcp = Read-JsonFile $mcpFile; $missing = @($McpServers.Keys | Where-Object { -not ($mcp.mcpServers -and $mcp.mcpServers.PSObject.Properties[$_]) }) } catch { }
        }
        if ($missing.Count -eq 0) { Add-Row 'OK' 'MCP 서버 설정' ($McpServers.Keys -join ', ') } else { Add-Row 'FAIL' 'MCP 서버 설정' "없음: $($missing -join ', ')" }

        # hook 은 없어도 개발은 되므로 실패가 아니라 주의로 둔다.
        switch ((Get-ClaudeHookState $Path).State) {
            'ok'          { Add-Row 'OK' 'AUD 표준 검사 hook' '등록됨' }
            'custom'      { Add-Row 'OK' 'AUD 표준 검사 hook' '직접 바꾼 명령으로 등록됨' }
            'outdated'    { Add-Row 'WARN' 'AUD 표준 검사 hook' '예전 형식의 명령 (업데이트 모드로 갱신)' }
            'missing'     { Add-Row 'WARN' 'AUD 표준 검사 hook' '등록 안 됨 (설치 또는 업데이트 모드로 등록)' }
            'noscript'    { Add-Row 'WARN' 'AUD 표준 검사 hook' '검사 스크립트 없음 (업데이트 모드로 내려받기)' }
            'unparseable' { Add-Row 'WARN' 'AUD 표준 검사 hook' '.claude/settings.json 을 읽지 못해 확인하지 못함' }
        }

        # 빌드 확인. 사용자가 작성 중인 보고서의 오류도 여기에 잡히므로 실패가 아니라 주의로 둔다.
        $localTsc = Join-Path $Path 'node_modules\.bin\tsc.cmd'
        if (Test-Path $localTsc) {
            Write-Info 'TypeScript 빌드 확인 중... (tsc --noEmit)'
            Push-Location $Path
            try { $output = @(& $localTsc --noEmit -p .) } finally { Pop-Location }
            $errors = @($output | Where-Object { $_ -match 'error TS\d+' }).Count
            if ($LASTEXITCODE -eq 0) { Add-Row 'OK' 'TypeScript 빌드' '오류 없음' } else { Add-Row 'WARN' 'TypeScript 빌드' "오류 $errors 건 (프로젝트 폴더에서 npx tsc --noEmit 으로 확인)" }
        }
    }

    Write-Info '네트워크 확인 중...'
    if ($audUrl) {
        if (Test-Reachable $audUrl -Direct) { Add-Row 'OK' 'AUD 서버 접속' $audUrl } else { Add-Row 'FAIL' 'AUD 서버 접속' "응답 없음: $audUrl" }
    }
    $targets = [ordered]@{
        'Anthropic 접속 (Claude)'  = 'https://api.anthropic.com'
        'npm 접속 (MCP 서버)'      = 'https://registry.npmjs.org'
        'GitHub 접속 (seed, 확장)' = 'https://github.com'
    }
    foreach ($name in $targets.Keys) {
        if (Test-Reachable $targets[$name]) { Add-Row 'OK' $name $targets[$name] } else { Add-Row 'FAIL' $name "응답 없음: $($targets[$name]) (프록시·방화벽 확인)" }
    }

    Write-Host ''
    foreach ($row in $rows) {
        $color = 'Green'; $mark = '[OK]  '
        if ($row.Status -eq 'WARN') { $color = 'Yellow'; $mark = '[주의]' }
        if ($row.Status -eq 'FAIL') { $color = 'Red'; $mark = '[실패]'; $script:HasFailure = $true }
        Write-Host ("   {0} {1} : {2}" -f $mark, $row.Name, $row.Detail) -ForegroundColor $color
    }
}

# ── 실행 ──────────────────────────────────────────────────────────────
$savedEncoding = [Console]::OutputEncoding
try {
    # winget·npm·git 은 UTF-8 로 출력한다.
    try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    Write-Host ''
    Write-Host ' i-AUD Developer Kit 개발 환경 설치 관리자' -ForegroundColor Cyan
    Write-Host ' ------------------------------------------'

    if ([Environment]::OSVersion.Version.Build -lt 17763 -or -not [Environment]::Is64BitOperatingSystem) {
        Write-Bad 'Windows 10 (1809) 이상 64비트에서만 지원합니다.'
        exit 1
    }

    if (-not $Mode) {
        if ($Yes) { $Mode = 'install' }
        else {
            Write-Host ''
            Write-Host '   1) 설치      처음 구성하거나 빠진 항목을 채웁니다'
            Write-Host '   2) 업데이트  확장과 킷 파일(types, .claude, CLAUDE.md)을 최신으로 바꿉니다'
            Write-Host '   3) 점검      현재 상태만 확인합니다'
            $choice = Read-Value '번호를 선택하세요' '1'
            switch ($choice) { '2' { $Mode = 'update' } '3' { $Mode = 'check' } default { $Mode = 'install' } }
        }
    }

    Update-SessionPath

    # 오래 걸리는 작업 전에 입력을 모두 받는다.
    Write-Step '입력'
    if (-not $ProjectPath) {
        $default = $DefaultProjectPath
        if (Test-SeedProject $PSScriptRoot) { $default = $PSScriptRoot }
        $ProjectPath = Read-Value 'seed 프로젝트 폴더' $default
    }
    $ProjectPath = [System.IO.Path]::GetFullPath($ProjectPath)
    Write-Info "프로젝트 폴더: $ProjectPath"

    if ($Mode -eq 'install') {
        if (-not $Proxy) { $Proxy = Read-Value '사내 프록시 주소 (없으면 Enter)' '' }
        if ((Get-AudConfigState $ProjectPath).State -in @('missing', 'incomplete')) {
            if (-not $ServiceUrl) { $ServiceUrl = Read-Value 'AUD 서버 주소 (예: http://서버주소:8080)' '' }
            if (-not $UserName) { $UserName = Read-Value 'AUD 사용자 ID' '' }
            if (-not $ApiKey) { $ApiKey = Read-Secret 'AUD API Key (입력 내용은 화면에 표시되지 않습니다)' }
        }
    }
    if ($Proxy) {
        $script:WebArgs = @{ Proxy = $Proxy }
        $env:HTTPS_PROXY = $Proxy
        $env:HTTP_PROXY = $Proxy
    }

    switch ($Mode) {
        'install' {
            Install-Tools
            Install-Extensions $false
            if (Install-Project $ProjectPath) {
                Set-AudConfig $ProjectPath
                Set-McpConfig $ProjectPath
                Set-ClaudeHook $ProjectPath
            }
            if ($Proxy) { Set-ClaudeProxy $ServiceUrl }
        }
        'update' {
            Install-Extensions $true
            Update-Project $ProjectPath
            if (Test-SeedProject $ProjectPath) {
                Set-McpConfig $ProjectPath
                Set-ClaudeHook $ProjectPath
            }
        }
    }
    Invoke-Check $ProjectPath

    Write-Host ''
    if ($script:HasFailure) {
        Write-Host ' 실패한 항목이 있습니다. 위의 [실패] 항목을 해결한 뒤 다시 실행해 주세요.' -ForegroundColor Red
        exit 1
    }
    Write-Host ' 완료되었습니다.' -ForegroundColor Green
    if ($Mode -eq 'install') {
        Write-Host ''
        Write-Host ' 다음 순서로 시작하세요:'
        Write-Host "   1. VS Code 에서 프로젝트 폴더를 엽니다:  code `"$ProjectPath`""
        Write-Host '   2. Claude 확장을 열고 Claude 계정으로 로그인합니다.'
        Write-Host '   3. Claude 가 .mcp.json 의 MCP 서버 사용을 물으면 허용합니다.'
        Write-Host '   AUD 서버 계정에는 i-AUD Designer 권한과 개발자 권한이 모두 있어야 합니다.'
        $code = Get-CommandPath 'code.cmd'
        if ($code -and -not $Yes -and (Read-Value '지금 VS Code 로 프로젝트를 열까요? (Y/N)' 'Y') -match '^[Yy]') { & $code $ProjectPath | Out-Null }
    }
    exit 0
} finally {
    try { [Console]::OutputEncoding = $savedEncoding } catch { }
}
