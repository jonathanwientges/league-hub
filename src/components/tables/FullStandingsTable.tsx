import { useState } from "react";
import { Link } from "react-router-dom";
import type { H2hMap, Team } from "../../domain/types";
import { rankByRecord } from "../../domain/standings";
import { LEAGUE_CONFIG } from "../../config/league";
import { Avatar } from "../common/Avatar";
import styles from "./FullStandingsTable.module.css";

interface FullStandingsTableProps {
  teams: Team[];
  h2hMap: H2hMap;
  /** False while Potential Points are still loading: PP/Eff% show a dash. */
  potentialPointsReady?: boolean;
}

type SortKey = "team" | "division" | "record" | "pointsFor" | "pointsAgainst" | "potentialPoints" | "efficiency";

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "team", label: "Team" },
  { key: "division", label: "Div", numeric: true },
  { key: "record", label: "W-L-T", numeric: true },
  { key: "pointsFor", label: "PF", numeric: true },
  { key: "pointsAgainst", label: "PA", numeric: true },
  { key: "potentialPoints", label: "PP", numeric: true },
  { key: "efficiency", label: "Eff%", numeric: true },
];

/** Sort values for every column except "record", which instead uses
 * rankByRecord directly so it applies the league's cross-division
 * tiebreakers rather than a plain win% comparison (see FullStandingsTable). */
function sortValue(team: Team, key: Exclude<SortKey, "record">): number | string {
  switch (key) {
    case "team":
      return team.teamName.toLowerCase();
    case "division":
      return team.division;
    case "pointsFor":
      return team.pointsFor;
    case "pointsAgainst":
      return team.pointsAgainst;
    case "potentialPoints":
      return team.potentialPointsTotal;
    case "efficiency":
      return team.potentialPointsTotal > 0 ? team.pointsFor / team.potentialPointsTotal : 0;
  }
}

export function FullStandingsTable({ teams, h2hMap, potentialPointsReady = true }: FullStandingsTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("record");
  const [descending, setDescending] = useState(true);

  // "record" needs the league's actual tiebreak rules rather than a plain
  // win% comparison, otherwise teams tied on win% just fall back to array
  // order. This table mixes all divisions, so it uses the cross-division
  // order (points for, then h2h) — the same one playoff seeding uses.
  let sorted: Team[];
  if (sortKey === "record") {
    const ranked = rankByRecord(teams, h2hMap, LEAGUE_CONFIG.tiebreakers.crossDivision);
    sorted = descending ? ranked : [...ranked].reverse();
  } else {
    sorted = [...teams].sort((a, b) => {
      const va = sortValue(a, sortKey);
      const vb = sortValue(b, sortKey);
      const cmp = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
      return descending ? -cmp : cmp;
    });
  }

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setDescending((d) => !d);
    } else {
      setSortKey(key);
      setDescending(true);
    }
  }

  return (
    <table className={styles.table}>
      <thead>
        <tr>
          {COLUMNS.map((col) => (
            <th key={col.key} className={col.numeric ? styles.numeric : undefined}>
              <button
                type="button"
                className={styles.sortButton}
                onClick={() => handleSort(col.key)}
                aria-sort={sortKey === col.key ? (descending ? "descending" : "ascending") : "none"}
              >
                {col.label}
                {sortKey === col.key ? (descending ? " ↓" : " ↑") : ""}
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted.map((team) => {
          const effPct = team.potentialPointsTotal > 0 ? Math.round((team.pointsFor / team.potentialPointsTotal) * 100) : 0;
          return (
            <tr key={team.rosterId}>
              <td>
                <Link to={`/team/${team.rosterId}`} className={styles.teamCell} title={team.teamName}>
                  <Avatar url={team.avatarUrl} name={team.teamName} size={32} />
                  <span className="sr-only">{team.teamName}</span>
                </Link>
              </td>
              <td className={styles.numeric}>{team.division}</td>
              <td className={`${styles.numeric} tabular-nums`}>
                {team.wins}-{team.losses}-{team.ties}
              </td>
              <td className={`${styles.numeric} tabular-nums`}>{team.pointsFor.toFixed(1)}</td>
              <td className={`${styles.numeric} tabular-nums`}>{team.pointsAgainst.toFixed(1)}</td>
              <td className={`${styles.numeric} tabular-nums`}>
                {potentialPointsReady ? team.potentialPointsTotal.toFixed(1) : "–"}
              </td>
              <td className={`${styles.numeric} tabular-nums`}>{potentialPointsReady ? `${effPct}%` : "–"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
