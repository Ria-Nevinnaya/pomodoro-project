
function isValidDayKey(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);

  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function formatLocalDay(date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getSessionDay(session) {
  if (!session || typeof session !== "object") {
    return null;
  }

  // Prefer the locally stored date.
  if (isValidDayKey(session.localDay)) {
    return session.localDay;
  }

  // Support sessions created before localDay was introduced.
  if (typeof session.completedAt === "string") {
    const date = new Date(session.completedAt);

    if (!Number.isNaN(date.getTime())) {
      return formatLocalDay(date);
    }
  }

  return null;
}

function getPreviousDay(day) {
  const [year, month, date] = day.split("-").map(Number);

  const previous = new Date(0);
  previous.setUTCHours(0, 0, 0, 0);
  previous.setUTCFullYear(year, month - 1, date - 1);

  return [
    String(previous.getUTCFullYear()).padStart(4, "0"),
    String(previous.getUTCMonth() + 1).padStart(2, "0"),
    String(previous.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export function calculateStreaks(history = [], today = new Date()) {
  const safeHistory = Array.isArray(history) ? history : [];

  const validToday =
    today instanceof Date && !Number.isNaN(today.getTime())
      ? today
      : new Date();

  const todayKey = formatLocalDay(validToday);
  const yesterdayKey = getPreviousDay(todayKey);

  // One active day counts once, regardless of session count.
  // Future dates are excluded.
  const activeDays = new Set(
    safeHistory
      .map(getSessionDay)
      .filter((day) => day !== null && day <= todayKey)
  );

  const sortedDays = [...activeDays].sort();

  // Calculate the longest historical streak.
  let longestStreak = 0;
  let currentRun = 0;
  let previousDay = null;

  for (const day of sortedDays) {
    if (
      previousDay !== null &&
      getPreviousDay(day) === previousDay
    ) {
      currentRun++;
    } else {
      currentRun = 1;
    }

    longestStreak = Math.max(longestStreak, currentRun);
    previousDay = day;
  }

  // Yesterday's activity still counts as an ongoing streak today.
  const lastActiveDay =
    sortedDays.length > 0
      ? sortedDays[sortedDays.length - 1]
      : null;

  let currentStreak = 0;

  if (
    lastActiveDay === todayKey ||
    lastActiveDay === yesterdayKey
  ) {
    let expectedDay = lastActiveDay;

    while (activeDays.has(expectedDay)) {
      currentStreak++;
      expectedDay = getPreviousDay(expectedDay);
    }
  }

  return {
    currentStreak,
    longestStreak,
    activeDays: activeDays.size,
    lastActiveDay,
  };
}
