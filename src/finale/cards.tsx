import type { CSSProperties, ReactNode } from "react";
import clsx from "clsx";
import type { Team } from "../domain/types";
import { Confetti } from "./Confetti";
import { CountUp } from "./CountUp";
import { FitText } from "./FitText";
import type { FinaleData, FinaleMediaWinner, Finalist } from "./finaleData";
import { formatNumber, marginInYards } from "./format";
import { CrownIcon, JewelCrown, MicTrophy } from "./icons";
import styles from "./SeasonFinale.module.css";

export interface CardContext {
  data: FinaleData;
  active: boolean;
  animate: boolean;
  /** Champion card only: whether it has been turned over. */
  opened: boolean;
  onOpen: () => void;
  onReplay: () => void;
  onClose: () => void;
}

export interface FinaleCard {
  id: string;
  className: string;
  /** Colour of the progress bars and the close button on this card. */
  foreground: string;
  /** Reading time before it moves on; null = waits for the viewer. */
  durationMs: number | null;
  render: (ctx: CardContext) => ReactNode;
}

const NAVY = "#0b1220";
const LIGHT = "#eaf0fa";

const delay = (seconds: number) => ({ "--d": `${seconds}s` }) as CSSProperties;

function Face({ team, className }: { team: Team; className?: string }) {
  if (!team.avatarUrl) {
    return (
      <span className={clsx(styles.face, styles.initial, className)} aria-hidden="true">
        {team.teamName.trim().charAt(0).toUpperCase()}
      </span>
    );
  }
  return <img className={clsx(styles.face, className)} src={team.avatarUrl} alt="" draggable={false} />;
}

function OpeningCard({ data }: CardContext) {
  return (
    <>
      <div className={clsx(styles.beam, styles.beamLeft)} />
      <div className={clsx(styles.beam, styles.beamRight)} />
      <div className={styles.turf} />
      <FitText text={data.season} share={0.96} stretch={88} className={styles.year} />
      <div className={styles.foot}>
        <h2 className={clsx(styles.headline, styles.rise)} style={delay(0.9)}>
          Das war unsere Saison.
        </h2>
        <p className={clsx(styles.text, styles.rise)} style={delay(1.1)}>
          {data.teamCount} Teams, {data.weekCount} Wochen, ein Champion.
        </p>
      </div>
    </>
  );
}

const STEPS = Array.from({ length: 30 }, (_, i) => 14 + Math.abs(Math.sin(i * 2.3)) * 22 + i * i * 0.055);

