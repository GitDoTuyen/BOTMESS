@echo off
cd /d D:\Autobot247
pm2 start ecosystem.config.js
pm2 save
echo.
echo [OK] Bot da chay nen. Khong can giu man hinh!
echo [OK] Bot se tu dong chay lai khi Windows khoi dong.
echo.
echo De xem log: pm2 logs autobot247
echo De xem trang thai: pm2 status
echo De dung bot: pm2 stop autobot247
pause
