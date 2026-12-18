# Mentora AI: локальный запуск / жергілікті іске қосу / local start
$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host "Node.js не найден. Установите Node.js 22 LTS: https://nodejs.org" -ForegroundColor Red
  exit 1
}
$ver = (node -v).TrimStart("v").Split(".")
if ([int]$ver[0] -lt 22 -or ([int]$ver[0] -eq 22 -and [int]$ver[1] -lt 13)) {
  Write-Host "Нужен Node.js 22.13 или новее. Сейчас: $(node -v)" -ForegroundColor Red
  exit 1
}

if (-not (Test-Path ".env.local")) {
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $pw = -join ($bytes | ForEach-Object { $_.ToString("x2") })
  "LOCAL_ACCESS_PASSWORD=$pw`nAI_API_KEY=`n" | Out-File -FilePath ".env.local" -Encoding ascii -NoNewline
  Write-Host ""
  Write-Host "Создан файл .env.local" -ForegroundColor Green
  Write-Host "Пароль для входа: $pw" -ForegroundColor Yellow
  Write-Host "Впишите ключ Gemini в строку AI_API_KEY= в файле .env.local и перезапустите скрипт." -ForegroundColor Yellow
  Write-Host ""
}

if (-not (Test-Path "node_modules")) {
  Write-Host "Установка зависимостей (npm install)..." -ForegroundColor Cyan
  npm install
}

Write-Host "Запуск Mentora AI: http://localhost:3000  (остановка: Ctrl+C)" -ForegroundColor Green
npm run dev:lan
