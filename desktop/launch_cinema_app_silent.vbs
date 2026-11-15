' StudioSites Silent Cinema App Window Launcher
Set oShell = CreateObject("WScript.Shell")
Set oFSO = CreateObject("Scripting.FileSystemObject")
sScriptDir = oFSO.GetParentFolderName(WScript.ScriptFullName)
sBat = sScriptDir & "\launch_cinema_app.bat"

oShell.Run """" & sBat & """", 0, False
