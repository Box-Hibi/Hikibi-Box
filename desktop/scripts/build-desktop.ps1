param([switch]$NoBundle)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
Push-Location $projectRoot
try {
    foreach ($runtimeFile in @('tools/audio/python/python.exe','tools/audio/python/yt_dlp/__init__.py','tools/audio/extractor_worker.py')) {
        if (-not (Test-Path -LiteralPath $runtimeFile)) { throw 'Motor residente incompleto. Ejecuta scripts/prepare-extractor.ps1 antes de compilar.' }
    }
    $localCargo = Join-Path $projectRoot '.build-tools/cargo'
    if (Test-Path (Join-Path $localCargo 'bin/cargo.exe')) {
        $env:CARGO_HOME = $localCargo
        $env:RUSTUP_HOME = Join-Path $projectRoot '.build-tools/rustup'
        $env:PATH = "$localCargo\bin;$env:PATH"
    }
    if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
        throw 'Rust/Cargo no está instalado. Consulta README.md.'
    }
    $signingFile = Join-Path $env:USERPROFILE '.hikibibox-signing/updater.key'
    if (Test-Path -LiteralPath $signingFile) { $env:TAURI_SIGNING_PRIVATE_KEY = $signingFile }
    if ($NoBundle) { & npm.cmd run tauri -- build --no-bundle }
    else { & npm.cmd run tauri -- build }
    if ($LASTEXITCODE -ne 0) { throw "La compilación falló con código $LASTEXITCODE." }
    $null = New-Item -ItemType Directory -Path 'release' -Force
    Copy-Item -LiteralPath 'src-tauri/target/release/hikibibox.exe' -Destination 'release/HIKIBIBOX.exe'
    if (-not $NoBundle) {
        Get-ChildItem 'src-tauri/target/release/bundle/nsis' -Filter '*-setup.exe' | Copy-Item -Destination 'release'
    }
    $null = New-Item -ItemType Directory -Path 'release/tools/audio' -Force
    Copy-Item -Path 'tools/audio/*' -Destination 'release/tools/audio' -Recurse -Force
    $null = New-Item -ItemType Directory -Path 'release/licenses' -Force
    Copy-Item -Path 'licenses/*' -Destination 'release/licenses' -Force
    foreach ($engine in @('node.exe','yt-dlp.exe','python/python.exe','extractor_worker.py')) { if (-not (Test-Path (Join-Path 'release/tools/audio' $engine))) { throw "Falta motor: $engine" } }
    Copy-Item -LiteralPath 'README.md' -Destination 'release/LEEME.md' -Force
    Compress-Archive -Path 'release/HIKIBIBOX.exe','release/tools','release/licenses','release/LEEME.md' -DestinationPath 'release/HiKibiBox-PC-portable.zip' -Force
    if (-not $NoBundle) {
        $installer = Get-ChildItem 'src-tauri/target/release/bundle/nsis' -Filter '*-setup.exe' | Select-Object -First 1
        $signature = $installer.FullName + '.sig'
        if ($installer -and (Test-Path -LiteralPath $signature)) {
            Copy-Item -LiteralPath $signature -Destination 'release' -Force
            $version = (Get-Content 'src-tauri/tauri.conf.json' -Raw | ConvertFrom-Json).version
            @{version=$version;notes='Mejoras de biblioteca, sesiones, interfaz y motor de audio.';pub_date=[DateTime]::UtcNow.ToString('o');platforms=@{'windows-x86_64'=@{signature=[IO.File]::ReadAllText($signature).Trim();url="https://github.com/Box-Hibi/Hikibi-Box/releases/download/v$version/$($installer.Name)"}}} | ConvertTo-Json -Depth 6 | ForEach-Object { [IO.File]::WriteAllText((Join-Path $projectRoot 'release/latest.json'), $_, (New-Object Text.UTF8Encoding $false)) }
        }
    }
    Write-Output 'Paquete completo: release/HiKibiBox-PC-portable.zip'

} finally { Pop-Location }
