Unicode true
Name "HiKibi Box PC 07 (pruebas)"
OutFile "..\release\HiKibi-Box-PC-07-Windows-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\HiKibiBox-PC-07"
RequestExecutionLevel user
Icon "..\src-tauri\icons\icon.ico"
SetCompressor /SOLID lzma
Page instfiles
Section
  SetOutPath "$INSTDIR"
  File /r "..\release\integral-07\*.*"
  WriteRegStr HKCU "Software\Classes\hikibibox" "" "URL:HiKibi Box"
  WriteRegStr HKCU "Software\Classes\hikibibox" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\hikibibox\shell\open\command" "" '$\"$INSTDIR\hikibibox.exe$\" $\"%1$\"'
  CreateShortcut "$DESKTOP\HiKibi Box PC 07.lnk" "$INSTDIR\hikibibox.exe"
  CreateShortcut "$SMPROGRAMS\HiKibi Box PC 07.lnk" "$INSTDIR\hikibibox.exe"
SectionEnd
