@echo off
title WealthMind HQ - AI Agent Office Dashboard
cd /d "%~dp0"
echo Starting WealthMind HQ AI Agent Dashboard on http://127.0.0.1:8765 ...
start "" "http://127.0.0.1:8765"
python server.py 8765
pause
