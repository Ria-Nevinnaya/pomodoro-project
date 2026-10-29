
import { useEffect, useState } from "react";
import "./index.css";

const SESSION_SECONDS = 25 * 60;
const tomatoes = [
  "/pomi1.png",
  "/pomi2.png",
  "/pomi3.png",
  "/pomi4.png",
  "/pomi5.png",
];

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`;
}

function TomatoRipeness({ progress = 0 }) {
  const p = Math.max(0, Math.min(1, progress));

  const position = p * (tomatoes.length - 1);

  const stage = Math.min(
    Math.floor(position),
    tomatoes.length - 2
  );

  const blend = position - stage;

  return (
    <div className="tomato-sprite">
      <img
        className="tomato-sprite-image"
        src={tomatoes[stage]}
        alt={`спелость помидора ${Math.round(p * 100)}%`}
        draggable="false"
      />
      <img
        key={`overlay-${stage}`}
        className="tomato-sprite-image tomato-sprite-overlay"
        src={tomatoes[stage + 1]}
        alt=""
        aria-hidden="true"
        draggable="false"
        style={{ opacity: blend }}
      />
    </div>
  );
}
export default function App() {
  const [duration, setDuration] = useState(SESSION_SECONDS);
  const [remaining, setRemaining] = useState(SESSION_SECONDS);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;

    const deadline = Date.now() + remaining * 1000;

    const interval = setInterval(() => {
      const next = Math.max(
        0,
        Math.ceil((deadline - Date.now()) / 1000)
      );

      setRemaining(next);

      if (next === 0) {
        setRunning(false);
      }
    }, 200);

    return () => clearInterval(interval);
  }, [running, duration]);

  const progress = (duration - remaining) / duration;
  const ripeness = Math.round(progress * 100);

  function resetTimer() {
    setRunning(false);
    setRemaining(duration);
  }

  function changeDuration(minutes) {
    const seconds = minutes * 60;

    setRunning(false);
    setDuration(seconds);
    setRemaining(seconds);
  }

  return (
    <main className="app">
      <header>
        <p className="eyebrow">
          МЕСТО КАЧЕСТВЕННОЙ ПОДГОТОВКИ
        </p>

        <h1>POMI</h1>
      </header>

      <section className="timer-card">
        <p className="eyebrow">ИНФОРМАТИКА</p>

        <TomatoRipeness progress={progress} />

        <p className="ripeness">{ripeness}% спелость</p>

        <div className="time">{formatTime(remaining)}</div>

        <div className="duration-options">
          {[1, 15, 25, 30, 45].map((minutes) => (
            <button
              key={minutes}
              onClick={() => changeDuration(minutes)}
              disabled={running}
              className={
                duration === minutes * 60 ? "selected" : ""
              }
            >
              {minutes} мин
            </button>
          ))}
        </div>

        <div className="controls">
          <button
            className="primary"
            onClick={() => setRunning(!running)}
            disabled={remaining === 0}
          >
            {running ? "Пауза" : "Старт"}
          </button>

          <button onClick={resetTimer}>Сброс</button>
        </div>
      </section>
    </main>
  );
}
