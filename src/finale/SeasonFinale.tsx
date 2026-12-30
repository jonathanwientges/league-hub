import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import "@fontsource-variable/archivo/wdth.css";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { CHAMPION_CARD_ID, buildCards } from "./cards";
import type { FinaleData } from "./finaleData";
import styles from "./SeasonFinale.module.css";

const FLIP_MS = 1360;
const EXIT_MS = 420;
const TAP_MAX_MS = 280;
const SWIPE_MIN_PX = 45;
const PULL_START_PX = 12;
const PULL_CLOSE_PX = 150;
/** Left share of the screen that steps back instead of forward. */
const BACK_ZONE = 0.3;

interface Gesture {
  x: number;
  y: number;
  at: number;
  lastY: number;
  lastAt: number;
  velocity: number;
  pulling: boolean;
  /** Started on the sealed champion card: a tap there opens it, wherever it lands. */
  onSeal: boolean;
}

/** Full-screen, tap-through story honouring the season — see config.ts for when it shows. */
export default function SeasonFinale({ data, onClose }: { data: FinaleData; onClose: () => void }) {
  const reduce = useMediaQuery("(prefers-reduced-motion: reduce)");
  const cards = useMemo(() => buildCards(data), [data]);
  const [{ index, previous }, setPosition] = useState<{ index: number; previous: number | null }>({
    index: 0,
    previous: null,
  });
  const [opened, setOpened] = useState(false);
  const [settled, setSettled] = useState(false);
  const [paused, setPaused] = useState(false);
  const [closing, setClosing] = useState(false);

  const stage = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);

  const card = cards[index];
  const sealed = card.id === CHAMPION_CARD_ID && !opened;

  const go = useCallback(
    (target: number) => {
      const next = Math.max(0, Math.min(cards.length - 1, target));
      if (next === index) return;
      setPosition({ index: next, previous: index });
      setOpened(false);
      setSettled(false);
    },
    [cards.length, index]
  );

  const open = useCallback(() => {
    setOpened(true);
    navigator.vibrate?.(20);
  }, []);

  const next = useCallback(() => (sealed ? open() : go(index + 1)), [sealed, open, go, index]);
  const close = useCallback(() => setClosing(true), []);

  useEffect(() => {
    if (!closing) return;
    const id = setTimeout(onClose, EXIT_MS);
    return () => clearTimeout(id);
  }, [closing, onClose]);

  useEffect(() => {
    if (!opened) return;
    const id = setTimeout(() => setSettled(true), reduce ? 0 : FLIP_MS);
    return () => clearTimeout(id);
  }, [opened, reduce]);

  // Autoplay. Elapsed time lives in a ref so holding pauses and resumes it.
  const elapsed = useRef(0);
  useEffect(() => {
    elapsed.current = 0;
  }, [index, opened]);
  useEffect(() => {
    const duration = card.durationMs;
    if (duration === null || sealed || paused || closing || reduce) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsed.current += Math.min(100, now - last);
      last = now;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, elapsed.current / duration)})`;
      if (elapsed.current >= duration) go(index + 1);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [card, sealed, paused, closing, reduce, go, index]);

  // Modal behaviour: take focus, lock the page behind, give both back on close.
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    const root = document.getElementById("root");
    document.body.style.overflow = "hidden";
    if (root) root.inert = true;
    stage.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      if (root) root.inert = false;
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, go, index, close]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("[data-control]")) return;
    const now = performance.now();
    gesture.current = {
      x: e.clientX,
      y: e.clientY,
      at: now,
      lastY: e.clientY,
      lastAt: now,
      velocity: 0,
      pulling: false,
      onSeal: sealed && (e.target as HTMLElement).closest("button") !== null,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setPaused(true);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (!reduce && card.id === CHAMPION_CARD_ID) {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty("--ry", `${x * 16}deg`);
      el.style.setProperty("--rx", `${-y * 12}deg`);
      el.style.setProperty("--fx", `${50 + x * 70}%`);
      el.style.setProperty("--fy", `${50 + y * 70}%`);
    }
    const g = gesture.current;
    if (!g) return;
    const now = performance.now();
    const dy = e.clientY - g.y;
    g.velocity = (e.clientY - g.lastY) / Math.max(1, now - g.lastAt);
    g.lastY = e.clientY;
    g.lastAt = now;
    if (!g.pulling && dy > PULL_START_PX && dy > Math.abs(e.clientX - g.x)) g.pulling = true;
    if (g.pulling) {
      const pull = Math.max(0, dy);
      el.style.transition = "none";
      el.style.transform = `translateY(${pull}px) scale(${1 - pull / 4000})`;
    }
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    setPaused(false);
    const el = e.currentTarget;
    el.style.transition = "";
    if (g.pulling) {
      const projected = Math.max(0, e.clientY - g.y) + g.velocity * 180;
      el.style.transform = "";
      if (e.type === "pointerup" && projected > PULL_CLOSE_PX && g.velocity > -0.1) close();
      return;
    }
    if (e.type !== "pointerup") return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > SWIPE_MIN_PX) {
      if (dx < 0) next();
      else go(index - 1);
      return;
    }
    if (performance.now() - g.at > TAP_MAX_MS) return;
    const r = el.getBoundingClientRect();
    if (!g.onSeal && (e.clientX - r.left) / r.width < BACK_ZONE) go(index - 1);
    else next();
  };

  return createPortal(
    <div className={clsx(styles.backdrop, closing && styles.closing)}>
      <div
        ref={stage}
        data-stage
        className={clsx(styles.stage, paused && styles.paused)}
        style={{ "--fg": card.foreground } as CSSProperties}
        role="dialog"
        aria-modal="true"
        aria-label={`Saisonfinale ${data.season}`}
        tabIndex={-1}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div className={styles.bars} aria-hidden="true">
          {cards.map((c, i) => (
            <i key={c.id}>
              <b
                key={i === index ? `now-${opened}` : "rest"}
                ref={i === index ? bar : undefined}
                style={{ transform: `scaleX(${i < index || (i === index && c.durationMs === null) ? 1 : 0})` }}
              />
            </i>
          ))}
        </div>
        <button type="button" data-control className={styles.close} onClick={close} aria-label="Schließen">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M3 3l14 14M17 3L3 17" />
          </svg>
        </button>

        {cards.map((c, i) => {
          const active = i === index;
          if (!active && i !== previous) return null;
          const isOpened = active && opened;
          return (
            <section
              key={c.id}
              className={clsx(
                styles.card,
                c.className,
                active && styles.on,
                active && previous !== null && previous > index && styles.fromAbove,
                isOpened && styles.opened,
                isOpened && settled && styles.settled
              )}
              inert={!active}
            >
              {c.render({
                data,
                active,
                animate: !reduce,
                opened: isOpened,
                onOpen: open,
                onReplay: () => go(0),
                onClose: close,
              })}
            </section>
          );
        })}
      </div>
    </div>,
    document.body
  );
}
