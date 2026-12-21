@echo off
REM One-click demo: installs packages, starts the system and opens the dashboard at http://localhost:8000
cd /d %~dp0
python -m pip install -q -r requirements.txt
python run.py
pause
