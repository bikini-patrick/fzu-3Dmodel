@echo off
setlocal
cd /d "%~dp0"
echo FZU V8.1 - local preview. Press Ctrl+C to stop.
python -B src\preview.py --walk
if errorlevel 1 pause
