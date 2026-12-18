@echo off
cd /d "%~dp0"
if exist "dist\JapanMapExplorer\JapanMapExplorer.exe" (
    start "" "dist\JapanMapExplorer\JapanMapExplorer.exe"
) else (
    start "" pythonw main.py
)
