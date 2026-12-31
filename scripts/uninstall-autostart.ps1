$TaskName = "VoiceFlowTasksAutoStart"
Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue

$StartupShortcut = Join-Path ([Environment]::GetFolderPath("Startup")) "VoiceFlowTasks.lnk"
if (Test-Path $StartupShortcut) {
  Remove-Item $StartupShortcut -Force
}

Write-Host "Removed VoiceFlow Tasks auto-start task." -ForegroundColor Yellow
