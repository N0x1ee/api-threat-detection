@echo off
REM Run in a second window while start_demo.bat is running. Shows allow vs block through the gateway.
echo Normal request (expect 200):
curl.exe -s -o NUL -w "%%{http_code}\n" -A "Mozilla/5.0" http://localhost:8000/gateway/products
echo SQL injection (expect 403):
curl.exe -s -w "\n" -A "Mozilla/5.0" "http://localhost:8000/gateway/search?q=%%27+OR+1%%3D1--"
echo Path traversal (expect 403):
curl.exe -s -w "\n" -A "Mozilla/5.0" "http://localhost:8000/gateway/files?name=../../../../etc/passwd"
pause