function HighScoreCard({ data, active, animate }: CardContext) {
  const { team, points, week } = data.highScore;
  return (
    <>
      <div className={styles.steps} aria-hidden="true">
        {STEPS.map((height, i) => (
          <i key={i} style={{ height: `${height}%`, "--i": i } as CSSProperties} />
        ))}
      </div>
      <h2 className={clsx(styles.headline, styles.lead, styles.rise)}>Mehr Punkte holte niemand in einer Woche.</h2>
      <div className={styles.recordFoot}>
        <FitText text={formatNumber(points)} share={0.9} stretch={75} className={styles.bigNumber}>
          <CountUp value={points} decimals={2} active={active} animate={animate} />
        </FitText>
        <div className={clsx(styles.who, styles.rise)} style={delay(1.5)}>
          <Face team={team} />
          <div>
            <strong>{team.teamName}</strong>
            <span>{week === 1 ? "Gleich in Woche 1" : `In Woche ${week}`}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function ClosestGameCard({ game }: { game: NonNullable<FinaleData["closestGame"]> }) {
  const yards = marginInYards(game.margin);
  return (
    <>
      <h2 className={clsx(styles.headline, styles.lead, styles.rise)}>Und enger wurde es nie.</h2>
      <div className={styles.gap}>
        <div className={clsx(styles.gapRow, styles.gapTop)}>
          <Face team={game.winner} />
          <div>
            <strong>{game.winner.teamName}</strong>
            <em>{formatNumber(game.winnerPoints)}</em>
          </div>
        </div>
        <div className={clsx(styles.gapRow, styles.gapBottom)}>
          <Face team={game.loser} />
          <div>
            <strong>{game.loser.teamName}</strong>
            <em>{formatNumber(game.loserPoints)}</em>
          </div>
        </div>
        <FitText text={formatNumber(game.margin)} share={0.6} stretch={75} className={styles.gapNumber} />
      </div>
      <p className={clsx(styles.text, styles.rise)} style={delay(1.9)}>
        Punkte Unterschied in Woche {game.week}.{yards && ` ${yards}, mehr war es nicht.`}
      </p>
    </>
  );
}

const LONG_QUOTE = 70;

function PressCard({ media, season, active, animate }: { media: FinaleMediaWinner; season: string; active: boolean; animate: boolean }) {
  const long = (media.quote?.length ?? 0) > LONG_QUOTE;
  return (
    <div className={clsx(styles.paper, long && styles.paperLong)}>
      <p className={styles.masthead}>Der Pressespiegel</p>
      <div className={styles.paperMeta}>
        <span>Sonderausgabe</span>
        <span>Saison {season}</span>
      </div>
      <h2>{media.team.teamName} holt das Goldene Mikrofon</h2>
      <div className={styles.photo}>
        <Face team={media.team} />
        <MicTrophy className={styles.mic} />
      </div>
      <div className={styles.columns}>
        <div>
          <b>
            <CountUp value={media.totalLikes} decimals={0} active={active} animate={animate} />
          </b>
          <small>Applaus</small>
        </div>
        <div>
          <b>
            <CountUp value={media.quoteWins} decimals={0} active={active} animate={animate} />
          </b>
          <small>{media.quoteWins === 1 ? "Zitat" : "Zitate"} der Woche</small>
        </div>
        {media.quote && <q>{media.quote}</q>}
      </div>
    </div>
  );
}

function pathText(finalist: Finalist): string | null {
  const names = finalist.wins.map((w) => w.opponent.teamName);
  return names.length > 0 ? `Schlug ${names.join(" und ")}` : null;
}

function FinalCard({ data }: CardContext) {
  const [top, bottom] = data.finalists;
  return (
    <>
      <h2 className="sr-only">Das Finale</h2>
      <div className={clsx(styles.half, styles.halfTop)}>
        <Face team={top.team} />
        <FitText text={top.team.teamName} share={0.82} cap={0.2} stretch={90} perWord />
        <p>{pathText(top)}</p>
      </div>
      <div className={clsx(styles.half, styles.halfBottom)}>
        <p>{pathText(bottom)}</p>
        <FitText text={bottom.team.teamName} share={0.82} cap={0.2} stretch={90} perWord />
        <Face team={bottom.team} />
      </div>
      <div className={styles.versus}>Finale</div>
    </>
  );
}

function ChampionCard({ data, opened, onOpen, animate }: CardContext) {
  const { champion, finalScore } = data;
  return (
    <>
      <div className={styles.rays} />
      <div className={styles.flip}>
        <div className={styles.flipInner}>
          <button
            type="button"
            className={clsx(styles.side, styles.sideBack)}
            onClick={onOpen}
            inert={opened}
            aria-label="Karte öffnen und Champion enthüllen"
          >
            <CrownIcon />
          </button>
          <div className={clsx(styles.side, styles.sideFront)} aria-hidden={!opened}>
            <p className={styles.sideTitle}>Champion {data.season}</p>
            <div className={styles.portrait}>
              <JewelCrown className={styles.crown} />
              <Face team={champion.team} />
            </div>
            <h2 className={styles.championName}>
              <FitText text={champion.team.teamName} share={0.64} cap={0.14} stretch={90} perWord />
            </h2>
            <ul className={styles.route}>
              {[...champion.wins, finalScore].map((win, i) => (
                <li key={i}>
                  <span>{win.opponent.teamName}</span>
                  <span>
                    {formatNumber(win.pointsFor)} : {formatNumber(win.pointsAgainst)}
                  </span>
                </li>
              ))}
            </ul>
            <div className={styles.foil} />
          </div>
        </div>
      </div>
      <p className={styles.under} aria-live="polite">
        {opened ? (
          <span key="done" className={styles.underDone}>
            Der Pokal ist vergeben.
            <br />
            Glückwunsch!
          </span>
        ) : (
          <span key="ask">
            Wer hat es geschafft?
            <br />
            Tippe auf die Karte.
          </span>
        )}
      </p>
      {opened && animate && <Confetti delayMs={720} />}
    </>
  );
}

function HallRow({ team, title, top = false, at }: { team: Team; title: string; top?: boolean; at: number }) {
  return (
    <li className={clsx(styles.rise, top && styles.hallTop)} style={delay(at)}>
      <Face team={team} />
      <span>
        <strong>{team.teamName}</strong>
        {title}
      </span>
    </li>
  );
}

function HallCard({ data, onReplay, onClose }: CardContext) {
  return (
    <>
      <h2 className={clsx(styles.headline, styles.rise)} style={delay(0.2)}>
        Hall of Fame {data.season}
      </h2>
      <ul className={styles.hall}>
        <HallRow top team={data.champion.team} title="Champion" at={0.3} />
        <HallRow team={data.runnerUp} title="Vizechampion" at={0.38} />
        {data.media && <HallRow team={data.media.team} title="Goldenes Mikrofon" at={0.46} />}
        <HallRow team={data.highScore.team} title={`Höchster Score: ${formatNumber(data.highScore.points)}`} at={0.54} />
        {data.bestPlayer && (
          <HallRow
            team={data.bestPlayer.team}
            title={`Bester Spieler: ${data.bestPlayer.name}, ${formatNumber(data.bestPlayer.points)}`}
            at={0.62}
          />
        )}
      </ul>
      <div className={clsx(styles.actions, styles.rise)} style={delay(0.8)}>
        <button type="button" data-control className={styles.buttonOutline} onClick={onReplay}>
          Nochmal
        </button>
        <button type="button" data-control className={styles.buttonSolid} onClick={onClose}>
          Zum League Hub
        </button>
      </div>
    </>
  );
}

export const CHAMPION_CARD_ID = "champion";

/** The story, in order. Cards without data (e.g. Media Room unreachable) are left out. */
export function buildCards(data: FinaleData): FinaleCard[] {
  const { closestGame, media } = data;
  const cards: (FinaleCard | null)[] = [
    { id: "opening", className: styles.opening, foreground: LIGHT, durationMs: 5500, render: (c) => <OpeningCard {...c} /> },
    { id: "high", className: styles.high, foreground: NAVY, durationMs: 6500, render: (c) => <HighScoreCard {...c} /> },
    closestGame && {
      id: "close",
      className: styles.closest,
      foreground: NAVY,
      durationMs: 7000,
      render: () => <ClosestGameCard game={closestGame} />,
    },
    media && {
      id: "press",
      className: styles.press,
      foreground: "#ffffff",
      durationMs: 9000 + Math.max(0, (media.quote?.length ?? 0) - LONG_QUOTE) * 30,
      render: (c) => <PressCard media={media} season={data.season} active={c.active} animate={c.animate} />,
    },
    { id: "final", className: styles.final, foreground: LIGHT, durationMs: 6500, render: (c) => <FinalCard {...c} /> },
    {
      id: CHAMPION_CARD_ID,
      className: styles.champion,
      foreground: LIGHT,
      durationMs: 9000,
      render: (c) => <ChampionCard {...c} />,
    },
    { id: "hall", className: styles.hallCard, foreground: NAVY, durationMs: null, render: (c) => <HallCard {...c} /> },
  ];
  return cards.filter((c): c is FinaleCard => c !== null);
}
