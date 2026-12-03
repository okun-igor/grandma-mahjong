/** Win counts for the win screen. `wins` is the time of every win, oldest first. */
export interface WinStats {
  firstToday: boolean;
  week: number;
  total: number;
}

export function winStats(wins: readonly number[], now = Date.now()): WinStats {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  // The week starts on Monday.
  const week = new Date(day);
  week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
  return {
    firstToday: wins.filter((t) => t >= day.getTime()).length === 1,
    week: wins.filter((t) => t >= week.getTime()).length,
    total: wins.length,
  };
}
