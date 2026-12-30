export function formatNumber(value: number, decimals = 2): string {
  return value.toLocaleString("de-DE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** "2 Yards" for 0.20 — a rushing or receiving yard is worth 0.1. Null when it doesn't come out even or isn't tiny. */
export function marginInYards(margin: number): string | null {
  const yards = Math.round(margin * 10);
  if (yards < 1 || yards > 5 || Math.abs(margin * 10 - yards) > 0.001) return null;
  return ["Ein Yard", "Zwei Yards", "Drei Yards", "Vier Yards", "Fünf Yards"][yards - 1];
}
