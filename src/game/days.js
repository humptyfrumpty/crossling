// Which day's puzzle is open. One word a day: it opens at midnight on the player's own clock.

export function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// The newest puzzle dated today or earlier, never a later one while there is something to play.
// Before the first puzzle's date, the first one opens.
export function pickToday(dates, today = localDate()) {
  return dates.filter((d) => d <= today).at(-1) ?? dates[0];
}
