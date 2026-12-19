@echo off
cd /d "%~dp0"
python setup.py || exit /b 1
if not exist evidence mkdir evidence
docker compose up -d --build --wait || exit /b 1
docker compose ps > evidence\containers.txt
type evidence\containers.txt
docker compose exec -T api npm test > evidence\local-tests.txt 2>&1
if errorlevel 1 (
 type evidence\local-tests.txt
 exit /b 1
)
type evidence\local-tests.txt
curl.exe -fsS http://localhost:3400/api/v1/health || exit /b 1
echo.
echo Ready at http://localhost:3400
