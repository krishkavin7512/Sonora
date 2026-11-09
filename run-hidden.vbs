' Runs Sonora invisibly in the background and restarts it if it crashes.
' Started at sign-in by the scheduled task that scripts\install-autostart.ps1 creates, and by the
' "Start" desktop shortcut. Output goes to logs\bot.log. Use stop.bat (or the "Stop" shortcut) to turn it off.
Option Explicit
Dim fso, sh, dir, logFile, oldLog, node, q, cmd, code
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir
If Not fso.FolderExists(dir & "\logs") Then fso.CreateFolder dir & "\logs"
logFile = dir & "\logs\bot.log"
oldLog = dir & "\logs\bot.old.log"

' If the bot (or another copy of this launcher) is already running, there's nothing to do.
' Without this check a second launcher can't write to the log the bot is using, and would retry forever.
Dim wmi, procs, p, launchers
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
Set procs = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name='node.exe'")
For Each p In procs
  If Not IsNull(p.CommandLine) Then
    If InStr(1, p.CommandLine, dir & "\src\index.js", vbTextCompare) > 0 Then WScript.Quit 0
  End If
Next
launchers = 0
Set procs = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name='wscript.exe'")
For Each p In procs
  If Not IsNull(p.CommandLine) Then
    If InStr(1, p.CommandLine, WScript.ScriptFullName, vbTextCompare) > 0 Then launchers = launchers + 1
  End If
Next
If launchers > 1 Then WScript.Quit 0

node = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe"
If Not fso.FileExists(node) Then node = "node"

q = Chr(34)
cmd = "cmd /c " & q & q & node & q & " " & q & dir & "\src\index.js" & q & " >> " & q & logFile & q & " 2>&1" & q

Do
  ' Keep the log from growing forever: once it passes 5 MB, start a fresh one.
  If fso.FileExists(logFile) Then
    If fso.GetFile(logFile).Size > 5242880 Then fso.CopyFile logFile, oldLog, True : fso.DeleteFile logFile
  End If
  code = sh.Run(cmd, 0, True)
  ' 0 = shut down normally, 2 = bad token or already running: don't restart.
  ' 3 = the PC just woke from sleep: restart right away. Anything else is a crash: wait 15 s first.
  If code = 0 Or code = 2 Then Exit Do
  If code <> 3 Then WScript.Sleep 15000
Loop
