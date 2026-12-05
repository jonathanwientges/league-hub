"""Reduce Sleeper's full /players/nfl map (~15 MB) to the fields the app reads.

Usage: curl -s https://api.sleeper.app/v1/players/nfl | python3 scripts/slim-players.py public/data/players.json

Keeps EVERY player (historic matchups reference retired players, whose
position the Potential Points solver still needs) but only these fields,
dropping null/empty values. src/hooks/usePlayers.ts reads the result from
/data/players.json and falls back to Sleeper if it's missing.
"""
import json
import sys

# The fields the app reads (Team page + Media Room names, Potential Points
# positions, Media Room NFL team / injury checks). player_id is the map key,
# so usePlayers.ts restores it client-side instead of storing it twice.
FIELDS = (
    "full_name",
    "position",
    "fantasy_positions",
    "team",
    "injury_status",
)

players = json.load(sys.stdin)
slim = {}
for player_id, player in players.items():
    entry = {}
    for field in FIELDS:
        value = player.get(field)
        if value not in (None, "", []):
            entry[field] = value
    slim[player_id] = entry

if len(slim) < 1000:
    sys.exit(f"Refusing to write: only {len(slim)} players (Sleeper error?)")

with open(sys.argv[1], "w") as f:
    json.dump(slim, f, separators=(",", ":"), sort_keys=True)
print(f"wrote {len(slim)} players to {sys.argv[1]}")
