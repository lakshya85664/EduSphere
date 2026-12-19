@echo off
cd /d "%~dp0"
chcp 65001 >nul
python setup.py || exit /b 1
if not exist backups mkdir backups
if not exist evidence mkdir evidence
set "SAVE=backups\before02-%RANDOM%-%RANDOM%.dump"
docker compose exec -T postgres pg_dump -Fc -U edu edu > "%SAVE%" || exit /b 1
docker compose exec -T postgres pg_restore -l < "%SAVE%" >nul || exit /b 1
echo Saved database snapshot at %SAVE%
call start.cmd || exit /b 1
docker compose exec -T analytics python -m pytest -q -p no:cacheprovider > evidence\analytics02.txt 2>&1
if errorlevel 1 (
 type evidence\analytics02.txt
 exit /b 1
)
type evidence\analytics02.txt
docker compose exec -T postgres psql -U edu -d edu -c "select (select count(*) from enrollments) enrollments, (select count(*) from learning_units) lessons, (select count(*) from quiz_versions) quiz_versions;" || exit /b 1
docker compose exec -T redis redis-cli ping || exit /b 1
echo Batch 02 checks complete
