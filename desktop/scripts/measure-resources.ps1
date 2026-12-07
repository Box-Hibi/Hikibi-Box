param([int]$AppProcessId,[string]$Label='sample',[int]$Samples=5)
$ErrorActionPreference='Stop'
$results=@()
for($sample=0;$sample -lt $Samples;$sample++){
 $tree=Get-CimInstance Win32_Process
 $ids=[Collections.Generic.HashSet[int]]::new();[void]$ids.Add($AppProcessId)
 do{$added=$false;foreach($p in $tree){if($ids.Contains([int]$p.ParentProcessId) -and $ids.Add([int]$p.ProcessId)){$added=$true}}}while($added)
 $counters=Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object {$ids.Contains([int]$_.IDProcess)}
 $results += [pscustomobject]@{label=$Label;processes=$counters.Count;privateWorkingSetMiB=[math]::Round(($counters|Measure-Object WorkingSetPrivate -Sum).Sum/1MB,1);workingSetMiB=[math]::Round(($counters|Measure-Object WorkingSet -Sum).Sum/1MB,1);cpuPercent=[math]::Round(($counters|Measure-Object PercentProcessorTime -Sum).Sum/[Environment]::ProcessorCount,2)}
 Start-Sleep -Seconds 2
}
$results | ConvertTo-Json
