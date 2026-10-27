import { useEffect, useState } from "react";
import "./index.css";

const SESSION_SECONDS = 25 * 60;

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`;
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
        <p className="eyebrow">YOUR FAVORITE PLACE FOR QUALITY PREP</p>
        <h1>POMI</h1>
      </header>

      <section className="timer-card">
        <p className="eyebrow">INFORMATICS</p>

<img
  className="tomato"
  src="/pomi5.png"
  alt={`Your tomato is ${ripeness}% ripe`}
/>

        <p className="ripeness">{ripeness}% ripe</p>

        <div className="time">{formatTime(remaining)}</div>

        <div className="duration-options">
          {[15, 25, 30, 45].map((minutes) => (
            <button
              key={minutes}
              onClick={() => changeDuration(minutes)}
              disabled={running}
              className={
                duration === minutes * 60 ? "selected" : ""
              }
            >
              {minutes} min
            </button>
          ))}
        </div>

        <div className="controls">
          <button
            className="primary"
            onClick={() => setRunning(!running)}
            disabled={remaining === 0}
          >
            {running ? "Pause" : "Start"}
          </button>

          <button onClick={resetTimer}>Reset</button>
        </div>

        <p className="hint">
          Every focused minute brings your tomato closer to ripe.
        </p>
      </section>
    </main>
  );
}
