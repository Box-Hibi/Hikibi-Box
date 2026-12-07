param([string]$TracksFile="$PSScriptRoot\tracks.json",[ValidateRange(1,10)][int]$Repetitions=3,[string]$Extractor="$PSScriptRoot\..\..\tools\audio\yt-dlp.exe",[ValidateSet('yt-dlp','youtube-dl')][string]$ExtractorName='yt-dlp',[ValidateRange(100,1000)][int]$SampleMs=250,[string]$OutputDirectory='')
$ErrorActionPreference='Stop'
$node=(Get-Command node.exe).Source
$Extractor=(Resolve-Path -LiteralPath $Extractor).Path
$tracks=Get-Content -LiteralPath $TracksFile -Raw -Encoding utf8|ConvertFrom-Json
foreach($track in $tracks){if($track.id -notmatch '^[A-Za-z0-9_-]{11}$'){throw 'Invalid video ID'}}
if(!$OutputDirectory){$OutputDirectory=Join-Path $PSScriptRoot ('results\'+(Get-Date -Format 'yyyyMMdd-HHmmss'))}
New-Item -ItemType Directory -Force -Path $OutputDirectory|Out-Null
$OutputDirectory=(Resolve-Path -LiteralPath $OutputDirectory).Path
@{timestamp_utc=[DateTime]::UtcNow.ToString('o');node_version=(& $node --version);extractor_name=$ExtractorName;extractor_sha256=(Get-FileHash -LiteralPath $Extractor -Algorithm SHA256).Hash;youtubei_version='18.3.0';os=[Environment]::OSVersion.VersionString;sample_ms=$SampleMs;repetitions=$Repetitions}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $OutputDirectory 'environment.json') -Encoding utf8
Add-Type -Path "$PSScriptRoot\JobMeter.cs"
function Quote([string]$value){if($value.Contains('"')){throw 'Unsupported quote in path'};return '"'+$value+'"'}
$results=@();$sequence=0
for($repeat=0;$repeat -lt $Repetitions;$repeat++){
 $pair=0
 foreach($track in $tracks){
  $engines=if(($repeat+$pair)%2 -eq 0){@($ExtractorName,'direct')}else{@('direct',$ExtractorName)}
  $pair++
  foreach($engine in $engines){
   $sequence++;$inputFile=Join-Path $OutputDirectory "$sequence-input.json";$outputFile=Join-Path $OutputDirectory "$sequence-output.json"
   @{id=$track.id;engine=$engine;extractor=$Extractor}|ConvertTo-Json|Set-Content -LiteralPath $inputFile -Encoding utf8
   $command=(Quote $node)+' '+(Quote "$PSScriptRoot\worker.mjs")+' '+(Quote $inputFile)+' '+(Quote $outputFile)
   $measurement=[ExtractorJobMeter]::Run($node,$command,$PSScriptRoot,90000,$SampleMs)
   $data=if(Test-Path -LiteralPath $outputFile){Get-Content -LiteralPath $outputFile -Raw|ConvertFrom-Json}else{[pscustomobject]@{ok=$false;error='worker_did_not_finish'}}
   $row=[pscustomobject]@{id=$track.id;engine=$engine;repeat=$repeat+1;mode='cold-process';sample_ms=$SampleMs;measurement=$measurement;result=$data}
   $results+=$row
   $results|ConvertTo-Json -Depth 8|Set-Content -LiteralPath (Join-Path $OutputDirectory 'results.json') -Encoding utf8
   Write-Host "$engine $($track.id): success=$($data.ok), CPU=$([math]::Round($measurement.cpu_seconds,3)) s, peak=$([math]::Round($measurement.peak_cpu_machine_percent,2))%, wall=$([math]::Round($measurement.wall_ms)) ms"
   Start-Sleep -Seconds 2
  }
 }
}
& $node "$PSScriptRoot\summarize.mjs" (Join-Path $OutputDirectory 'results.json')
Write-Host "Report: $OutputDirectory"
