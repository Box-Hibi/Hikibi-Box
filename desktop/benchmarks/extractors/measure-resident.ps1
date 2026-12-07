param([ValidateRange(1,5)][int]$Repetitions=2)
$ErrorActionPreference='Stop'
Add-Type -Path "$PSScriptRoot/JobMeter.cs"
$node=(Get-Command node.exe).Source
$directory=Join-Path $PSScriptRoot ('results/resident-'+(Get-Date -Format yyyyMMdd-HHmmss))
New-Item -ItemType Directory -Force $directory | Out-Null
$rows=@()
for($i=0;$i -lt $Repetitions;$i++){
 $modes=if($i%2 -eq 0){@('cli','resident')}else{@('resident','cli')}
 foreach($mode in $modes){
  $file=Join-Path $directory "$i-$mode.json"
  $command='"'+$node+'" "'+$PSScriptRoot+'\resident-batch.mjs" '+$mode+' "'+$file+'"'
  $metric=[ExtractorJobMeter]::Run($node,$command,$PSScriptRoot,180000,250)
  $result=if(Test-Path $file){Get-Content -Raw $file|ConvertFrom-Json}else{$null}
  $rows+=@{mode=$mode;repeat=$i+1;metric=$metric;result=$result}
  $rows|ConvertTo-Json -Depth 10|Set-Content (Join-Path $directory 'measurements.json') -Encoding utf8
  Write-Host "$mode CPU=$($metric.cpu_seconds) peak=$($metric.peak_cpu_machine_percent) wall=$($metric.wall_ms) success=$(@($result.results|Where-Object ok).Count)/3"
 }
}
Write-Host "Report: $directory. Includes descendants. No production CPU cap; compare successful matching formats only."
