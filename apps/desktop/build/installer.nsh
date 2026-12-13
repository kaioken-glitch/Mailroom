; build/installer.nsh - extra NSIS for electron-builder (nsis.include)

!macro customHeader
  BrandingText "Mailroom"

  ; Welcome page
  !ifdef MUI_WELCOMEPAGE_TITLE
    !undef MUI_WELCOMEPAGE_TITLE
  !endif
  !define MUI_WELCOMEPAGE_TITLE "Welcome to Mailroom"
  !ifdef MUI_WELCOMEPAGE_TEXT
    !undef MUI_WELCOMEPAGE_TEXT
  !endif
  !define MUI_WELCOMEPAGE_TEXT "Mailroom puts your support tickets, order updates and company emails in one clean inbox.$\r$\n$\r$\nThis wizard will install Mailroom on your computer. Click Next to continue."

  ; License page: you must tick the box to continue
  !ifdef MUI_LICENSEPAGE_CHECKBOX
    !undef MUI_LICENSEPAGE_CHECKBOX
  !endif
  !define MUI_LICENSEPAGE_CHECKBOX
  !ifdef MUI_LICENSEPAGE_CHECKBOX_TEXT
    !undef MUI_LICENSEPAGE_CHECKBOX_TEXT
  !endif
  !define MUI_LICENSEPAGE_CHECKBOX_TEXT "I have read and accept the License Agreement and Terms of Service"
  !ifdef MUI_LICENSEPAGE_TEXT_TOP
    !undef MUI_LICENSEPAGE_TEXT_TOP
  !endif
  !define MUI_LICENSEPAGE_TEXT_TOP "Please review the License Agreement and Terms of Service. Scroll down to read it all."

  ; Finish page
  !ifdef MUI_FINISHPAGE_TITLE
    !undef MUI_FINISHPAGE_TITLE
  !endif
  !define MUI_FINISHPAGE_TITLE "Mailroom is installed"
!macroend

; Runs when the user uninstalls (not when an update replaces the old version).
!macro customUnInstall
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION "Also remove your saved sign-in and settings from this computer?$\r$\n$\r$\nYour Mailroom account and emails are not deleted. You can sign in again any time." /SD IDNO IDNO keepData
      RMDir /r "$APPDATA\${APP_FILENAME}"
    keepData:
  ${endIf}
!macroend
