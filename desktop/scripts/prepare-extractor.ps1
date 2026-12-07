$ErrorActionPreference='Stop'
$audio=Join-Path (Split-Path $PSScriptRoot -Parent) 'tools/audio'
$runtime=Join-Path $audio 'python'
New-Item -ItemType Directory -Force -Path $runtime | Out-Null
$archive=Join-Path $runtime 'runtime.zip'
Invoke-WebRequest 'https://www.python.org/ftp/python/3.14.10/python-3.14.10-embed-amd64.zip' -OutFile $archive
if((Get-FileHash $archive -Algorithm SHA256).Hash -ne '90905E64A840557D8C1BC4F5B74DB3D7EE85E3FFB217611CAC1C7813ACEA4159'){throw 'Python archive checksum mismatch'}
Expand-Archive -LiteralPath $archive -DestinationPath $runtime -Force
if((Get-AuthenticodeSignature (Join-Path $runtime 'python.exe')).Status -ne 'Valid'){throw 'Python signature is not valid'}
$manifest=@{python='3.14.10';runtime_sha256=(Get-FileHash $archive -Algorithm SHA256).Hash;packages=@()}
foreach($package in @(@('yt-dlp','2026.11.23'),@('yt-dlp-ejs','0.8.0'))){
 $metadata=Invoke-RestMethod "https://pypi.org/pypi/$($package[0])/$($package[1])/json"
 $wheel=$metadata.urls | Where-Object {$_.filename.EndsWith('py3-none-any.whl')} | Select-Object -First 1
 if(!$wheel){throw 'Wheel unavailable'}
 $download=Join-Path $runtime ($package[0]+'.zip')
 Invoke-WebRequest $wheel.url -OutFile $download
 if((Get-FileHash $download -Algorithm SHA256).Hash.ToLowerInvariant() -ne $wheel.digests.sha256){throw 'Package checksum mismatch'}
 Expand-Archive -LiteralPath $download -DestinationPath $runtime -Force
 $manifest.packages+=@{name=$package[0];version=$package[1];sha256=$wheel.digests.sha256}
 Remove-Item -LiteralPath $download
}
$manifest|ConvertTo-Json -Depth 5|Set-Content (Join-Path $runtime 'manifest.json') -Encoding utf8
Remove-Item -LiteralPath $archive
Write-Host 'Extractor resident runtime prepared locally; no global installation.'
