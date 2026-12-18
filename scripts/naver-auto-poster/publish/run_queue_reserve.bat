@echo off
rem Task Scheduler entry: fetch new post packages from blog-queue branch and reserve-publish them.
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
python run_queue.py --fetch --reserve %* >> run_queue.out.txt 2>&1
