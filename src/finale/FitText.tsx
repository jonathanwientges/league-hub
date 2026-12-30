import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import styles from "./SeasonFinale.module.css";

interface FitTextProps {
  /** The final text; each word gets its own line when `perWord` is set. */
  text: string;
  /** Share of the story's width the longest line should fill. */
  share: number;
  /** Upper limit for the font size, as a share of the story's width. */
  cap?: number;
  /** Width axis (font-stretch) the text settles at, in percent. */
  stretch: number;
  perWord?: boolean;
  className?: string;
  /** What to show instead of `text`, e.g. a number still counting up to it. */
  children?: ReactNode;
}

const PROBE_PX = 100;

/** Display type sized so its longest line fills a given share of the story, whatever the team name. */
export function FitText({ text, share, cap = 1, stretch, perWord = false, className, children }: FitTextProps) {
  const root = useRef<HTMLSpanElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<number>();
  const lines = perWord ? text.trim().split(/\s+/) : [text];

  useLayoutEffect(() => {
    const stage = root.current?.closest<HTMLElement>("[data-stage]");
    if (!stage) return;
    let active = true;
    const fit = () => {
      const textWidth = probe.current?.offsetWidth ?? 0;
      if (!active || !textWidth) return;
      setSize(Math.min((stage.clientWidth * share * PROBE_PX) / textWidth, stage.clientWidth * cap));
    };
    fit();
    document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => {
      active = false;
      window.removeEventListener("resize", fit);
    };
  }, [text, share, cap]);

  return (
    <span ref={root} className={clsx(styles.fit, className)} style={{ fontSize: size, fontStretch: `${stretch}%` }}>
      <span ref={probe} className={styles.probe} style={{ fontSize: PROBE_PX, fontStretch: `${stretch}%` }} aria-hidden="true">
        {lines.map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </span>
      {children ?? lines.map((line, i) => <span key={i} className={styles.fitLine}>{line} </span>)}
    </span>
  );
}
