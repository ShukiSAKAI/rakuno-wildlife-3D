@echo off
chcp 65001 >nul
rem 手元の確認用ページを、同じ Wi-Fi のスマホからも開けるようにして起動する（開発者モード）。
rem 同じ Wi-Fi のだれでも開けるので、自宅など信頼できる Wi-Fi でだけ使う。大学などの共用の Wi-Fi では preview.cmd を使う
cd /d "%~dp0"
node scripts\preview.mjs --lan
pause
