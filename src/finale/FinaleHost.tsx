import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FINALE_PARAM } from "./config";
import type { FinaleData } from "./finaleData";
import { hasSeenFinale, markFinaleSeen } from "./seen";
import { useFinaleData, useFinaleReady } from "./useFinale";

const SeasonFinale = lazy(() => import("./SeasonFinale"));

/**
 * Opens the season finale: once by itself per device, and any time via
 * `?finale=1` (home page card, push notification). Loads nothing at all
 * unless it is about to be shown.
 */
export function FinaleHost() {
  const ready = useFinaleReady();
  const [params, setParams] = useSearchParams();
  const requested = params.has(FINALE_PARAM);
  const [autoOpen, setAutoOpen] = useState(() => !hasSeenFinale());

  const close = useCallback(() => {
    setAutoOpen(false);
    setParams(
      (prev) => {
        prev.delete(FINALE_PARAM);
        return prev;
      },
      { replace: true }
    );
  }, [setParams]);

  if (!ready || (!requested && !autoOpen)) return null;
  return <FinaleLoader onClose={close} />;
}

function FinaleLoader({ onClose }: { onClose: () => void }) {
  const live = useFinaleData();
  // Freeze what the story opened with: a background refetch must not restart or change it midway.
  const [data, setData] = useState<FinaleData | null>(null);
  if (!data && live) setData(live);

  useEffect(() => {
    if (data) markFinaleSeen();
  }, [data]);

  if (!data) return null;
  return (
    <Suspense fallback={null}>
      <SeasonFinale data={data} onClose={onClose} />
    </Suspense>
  );
}
