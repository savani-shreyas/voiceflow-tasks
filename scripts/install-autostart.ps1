param(
  [int]$DelaySeconds = 60
)

$ErrorActionPreference = "Stop"
$TaskName = "VoiceFlowTasksAutoStart"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$LauncherPath = Join-Path $PSScriptRoot "launch-delayed.vbs"

# Silent VBS launcher so NO black command prompt flashes when PC boots!
$vbsContent = @"
Set WshShell = CreateObject("WScript.Shell")
WScript.Sleep $($DelaySeconds * 1000)
WshShell.CurrentDirectory = "$ProjectRoot"
If CreateObject("Scripting.FileSystemObject").FileExists("$ProjectRoot\node_modules\.bin\electron.cmd") Then
  WshShell.Run """$ProjectRoot\node_modules\.bin\electron.cmd"" ""$ProjectRoot""", 1, False
Else
  ' Fallback: opens built app cleanly in Edge/Chrome app window!
  WshShell.Run "cmd /c start msedge --app=file:///$($ProjectRoot -replace '\\','/')/dist/index.html", 0, False
End If
"@

Set-Content -Path $LauncherPath -Value $vbsContent -Encoding ASCII

# Register Windows Scheduled Task to run at user logon
$Action = New-ScheduledTaskAction -Execute "wscript.exe" -Argument "`"$LauncherPath`""
$Trigger = New-ScheduledTaskTrigger -AtLogOn
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

try {
  Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Force | Out-Null
  Write-Host "SUCCESS: VoiceFlow Tasks will automatically open $DelaySeconds seconds after Windows logon!" -ForegroundColor Green
} catch {
  # Fallback: copy shortcut to Windows Startup folder (no admin needed!)
  $StartupFolder = [Environment]::GetFolderPath("Startup")
  $ShortcutPath = Join-Path $StartupFolder "VoiceFlowTasks.lnk"
  $Shell = New-Object -ComObject WScript.Shell
  $Shortcut = $Shell.CreateShortcut($ShortcutPath)
  $Shortcut.TargetPath = "wscript.exe"
  $Shortcut.Arguments = "`"$LauncherPath`""
  $Shortcut.WorkingDirectory = $ProjectRoot
  $Shortcut.Save()
  Write-Host "SUCCESS (Startup Folder): VoiceFlow Tasks will open $DelaySeconds seconds after Windows logon!" -ForegroundColor Green
}
