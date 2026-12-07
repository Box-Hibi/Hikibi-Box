$ErrorActionPreference='Stop'
Add-Type -Path "$PSScriptRoot\JobMeter.cs"
$node=(Get-Command node.exe).Source
$fixture=Join-Path $PSScriptRoot 'test-load.mjs'
$command='"'+$node+'" "'+$fixture+'"'
$result=[ExtractorJobMeter]::Run($node,$command,$PSScriptRoot,10000,100)
if($result.timeout -or $result.processes -lt 2 -or $result.cpu_seconds -lt 0.3){throw 'Job failed to account for descendant CPU'}
$timeout=[ExtractorJobMeter]::Run($node,$command,$PSScriptRoot,100,100)
if(!$timeout.timeout){throw 'Job timeout did not fire'}
Write-Host "PASS: descendant CPU accounted ($($result.processes) processes, $($result.cpu_seconds) CPU seconds); timeout terminates the isolated job."
