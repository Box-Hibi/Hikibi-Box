$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
New-Item -ItemType Directory -Force src-tauri/target | Out-Null
$archive='src-tauri/target/mpv.7z'
if (!(Test-Path $archive)) {
 Invoke-WebRequest -UseBasicParsing 'https://github.com/shinchiro/mpv-winbuild-cmake/releases/download/20261210/mpv-dev-x86_64-20261210-git-afd386480c.7z' -OutFile $archive
}
if ((Get-FileHash $archive).Hash -ne '9f7cb0c52e4e1297aa5ab2e33fe59273b81646a8d93b9361042d8d4c875d3af5'){throw 'mpv archive checksum'}
tar.exe -xf $archive -C src-tauri/target libmpv-2.dll
if ($LASTEXITCODE -ne 0 -or (Get-FileHash src-tauri/target/libmpv-2.dll).Hash -ne '0CDEA144D82472C0FA7B74E6184D30CBEA123D2BCAD9F4F8DEC9BDED4FCCB62A'){throw 'libmpv checksum'}
