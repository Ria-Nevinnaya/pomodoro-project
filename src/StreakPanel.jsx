
import { useEffect, useMemo, useState } from "react";
import { calculateStreaks } from "./streaks";

function formatLocalDay(date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isSameLocalDay(first, second) {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate() &&
    first.getTimezoneOffset() === second.getTimezoneOffset()
  );
}

function formatDayCount(count) {
  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;

  let word = "дней";

  if (lastTwoDigits < 11 || lastTwoDigits > 14) {
    if (lastDigit === 1) {
      word = "день";
    } else if (lastDigit >= 2 && lastDigit <= 4) {
      word = "дня";
    }
  }

  return `${count} ${word}`;
}

export default function StreakPanel({ history = [] }) {
  const [today, setToday] = useState(() => new Date());

  // Refresh the date when the calendar day changes.
  useEffect(() => {
    function refreshToday() {
      const now = new Date();

      setToday((previous) =>
        isSameLocalDay(previous, now) ? previous : now
      );
    }

    const intervalId = window.setInterval(refreshToday, 60_000);

    document.addEventListener("visibilitychange", refreshToday);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshToday);
    };
  }, []);

  const streakStats = useMemo(
    () => calculateStreaks(history, today),
    [history, today]
  );

  const todayKey = formatLocalDay(today);

  let statusMessage;

  if (streakStats.lastActiveDay === todayKey) {
    statusMessage = "Сегодня уже есть завершённая сессия. Серия засчитана!";
  } else if (streakStats.currentStreak > 0) {
    statusMessage =
      "Вчера была активность. Завершите сессию сегодня, чтобы продолжить серию.";
  } else if (streakStats.activeDays === 0) {
    statusMessage = "Завершите первую сессию, чтобы начать свою серию.";
  } else {
    statusMessage =
      "Серия прервалась. Новую можно начать с сегодняшней сессии.";
  }

  return (
    <section className="panel streak-panel" aria-labelledby="streak-title">
      <div className="panel-heading streak-heading">
        <div>
          <p className="eyebrow">РЕГУЛЯРНОСТЬ</p>
          <h2 id="streak-title">Серия занятий</h2>
        </div>
      </div>

      <div className="streak-current">
        <span className="streak-current-number">
          {streakStats.currentStreak}
        </span>

        <div className="streak-current-copy">
          <strong>{formatDayCount(streakStats.currentStreak)}</strong>
          <p>Текущая серия подряд</p>
        </div>
      </div>

      <div className="streak-stats">
        <div className="streak-stat">
          <span>Лучшая серия</span>
          <strong>{formatDayCount(streakStats.longestStreak)}</strong>
        </div>

        <div className="streak-stat">
          <span>Активных дней</span>
          <strong>{streakStats.activeDays}</strong>
        </div>
      </div>

      <p className="streak-note">{statusMessage}</p>
    </section>
  );
}
