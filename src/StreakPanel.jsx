import { useEffect, useMemo, useRef, useState } from "react";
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

function formatDayUnit(count) {
  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;

  if (lastTwoDigits < 11 || lastTwoDigits > 14) {
    if (lastDigit === 1) return "день подряд";
    if (lastDigit >= 2 && lastDigit <= 4) return "дня подряд";
  }

  return "дней подряд";
}

function formatDayCount(count) {
  return `${count} ${formatDayUnit(count).replace(" подряд", "")}`;
}

export default function StreakPanel({ history = [] }) {
  const [today, setToday] = useState(() => new Date());
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef(null);
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const wasOpenRef = useRef(false);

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
    statusMessage = "Сегодня вы уже завершили сессию. Серия засчитана!";
  } else if (streakStats.currentStreak > 0) {
    statusMessage =
      "Вчера была активность. Завершите сессию сегодня, чтобы продолжить серию.";
  } else if (streakStats.activeDays === 0) {
    statusMessage = "Завершите первую сессию, чтобы начать свою серию.";
  } else {
    statusMessage =
      "Серия прервалась. Новую можно начать с сегодняшней сессии.";
  }

  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) {
        triggerRef.current?.focus();
      }

      wasOpenRef.current = false;
      return undefined;
    }

    wasOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";

    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    function handleDialogKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = dialogRef.current.querySelectorAll(
        'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      );

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="streak-trigger"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={
          "Открыть серию занятий. Текущая серия: " +
          formatDayCount(streakStats.currentStreak)
        }
      >
        <span className="streak-trigger-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M12.8 2.8c.5 2.8-.5 4.5-2 6-1.4 1.4-2.8 2.7-2.8 5.1a5 5 0 0 0 10 0c0-2-1-3.8-2.5-5.4-.1 1.6-.8 2.6-1.9 3.3.1-3.7-.2-6.4-.8-9Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M12.2 13.2c.2 1.3-.2 2-.8 2.7-.4.5-.7 1-.7 1.7a2.1 2.1 0 0 0 4.2 0c0-.8-.4-1.4-1-2.1-.1.7-.4 1-.8 1.2.1-1.4-.3-2.6-.9-3.5Z"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="streak-trigger-copy">
          <strong>{streakStats.currentStreak}</strong>
          <span>{formatDayUnit(streakStats.currentStreak)}</span>
        </span>
      </button>

      {isOpen && (
        <div
          className="streak-dialog-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsOpen(false);
            }
          }}
        >
          <section
            ref={dialogRef}
            className="streak-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="streak-dialog-title"
          >
            <header className="streak-dialog-header">
              <div>
                <p className="eyebrow">РЕГУЛЯРНОСТЬ</p>
                <h2 id="streak-dialog-title">Серия занятий</h2>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                className="streak-close"
                onClick={() => setIsOpen(false)}
                aria-label="Закрыть окно серии"
              >
                ×
              </button>
            </header>

            <div className="streak-hero">
              <span className="streak-hero-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12.8 2.8c.5 2.8-.5 4.5-2 6-1.4 1.4-2.8 2.7-2.8 5.1a5 5 0 0 0 10 0c0-2-1-3.8-2.5-5.4-.1 1.6-.8 2.6-1.9 3.3.1-3.7-.2-6.4-.8-9Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12.2 13.2c.2 1.3-.2 2-.8 2.7-.4.5-.7 1-.7 1.7a2.1 2.1 0 0 0 4.2 0c0-.8-.4-1.4-1-2.1-.1.7-.4 1-.8 1.2.1-1.4-.3-2.6-.9-3.5Z"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>

              <div className="streak-hero-copy">
                <p className="streak-kicker">ТЕКУЩАЯ СЕРИЯ</p>
                <div className="streak-current-value">
                  <strong>{streakStats.currentStreak}</strong>
                  <span>{formatDayUnit(streakStats.currentStreak)}</span>
                </div>
              </div>
            </div>

            <div className="streak-stats">
              <article className="streak-stat">
                <span>Лучшая серия</span>
                <strong>{formatDayCount(streakStats.longestStreak)}</strong>
              </article>

              <article className="streak-stat">
                <span>Активных дней</span>
                <strong>{streakStats.activeDays}</strong>
              </article>
            </div>

            <p className="streak-note">{statusMessage}</p>
          </section>
        </div>
      )}
    </>
  );
}
