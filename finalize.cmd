@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
call upgrade.cmd || exit /b 1
if not exist evidence mkdir evidence
docker compose ps > evidence\batch03_containers.txt
type evidence\batch03_containers.txt
copy /y evidence\local-tests.txt evidence\batch03_node.txt >nul || exit /b 1
copy /y evidence\analytics02.txt evidence\batch03_python.txt >nul || exit /b 1
docker compose exec -T postgres psql -U edu -d edu -c "select count(*) as courses from courses; select count(*) as enrollments from enrollments; select state,count(*) from delivery_jobs group by state;" > evidence\batch03_integrity.txt || exit /b 1
set "DRILL=edu_restore_%RANDOM%_%RANDOM%"
set "SAVE=backups\final-%RANDOM%-%RANDOM%.dump"
docker compose exec -T postgres pg_dump -Fc -U edu edu > "%SAVE%" || exit /b 1
docker compose exec -T postgres createdb -U edu "%DRILL%" || exit /b 1
docker compose exec -T postgres pg_restore --exit-on-error -U edu -d "%DRILL%" < "%SAVE%"
if errorlevel 1 (
 echo Restore check failed. Temporary database retained for inspection: %DRILL%
 exit /b 1
)
docker compose exec -T postgres psql -U edu -d "%DRILL%" -c "select count(*) courses from courses; select count(*) enrollments from enrollments; select count(*) versions from quiz_versions;" > evidence\batch03_restore.txt || exit /b 1
docker compose exec -T postgres dropdb -U edu "%DRILL%" || exit /b 1
type evidence\batch03_restore.txt
docker compose exec -T analytics python -m pytest -q -k mock_outage -p no:cacheprovider > evidence\batch03_incident.txt || exit /b 1
type evidence\batch03_incident.txt
docker compose logs --tail 20 worker > evidence\batch03_worker.txt
echo.
echo BATCH 03 VERIFIED - local checks. Public HTTPS and GitHub checks remain.
endlocal
