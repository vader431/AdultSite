' StudioSites Silent Tray Launcher
' Runs powershell tray_agent.ps1 in hidden background mode (0 console windows)
Set oShell = CreateObject("WScript.Shell")
Set oFSO = CreateObject("Scripting.FileSystemObject")
sScriptDir = oFSO.GetParentFolderName(WScript.ScriptFullName)
sPs1 = sScriptDir & "\tray_agent.ps1"

sCmd = "powershell.exe -ExecutionPolicy Bypass -NoProfile -WindowStyle Hidden -File """ & sPs1 & """"
oShell.Run sCmd, 0, False
