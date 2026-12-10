@echo off
chcp 65001 >nul 2>&1
setlocal enabledelayedexpansion

echo ============================================================
echo   AI Chat Config ^& Skills Deploy
echo ============================================================
echo.

:: ── 경로 설정 ──
set "REPO_ROOT=%~dp0..\..\..\.."
pushd "%REPO_ROOT%"
set "REPO_ROOT=%CD%"
popd

set "SRC_CONFIG_DIR=%REPO_ROOT%\3.ExternalFiles\reports\config"
set "TARGET_CONFIG_DIR=D:\REPORTS\config"

echo [INFO] SRC    = %SRC_CONFIG_DIR%
echo [INFO] TARGET = %TARGET_CONFIG_DIR%
echo.

:: ── 1. 원본 존재 확인 ──
if not exist "%SRC_CONFIG_DIR%\aud_llm_service_config.json" (
    echo [ERROR] Source config not found: %SRC_CONFIG_DIR%\aud_llm_service_config.json
    goto :error
)
if not exist "%SRC_CONFIG_DIR%\aud_llm_design_config.json" (
    echo [ERROR] Source config not found: %SRC_CONFIG_DIR%\aud_llm_design_config.json
    goto :error
)
if not exist "%SRC_CONFIG_DIR%\aud_llm_skills" (
    echo [ERROR] Source skills folder not found: %SRC_CONFIG_DIR%\aud_llm_skills
    goto :error
)

:: ── 2. 대상 폴더 준비 ──
if not exist "%TARGET_CONFIG_DIR%" (
    echo [INFO] Creating target directory...
    mkdir "%TARGET_CONFIG_DIR%"
)
if not exist "%TARGET_CONFIG_DIR%\aud_llm_skills" (
    mkdir "%TARGET_CONFIG_DIR%\aud_llm_skills"
)

:: ── 3. config JSON 파일 복사 (aud_*_config.json 패턴) ──
echo [STEP 1/2] Copy aud_*_config.json files...
set CONFIG_COUNT=0
for %%f in ("%SRC_CONFIG_DIR%\aud_*_config.json") do (
    copy /Y "%%f" "%TARGET_CONFIG_DIR%\" >nul
    if !ERRORLEVEL! NEQ 0 (
        echo [ERROR] Failed to copy %%~nxf
        goto :error
    )
    set /a CONFIG_COUNT+=1
    echo   Copied: %%~nxf
)
echo   Total config files copied: !CONFIG_COUNT!
echo.

:: ── 4. skills 폴더 전체 복사 (하위 폴더 포함) ──
echo [STEP 2/2] Copy aud_llm_skills folder (recursive)...
xcopy "%SRC_CONFIG_DIR%\aud_llm_skills" "%TARGET_CONFIG_DIR%\aud_llm_skills" /E /Y /I /Q
if !ERRORLEVEL! NEQ 0 (
    echo [ERROR] Failed to copy aud_llm_skills folder
    goto :error
)
echo   Skills folder copied (including subdirectories)
echo.

echo ============================================================
echo   Deploy Complete
echo   Target: %TARGET_CONFIG_DIR%
echo.
echo   Note: LLMServiceConfig auto-reloads within 5 minutes.
echo         For immediate effect, restart WAS or call reload().
echo ============================================================

goto :end

:error
echo.
echo ============================================================
echo   DEPLOY FAILED
echo ============================================================
exit /b 1

:end
endlocal
