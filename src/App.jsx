
import { useEffect, useRef, useState } from "react";
import "./index.css";
import { topics } from "./topics";

const SESSION_SECONDS = 25 * 60;
const STORAGE_KEY = "pomi-progress-v1";

const tomatoes = [
  "/pomi1.png",
  "/pomi2.png",
  "/pomi3.png",
  "/pomi4.png",
  "/pomi5.png",
];

const masteryOptions = [
  { value: "new", label: "Не начинал(а) работу с заданием" },
  { value: "learning", label: "В процессе изучения" },
  { value: "mastered", label: "Изучил(а) задание" },
];

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!saved || typeof saved !== "object") {
      return { sessions: {}, mastery: {} };
    }

    return {
      sessions:
        saved.sessions &&
        typeof saved.sessions === "object" &&
        !Array.isArray(saved.sessions)
          ? saved.sessions
          : {},
      mastery:
        saved.mastery &&
        typeof saved.mastery === "object" &&
        !Array.isArray(saved.mastery)
          ? saved.mastery
          : {},
    };
  } catch {
    return { sessions: {}, mastery: {} };
  }
}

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
        alt={`спелость POMI ${Math.round(p * 100)}%`}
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

  const [selectedTopicId, setSelectedTopicId] = useState(
    topics[0].id
  );

  const [progressData, setProgressData] = useState(loadProgress);
  const remainingRef = useRef(SESSION_SECONDS);
  const selectedTopicIdRef = useRef(topics[0].id);

  const selectedTopic = topics.find(
    (topic) => topic.id === selectedTopicId
  );

  const completedSessions =
    progressData.sessions[selectedTopicId] ?? 0;

  const mastery =
    progressData.mastery[selectedTopicId] ?? "new";

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(progressData)
      );
    } catch {
      // The app can still work if browser storage is unavailable.
    }
  }, [progressData]);

  useEffect(() => {
    if (!running) return;

    const deadline = Date.now() + remainingRef.current * 1000;

    const interval = setInterval(() => {
      const next = Math.max(
        0,
        Math.ceil((deadline - Date.now()) / 1000)
      );

      remainingRef.current = next;
      setRemaining(next);

      if (next === 0) {
        clearInterval(interval);
        setRunning(false);
        const finishedTopicId = selectedTopicIdRef.current;

        setProgressData((current) => ({
          ...current,
          sessions: {
            ...current.sessions,
            [finishedTopicId]:
              (current.sessions[finishedTopicId] ?? 0) + 1,
          },
        }));
      }
    }, 200);

    return () => clearInterval(interval);
  }, [running]);

  const timerProgress = (duration - remaining) / duration;
  const ripeness = Math.round(timerProgress * 100);

  function resetTimer() {
    setRunning(false);
    remainingRef.current = duration;
    setRemaining(duration);
  }

  function changeDuration(minutes) {
    const seconds = minutes * 60;

    setRunning(false);
    setDuration(seconds);
    remainingRef.current = seconds;
    setRemaining(seconds);
  }

  function handleTopicChange(event) {
    const nextTopicId = event.target.value;

    selectedTopicIdRef.current = nextTopicId;
    setSelectedTopicId(nextTopicId);
  }

  function handleMasteryChange(event) {
    const nextMastery = event.target.value;

    setProgressData((current) => ({
      ...current,
      mastery: {
        ...current.mastery,
        [selectedTopicId]: nextMastery,
      },
    }));
  }

  return (
    <main className="app">
      <header>
        <p className="eyebrow">
          КАЧЕСТВЕННАЯ ПОДГОТОВКА
        </p>

        <h1>POMI</h1>
      </header>

      <section className="timer-card">
        <p className="eyebrow">ИНФОРМАТИКА</p>

        <label className="field-label" htmlFor="topic-select">
          ТЕМА СЕССИИ
        </label>

        <select
          id="topic-select"
          className="topic-select"
          value={selectedTopicId}
          onChange={handleTopicChange}
          disabled={running}
        >
          {topics.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.id}. {topic.title}
            </option>
          ))}
        </select>

        <TomatoRipeness progress={timerProgress} />

        <p className="ripeness">{ripeness}% спелый</p>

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
            onClick={() => setRunning((current) => !current)}
            disabled={remaining === 0}
          >
            {running ? "Пауза" : "Старт"}
          </button>

          <button onClick={resetTimer}>Сброс</button>
        </div>

        <div className="topic-progress">
          <p className="field-label">ТВОЙ ПРОГРЕСС</p>

          <p className="topic-name">
            {selectedTopic?.title}
          </p>

          <p className="session-count">
            Завершённых сессий: {completedSessions}
          </p>

          <label className="field-label" htmlFor="mastery-select">
            СТЕПЕНЬ ОСВОЕНИЯ
          </label>

          <select
            id="mastery-select"
            className="mastery-select"
            value={mastery}
            onChange={handleMasteryChange}
          >
            {masteryOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </section>
    </main>
  );
}
