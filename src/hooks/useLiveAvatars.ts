import { useQueries } from "@tanstack/react-query";
import { getUser } from "../api/sleeper";
import type { SleeperUser } from "../api/types";
import { readCache, writeCache } from "../lib/persistentCache";

/**
 * Profile pictures change rarely, so a fetched one is reused for an hour —
 * also across page loads, via localStorage — instead of re-requesting all
 * 12+ /user/{id} endpoints on every visit.
 */
const ONE_HOUR_MS = 60 * 60 * 1000;

function avatarCacheKey(userId: string) {
  return `userAvatar:v1:${userId}`;
}

/**
 * Sleeper's /league/{id}/users endpoint returns each member's `avatar` as a
 * STALE snapshot, frozen roughly when they joined the league — it does NOT
 * update when a manager later changes their profile picture. The live
 * account avatar lives on the per-user /user/{id} endpoint (what the Sleeper
 * app itself renders).
 *
 * This fetches that live hash for every member, since the account avatar is
 * what we render everywhere (we intentionally ignore the league team picture,
 * which Sleeper propagates too slowly). Returns a Map of user_id -> fresh
 * avatar hash; entries only appear once their /user/{id} fetch has resolved,
 * so callers fall back to the stale value until then (progressive refresh, no
 * blocking).
 */
export function useLiveUserAvatars(users: SleeperUser[] | undefined): Map<string, string | null> {
  const ids = (users ?? []).map((u) => u.user_id);

  const queries = useQueries({
    queries: ids.map((id) => {
      const cached = readCache<SleeperUser>(avatarCacheKey(id));
      return {
        queryKey: ["user", id],
        queryFn: async () => {
          const user = await getUser(id);
          // Only the avatar is read from this response; store just that.
          writeCache(avatarCacheKey(id), { user_id: user.user_id, avatar: user.avatar } as SleeperUser);
          return user;
        },
        staleTime: ONE_HOUR_MS,
        enabled: Boolean(id),
        initialData: cached?.data,
        initialDataUpdatedAt: cached?.timestamp,
      };
    }),
  });

  const avatarById = new Map<string, string | null>();
  queries.forEach((query, i) => {
    if (query.data) avatarById.set(ids[i], query.data.avatar ?? null);
  });
  return avatarById;
}
