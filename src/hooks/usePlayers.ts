import { useQuery } from "@tanstack/react-query";
import { getPlayers } from "../api/sleeper";
import type { SleeperPlayer } from "../api/types";

const PLAYERS_CACHE_KEY = "sleeper_players_cache_v2";
/** v1 held Sleeper's full ~15 MB map — removed on load to free the quota. */
const LEGACY_CACHE_KEYS = ["sleeper_players_cache_v1"];
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
/** Written daily by .github/workflows/players-snapshot.yml. */
const SNAPSHOT_URL = "/data/players.json";

type SlimPlayer = Partial<Omit<SleeperPlayer, "player_id">>;

interface PlayersCache {
  timestamp: number;
  data: Record<string, SleeperPlayer>;
}

/**
 * The slim snapshot drops null fields and the redundant player_id (it's the
 * map key); restore both so consumers see the same SleeperPlayer shape as
 * the full Sleeper response.
 */
function expandSlimPlayers(slim: Record<string, SlimPlayer>): Record<string, SleeperPlayer> {
  const players: Record<string, SleeperPlayer> = {};
  for (const [playerId, p] of Object.entries(slim)) {
    players[playerId] = {
      player_id: playerId,
      full_name: p.full_name ?? null,
      position: p.position ?? null,
      fantasy_positions: p.fantasy_positions ?? null,
      team: p.team ?? null,
      injury_status: p.injury_status ?? null,
    };
  }
  return players;
}

async function fetchPlayers(): Promise<Record<string, SleeperPlayer>> {
  try {
    const res = await fetch(SNAPSHOT_URL);
    // The SPA rewrite would answer a missing file with index.html, so check
    // the content type rather than trusting res.ok alone.
    if (res.ok && (res.headers.get("content-type") ?? "").includes("json")) {
      return expandSlimPlayers((await res.json()) as Record<string, SlimPlayer>);
    }
  } catch {
    // fall through to Sleeper
  }
  // Same slimming as the snapshot, so the fallback still fits localStorage.
  return expandSlimPlayers(await getPlayers());
}

// Read localStorage once per page load, not on every render of every
// component that uses the hook.
let cacheReadDone = false;
let cachedPlayers: PlayersCache | null = null;

function readPlayersCache(): PlayersCache | null {
  if (cacheReadDone) return cachedPlayers;
  cacheReadDone = true;
  try {
    for (const key of LEGACY_CACHE_KEYS) localStorage.removeItem(key);
    const raw = localStorage.getItem(PLAYERS_CACHE_KEY);
    cachedPlayers = raw ? (JSON.parse(raw) as PlayersCache) : null;
  } catch {
    cachedPlayers = null;
  }
  return cachedPlayers;
}

function writePlayersCache(data: Record<string, SleeperPlayer>) {
  try {
    const cache: PlayersCache = { timestamp: Date.now(), data };
    localStorage.setItem(PLAYERS_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // localStorage unavailable or full — the in-memory query cache still works.
  }
}

/**
 * Player metadata (names, positions, NFL team, injury status). Loaded from a
 * small daily snapshot on our own site (~1 MB, vs ~15 MB from Sleeper), with
 * Sleeper's /players/nfl as a fallback, and persisted to localStorage so a
 * repeat visit within 24 hours needs no request at all.
 */
export function usePlayers() {
  const cached = readPlayersCache();

  return useQuery({
    queryKey: ["players"],
    queryFn: async () => {
      const data = await fetchPlayers();
      writePlayersCache(data);
      return data;
    },
    staleTime: TWENTY_FOUR_HOURS_MS,
    gcTime: Infinity,
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.timestamp,
  });
}
