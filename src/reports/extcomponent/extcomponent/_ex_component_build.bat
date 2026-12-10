@echo off
chcp 65001 >nul 2>&1
setlocal enabledelayedexpansion

echo ============================================================
echo   External Component Build ^& Deploy
echo ============================================================
echo.

:: ── 경로 설정 ──
set "REPO_ROOT=%~dp0..\..\..\.."
pushd "%REPO_ROOT%"
set "REPO_ROOT=%CD%"
popd

set "REPORT_SRC=%REPO_ROOT%\5.reportSources"
set "SRC_DIR=%REPORT_SRC%\src\reports\extcomponent"
set "OUT_DIR=%REPORT_SRC%\out\src\reports\extcomponent"
rem set "TARGET_DIR=%REPO_ROOT%\3.ExternalFiles\AUD\js\lib\extcomponent"
rem set TARGET_DIR=C:\BIMATRIXServer\matrix\extention\AUD\extcomponent
set "TARGET_DIR=%REPO_ROOT%\3.ExternalFiles\extention\AUD\extcomponent"

echo [INFO] REPO_ROOT  = %REPO_ROOT%
echo [INFO] SRC_DIR    = %SRC_DIR%
echo [INFO] OUT_DIR    = %OUT_DIR%
echo [INFO] TARGET_DIR = %TARGET_DIR%
echo.

:: ── 1. TypeScript 빌드 (Modules 폴더 제외) ──
echo [STEP 1/5] TypeScript Build...
pushd "%REPORT_SRC%"
call npx tsc --project tsconfig.extcomponent.json
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] TypeScript build failed!
    popd
    goto :error
)
popd
echo   Build OK
echo.

:: ── 2. out 하위 *Component 폴더 평탄화 + export {} 제거 ──
::   - 각 서브폴더의 .js를 OUT_DIR 루트로 이동 후 빈 서브폴더 삭제
::   - 평탄화된 OUT_DIR 전체에 대해 export {} 제거를 1회 수행
echo [STEP 2/5] Flatten out subfolders ^& strip "export {}"...
for /D %%d in ("%OUT_DIR%\*Component") do (
    move /Y "%%d\*.js" "%OUT_DIR%\" >nul 2>&1
    rd /S /Q "%%d"
)
node "%SRC_DIR%\_strip_export.js" "%OUT_DIR%"

:: css/manifest 파일을 OUT_DIR 루트로 복사 (src 서브폴더 → out, 평탄화)
echo   Copying .css/.manifest.json to out...
for /D %%d in ("%SRC_DIR%\*Component") do (
    for %%f in ("%%d\*.css") do copy /Y "%%f" "%OUT_DIR%\" >nul 2>&1
    for %%f in ("%%d\*.manifest.json") do copy /Y "%%f" "%OUT_DIR%\" >nul 2>&1
)
echo.

:: ── 3. _catalog.json 생성 (서브폴더에서 .manifest.json 검색) ──
echo [STEP 3/5] Generate _catalog.json from .manifest.json files...
node "%SRC_DIR%\_generate_catalog.js" "%SRC_DIR%" "%SRC_DIR%\_catalog.json"
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] _catalog.json generation failed!
    goto :error
)

:: _catalog.json, lib 폴더를 OUT_DIR로 복사 (src → out)
echo   Copying _catalog.json ^& lib to out...
copy /Y "%SRC_DIR%\_catalog.json" "%OUT_DIR%\" >nul
if exist "%SRC_DIR%\lib" (
    if not exist "%OUT_DIR%\lib" mkdir "%OUT_DIR%\lib"
    for %%f in ("%SRC_DIR%\lib\*.*") do copy /Y "%%f" "%OUT_DIR%\lib\" >nul
)
echo.

:: ── 4. 대상 폴더 확인 ──
if not exist "%TARGET_DIR%" (
    echo [INFO] Creating target directory...
    mkdir "%TARGET_DIR%"
)

:: ── 5. 파일 복사 (서브폴더 순회) ──
echo [STEP 4/5] Copy files to target...

set JS_COUNT=0
set CSS_COUNT=0
set MF_COUNT=0
set LIB_COUNT=0

for /D %%d in ("%SRC_DIR%\*Component") do (
    set "COMP_NAME=%%~nxd"

    :: 빌드된 .js 복사 (out 루트 → target, 평탄화로 서브폴더 없음)
    if exist "%OUT_DIR%\!COMP_NAME!.js" (
        copy /Y "%OUT_DIR%\!COMP_NAME!.js" "%TARGET_DIR%\" >nul
        set /a JS_COUNT+=1
    )

    :: .css 복사 (src/서브폴더 → target)
    for %%f in ("%%d\*.css") do (
        copy /Y "%%f" "%TARGET_DIR%\" >nul
        set /a CSS_COUNT+=1
    )

    :: .manifest.json 복사
    for %%f in ("%%d\*.manifest.json") do (
        copy /Y "%%f" "%TARGET_DIR%\" >nul
        set /a MF_COUNT+=1
    )

)

:: 5-4. lib/ 폴더 복사 (루트 → target)
if exist "%SRC_DIR%\lib" (
    if not exist "%TARGET_DIR%\lib" mkdir "%TARGET_DIR%\lib"
    for %%f in ("%SRC_DIR%\lib\*.*") do (
        copy /Y "%%f" "%TARGET_DIR%\lib\" >nul
        set /a LIB_COUNT+=1
    )
)

echo   JS files copied: %JS_COUNT%
echo   CSS files copied: %CSS_COUNT%
echo   Manifest files copied: %MF_COUNT%
echo   Lib files copied: %LIB_COUNT%

:: _catalog.json 복사
copy /Y "%SRC_DIR%\_catalog.json" "%TARGET_DIR%\" >nul
echo   _catalog.json copied
echo.

echo [STEP 5/5] Done!
echo.
echo ============================================================
echo   Build Complete
echo   Target: %TARGET_DIR%
echo ============================================================

goto :end

:error
echo.
echo ============================================================
echo   BUILD FAILED
echo ============================================================
exit /b 1

:end
endlocal
