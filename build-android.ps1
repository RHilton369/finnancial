# ============================================================
# ZenTriq - Script de Build para Android (APK)
# ============================================================
# Este script automatiza a geração do APK do ZenTriq:
#   1. Compila o frontend (Vite) sem o plugin Electron
#   2. Sincroniza os assets para o projeto nativo Android
#   3. Compila o APK via Gradle (requer Android SDK instalado)
# ============================================================

param(
    [switch]$Release  # Use -Release para gerar APK assinado de produção
)

$ErrorActionPreference = "Stop"
$projectRoot = $PSScriptRoot
$webPath = Join-Path $projectRoot "zentriq-web"

Write-Host ""
Write-Host "=== ZENTRIQ - BUILD ANDROID ===" -ForegroundColor Cyan
Write-Host ""

# Configuração automática de JAVA_HOME e ANDROID_HOME
if (-not $env:JAVA_HOME) {
    $jbrPath = "$env:ProgramFiles\Android\Android Studio\jbr"
    if (Test-Path $jbrPath) {
        $env:JAVA_HOME = $jbrPath
        Write-Host "JAVA_HOME configurado automaticamente: $jbrPath" -ForegroundColor DarkGray
    } else {
        Write-Host "ERRO: JAVA_HOME nao definido e JDK do Android Studio nao encontrado em $jbrPath." -ForegroundColor Red
        exit 1
    }
}

if (-not $env:ANDROID_HOME) {
    $sdkPath = "$env:LOCALAPPDATA\Android\Sdk"
    if (Test-Path $sdkPath) {
        $env:ANDROID_HOME = $sdkPath
        $env:ANDROID_SDK_ROOT = $sdkPath
        Write-Host "ANDROID_HOME configurado automaticamente: $sdkPath" -ForegroundColor DarkGray
    } else {
        Write-Host "ERRO: ANDROID_HOME nao definido e SDK nao encontrado em $sdkPath." -ForegroundColor Red
        exit 1
    }
}

# 1. Compilar Frontend (modo Capacitor, sem Electron)
Write-Host "[1/3] Compilando frontend (BUILD_TARGET=capacitor)..." -ForegroundColor Yellow
Set-Location $webPath

$env:BUILD_TARGET = "capacitor"
npx.cmd vite build
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO: Falha no build do Vite." -ForegroundColor Red
    exit 1
}
Remove-Item Env:\BUILD_TARGET -ErrorAction SilentlyContinue

Write-Host "Frontend compilado com sucesso." -ForegroundColor Green

# 2. Sincronizar assets com o projeto Android nativo
Write-Host "[2/3] Sincronizando com Capacitor Android..." -ForegroundColor Yellow
npx.cmd cap sync android
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO: Falha no cap sync." -ForegroundColor Red
    exit 1
}
Write-Host "Sincronização concluída." -ForegroundColor Green

# 3. Compilar APK via Gradle
Write-Host "[3/3] Compilando APK via Gradle..." -ForegroundColor Yellow
$androidPath = Join-Path $webPath "android"

if (!(Test-Path (Join-Path $androidPath "gradlew.bat"))) {
    Write-Host "ERRO: gradlew.bat não encontrado em $androidPath." -ForegroundColor Red
    Write-Host "Verifique se o Android SDK está instalado e o projeto Android foi inicializado corretamente." -ForegroundColor Yellow
    exit 1
}

Set-Location $androidPath

if ($Release) {
    Write-Host "Modo: Release (APK assinado)" -ForegroundColor Cyan
    & .\gradlew.bat assembleRelease
} else {
    Write-Host "Modo: Debug" -ForegroundColor Cyan
    & .\gradlew.bat assembleDebug
}

if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO: Falha na compilação do Gradle." -ForegroundColor Red
    exit 1
}

# 4. Localizar e exibir o APK gerado
$apkType = if ($Release) { "release" } else { "debug" }
$apkDir = Join-Path $androidPath "app\build\outputs\apk\$apkType"
$apk = Get-ChildItem -Path $apkDir -Filter "*.apk" -ErrorAction SilentlyContinue | Select-Object -First 1

Write-Host ""
Write-Host "=== BUILD ANDROID CONCLUÍDO ===" -ForegroundColor Green
if ($apk) {
    Write-Host "APK gerado: $($apk.FullName)" -ForegroundColor Cyan
    Write-Host "Tamanho: $([math]::Round($apk.Length / 1MB, 1)) MB" -ForegroundColor Cyan
} else {
    Write-Host "APK não localizado automaticamente. Verifique a pasta: $apkDir" -ForegroundColor Yellow
}

Set-Location $projectRoot
