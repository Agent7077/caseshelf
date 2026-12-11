; After installing, CaseShelf needs RetroArch to play emulated games. If it is not on this PC, offer the download page.
!macro customInstall
  IfFileExists "$PROGRAMFILES64\RetroArch\retroarch.exe" done
  IfFileExists "$PROGRAMFILES\RetroArch\retroarch.exe" done
  IfFileExists "$PROGRAMFILES64\RetroArch-Win64\retroarch.exe" done
  IfFileExists "C:\RetroArch-Win64\retroarch.exe" done
  IfFileExists "C:\RetroArch\retroarch.exe" done
  IfFileExists "$APPDATA\RetroArch\retroarch.exe" done
  IfFileExists "$LOCALAPPDATA\Programs\RetroArch\retroarch.exe" done
  IfSilent done
  MessageBox MB_YESNO|MB_ICONQUESTION "CaseShelf plays PS2, GameCube and retro games through RetroArch, which was not found on this PC.$\r$\n$\r$\nOpen the RetroArch download page now?" IDNO done
  ExecShell "open" "https://www.retroarch.com/?page=platforms"
  done:
!macroend
