@echo off
chcp 65001 >nul
rem 手元の確認用ページを開く（開発者モード）。止めるときは、この黒い窓を閉じる
cd /d "%~dp0"
node scripts\preview.mjs
pause
