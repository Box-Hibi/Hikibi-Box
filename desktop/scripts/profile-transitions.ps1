param([int]$AppProcessId,[int]$Seconds=35,[string]$Output='test-results/cpu-transition.json')
$rows=@();$known=[Collections.Generic.HashSet[int]]::new();[void]$known.Add($AppProcessId);$previous=@{};$clock=[Diagnostics.Stopwatch]::StartNew();$last=0.;$scan=-5.
while($clock.Elapsed.TotalSeconds -lt $Seconds){
 if($clock.Elapsed.TotalSeconds-$scan -ge 2){$tree=Get-CimInstance Win32_Process;do{$added=$false;foreach($p in $tree){if($known.Contains([int]$p.ParentProcessId) -and $known.Add([int]$p.ProcessId)){$added=$true}}}while($added);$scan=$clock.Elapsed.TotalSeconds}
 $now=$clock.Elapsed.TotalSeconds;$delta=$now-$last;$details=@();foreach($processId in $known){try{$p=Get-Process -Id $processId -ErrorAction Stop;$cpu=$p.TotalProcessorTime.TotalSeconds;if($previous.ContainsKey($processId) -and $delta -gt 0){$percent=100*($cpu-$previous[$processId])/$delta/[Environment]::ProcessorCount;$details+=[pscustomobject]@{id=$processId;name=$p.ProcessName;cpu=[math]::Round([math]::Max([double]0,[double]$percent),2)}}$previous[$processId]=$cpu}catch{}}
 if($last -gt 0){$rows+=[pscustomobject]@{seconds=[math]::Round($now,2);total=[math]::Round(($details|Measure-Object cpu -Sum).Sum,2);processes=$details}}
 $last=$now;Start-Sleep -Milliseconds 250
}
$rows|ConvertTo-Json -Depth 5|Set-Content -LiteralPath $Output -Encoding utf8
$rows|Sort-Object total -Descending|Select-Object -First 6|ConvertTo-Json -Depth 5
