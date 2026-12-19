from pathlib import Path
from secrets import token_hex
env = Path(__file__).resolve().with_name(".env")
if not env.exists():
    with env.open("x") as f:
        f.write(f"DB_PASSWORD={token_hex(24)}\nDEMO_PASSWORD={token_hex(10)}\n")
print("Local password is in .env under DEMO_PASSWORD. Keep this file private.")
if not any(line.startswith("SERVICE_KEY=") for line in env.read_text().splitlines()):
    with env.open("a") as f:
        f.write(f"\nSERVICE_KEY={token_hex(32)}\n")
