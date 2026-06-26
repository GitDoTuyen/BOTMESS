Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "D:\Autobot247"
WshShell.Run "cmd /c node bot.js > NUL 2>&1", 0, False
Set WshShell = Nothing
