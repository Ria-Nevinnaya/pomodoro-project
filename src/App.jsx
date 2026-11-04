import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { topics } from "./topics";
import StreakPanel from "./StreakPanel";

const SESSION_SECONDS = 25 * 60;
const STORAGE_KEY = "pomi-progress-v1";
const MAX_SESSION_SECONDS = 60 * 60;
const TREE_FRAME_SECONDS = 10;
const TREE_CROSSFADE_SECONDS = 6.5;

const tomatoes = [
  "/pomi1.png",
  "/pomi2.png",
  "/pomi3.png",
  "/pomi4.png",
  "/pomi5.png",
];

const trees = [
  "/tree0.png",
  "/tree1.png",
  "/tree2.png",
  "/tree3.png",
  "/tree4.png",
  "/tree5.png",
  "/tree6.png",
  "/tree7.png",
  "/tree8.png",
  "/tree9.png",
  "/tree10.png",
  "/tree11.png",
  "/tree12.png",
  "/tree13.png",
  "/tree14.png",
  "/tree15.png",
];

const masteryOptions = [
  {
    value: "new",
    label: "Не изучено",
    hint: "Тема ещё не изучалась или вы пока не приступали к практике.",
  },
  {
    value: "theory",
    label: "Теоретическая база",
    hint: "Изучены основные формулы и алгоритмы, но практики пока недостаточно.",
  },
  {
    value: "intermediate",
    label: "Базовый уровень",
    hint: "Успешное выполнение стандартных заданий по шаблонам.",
  },
  {
    value: "advanced",
    label: "Продвинутый уровень",
    hint: "Уверенное решение вариативных задач с нестандартными условиями.",
  },
  {
    value: "mastered",
    label: "Полное освоение",
    hint: "Безошибочное выполнение заданий любой сложности.",
  },
];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function emptyProgress() {
  return {
    sessions: {},
    mastery: {},
    customTopics: [],
    history: [],
    durationSeconds: SESSION_SECONDS,
  };
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!isPlainObject(saved)) {
      return emptyProgress();
    }

    const customTopics = Array.isArray(saved.customTopics)
      ? saved.customTopics.filter(
          (topic) =>
            topic &&
            typeof topic.id === "string" &&
            typeof topic.title === "string" &&
            topic.title.trim()
        )
      : [];

    const history = Array.isArray(saved.history)
      ? saved.history.filter(
            (session) =>
              session &&
              typeof session.id === "string" &&
              typeof session.completedAt === "string" &&
              Number.isFinite(session.durationSeconds)
          )
      : [];

    const savedDuration = Number(saved.durationSeconds);
    const durationIsValid =
      Number.isInteger(savedDuration) &&
      savedDuration >= 1 &&
      savedDuration <= MAX_SESSION_SECONDS;

    return {
      sessions: isPlainObject(saved.sessions) ? saved.sessions : {},
      mastery: isPlainObject(saved.mastery) ? saved.mastery : {},
      customTopics,
      history,
      durationSeconds: durationIsValid ? savedDuration : SESSION_SECONDS,
    };
  } catch {
  
    return emptyProgress();
  }
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;

  if (hours > 0) {
    return [hours, minutes, remainingSeconds]
      .map((part) => String(part).padStart(2, "0"))
      .join(":");
  }

  return [minutes, remainingSeconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function formatMinutes(seconds) {
  return Math.round(seconds / 60) + " мин";
}

function normalizeDurationDraft(value) {
  const safeValue = value.replace(/[^\d:]/g, "");

  if (safeValue.includes(":")) {
    const parts = safeValue.split(":");
    const minutes = (parts[0] || "").slice(0, 2);
    const seconds = (parts.slice(1).join("") || "").slice(0, 2);
    return minutes + ":" + seconds;
  }

  const digits = safeValue.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2
    ? digits.slice(0, 2) + ":" + digits.slice(2)
    : digits;
}

function getDurationDraftGhost(value) {
  if (!value) return "00:00";

  if (!value.includes(":")) {
    if (value.length === 1) return "0:00";
    if (value.length === 2) return ":00";
    return "";
  }

  const seconds = value.split(":")[1] || "";
  return seconds.length === 0 ? "00" : seconds.length === 1 ? "0" : "";
}

function parseDurationDraft(value) {
  const trimmed = value.trim();
  const parts = trimmed.includes(":") ? trimmed.split(":") : [trimmed, "0"];

  if (
    parts.length !== 2 ||
    !/^\d{1,2}$/.test(parts[0] || "") ||
    !/^\d{1,2}$/.test(parts[1] || "")
  ) {
    return null;
  }

  const minutes = Number(parts[0]);
  const seconds = Number(parts[1]);

  if (minutes > 60 || seconds >= 60) {
    return null;
  }

  const totalSeconds = minutes * 60 + seconds;
  return totalSeconds >= 1 && totalSeconds <= MAX_SESSION_SECONDS
    ? totalSeconds
    : null;
}

function getPomodoroRemaining(deadline) {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

function getFlowstateElapsed(startedAt) {
  return Math.max(0, (Date.now() - startedAt) / 1000);
}

function getTreeFrameIndex(elapsed) {
  return Math.floor(Math.max(0, elapsed) / TREE_FRAME_SECONDS) % trees.length;
}

function TomatoRipeness({ progress = 0 }) {
  const safeProgress = Math.max(0, Math.min(1, progress));
  const position = safeProgress * (tomatoes.length - 1);
  const stage = Math.min(Math.floor(position), tomatoes.length - 2);
  const blend = position - stage;

  return (
    <div className="tomato-sprite">
      <img
        className="tomato-sprite-image"
        src={tomatoes[stage]}
        alt=""
        draggable="false"
      />
      <img
        key={"overlay-" + stage}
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

function getTreeSeason(index) {
  if (index <= 1) return "лето";
  if (index <= 7) return "осень";
  if (index <= 10) return "зима";
  return "весна";
}

function TreeCrossfade({ elapsed = 0 }) {
  const safeElapsed = Math.max(0, elapsed);
  const frameIndex = getTreeFrameIndex(safeElapsed);
  const nextIndex = (frameIndex + 1) % trees.length;
  const secondsIntoFrame = safeElapsed % TREE_FRAME_SECONDS;
  const fadeStartsAt = TREE_FRAME_SECONDS - TREE_CROSSFADE_SECONDS;

  const progress = Math.max(
    0,
    Math.min(1, (secondsIntoFrame - fadeStartsAt) / TREE_CROSSFADE_SECONDS)
  );

  const blend = progress * progress * (3 - 2 * progress);
  const season = getTreeSeason(frameIndex);

  return (
    <div
      className="tree-sprite"
      role="img"
      aria-label={"Пейзаж Flowstate: " + season}
    >
      <img
        key={"tree-base-" + frameIndex}
        className="tree-sprite-image tree-sprite-base"
        src={trees[frameIndex]}
        alt=""
        draggable="false"
        style={{ opacity: 1 - blend }}
      />
      <img
        key={"tree-next-" + nextIndex}
        className="tree-sprite-image tree-sprite-overlay"
        src={trees[nextIndex]}
        alt=""
        aria-hidden="true"
        draggable="false"
        style={{ opacity: blend }}
      />
    </div>
  );
}

function formatSessionDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Недавно";
  }

  return date.toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function App() {
  const [progressData, setProgressData] = useState(loadProgress);
  const [duration, setDuration] = useState(
    () => progressData.durationSeconds || SESSION_SECONDS
  );
  const [remaining, setRemaining] = useState(
    () => progressData.durationSeconds || SESSION_SECONDS
  );
  const [elapsed, setElapsed] = useState(0);
  const [mode, setMode] = useState("pomodoro");
  const [running, setRunning] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("pomi-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  const [sessionTopicIds, setSessionTopicIds] = useState([topics[0].id]);
  const [selectedTopicId, setSelectedTopicId] = useState(topics[0].id);
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [topicError, setTopicError] = useState("");
  const [editingDuration, setEditingDuration] = useState(false);
  const [durationDraft, setDurationDraft] = useState(
    formatTime(progressData.durationSeconds || SESSION_SECONDS)
  );
  const [durationError, setDurationError] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  const pomodoroDeadline = useRef(0);
  const flowstateStartedAt = useRef(0);
  const durationInputRef = useRef(null);

  const allTopics = useMemo(
    () => progressData.customTopics.concat(topics),
    [progressData.customTopics]
  );
  const selectedTopic = allTopics.find(
    (topic) => topic.id === selectedTopicId
  );
  const selectedSessionTopics = allTopics.filter((topic) =>
    sessionTopicIds.includes(topic.id)
  );

  const completedSessions = progressData.sessions[selectedTopicId] ?? 0;
  const mastery = progressData.mastery[selectedTopicId] ?? "new";

  useEffect(() => {
    trees.forEach((src) => {
      const image = new Image();
      image.decoding = "async";
      image.src = src;
    });
  }, []);

  useEffect(() => {
    if (!editingDuration) return;

    const input = durationInputRef.current;
    if (!input) return;

    input.focus();
    input.select();
  }, [editingDuration]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.setAttribute(
        "content",
        theme === "dark" ? "#223d2e" : "#b9d1b3"
      );
    }

    try {
      localStorage.setItem("pomi-theme", theme);
    } catch {
      // Theme changes still work when localStorage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progressData));
    } catch {
      //
    }
  }, [progressData]);

  const saveCompletedSession = useCallback(
    (actualSeconds, sessionMode) => {
      const topicIds = sessionTopicIds.slice(0, 1);
      const topicTitles = topicIds
        .map((id) => allTopics.find((topic) => topic.id === id)?.title)
        .filter(Boolean);

      const completedAt = new Date();

const session = {
  id: String(Date.now()) + "-" + Math.random().toString(36).slice(2, 8),
  completedAt: completedAt.toISOString(),
  localDay: [
    completedAt.getFullYear(),
    String(completedAt.getMonth() + 1).padStart(2, "0"),
    String(completedAt.getDate()).padStart(2, "0"),
  ].join("-"),
  durationSeconds: Math.max(0, Math.floor(actualSeconds)),
  mode: sessionMode,
  topicIds,
  topicTitles,
};

      setProgressData((current) => {
        const nextSessions = { ...current.sessions };

        topicIds.forEach((id) => {
          nextSessions[id] = (nextSessions[id] ?? 0) + 1;
        });

        return {
          ...current,
          sessions: nextSessions,
          history: [session, ...current.history],
        };
      });
    },
    [allTopics, sessionTopicIds]
  );

  useEffect(() => {
    if (!running) return;

    let interval;

    if (mode === "pomodoro") {
      interval = setInterval(() => {
        const next = getPomodoroRemaining(pomodoroDeadline.current);
        setRemaining(next);

        if (next === 0) {
          clearInterval(interval);
          setRunning(false);
          saveCompletedSession(duration, "pomodoro");
        }
      }, 200);
    } else {
      interval = setInterval(() => {
        setElapsed(getFlowstateElapsed(flowstateStartedAt.current));
      }, 100);
    }

    return () => clearInterval(interval);
  }, [running, mode, duration, saveCompletedSession]);

  const timerProgress = 1 - remaining / duration;
  const ripeness = Math.round(
    Math.max(0, Math.min(1, timerProgress)) * 100
  );
  const currentSeason = getTreeSeason(getTreeFrameIndex(elapsed));
  const showResetButton =
    running || (mode === "pomodoro" ? remaining < duration : elapsed > 0);

  function pauseTimer() {
    if (mode === "pomodoro") {
      setRemaining(getPomodoroRemaining(pomodoroDeadline.current));
    } else {
      setElapsed(getFlowstateElapsed(flowstateStartedAt.current));
    }

    setRunning(false);
  }

  function handleStartPause() {
    if (running) {
      pauseTimer();
      return;
    }

    if (mode === "pomodoro") {
      if (remaining <= 0 || editingDuration) return;
      pomodoroDeadline.current = Date.now() + remaining * 1000;
    } else {
      flowstateStartedAt.current = Date.now() - elapsed * 1000;
    }

    setRunning(true);
  }

  function resetTimer() {
    setRunning(false);
    setEditingDuration(false);
    setDurationDraft(formatTime(duration));
    setDurationError("");

    if (mode === "pomodoro") {
      setRemaining(duration);
    } else {
      setElapsed(0);
    }
  }

  function requestReset() {
    const resumeAfterCancel = running;

    if (running) {
      pauseTimer();
    }

    setConfirmation({
      type: "reset",
      resumeAfterCancel,
    });
  }

  function dismissConfirmation() {
    const shouldResume = confirmation?.resumeAfterCancel;
    setConfirmation(null);

    if (!shouldResume) return;

    if (mode === "pomodoro" && remaining > 0) {
      pomodoroDeadline.current = Date.now() + remaining * 1000;
      setRunning(true);
    } else if (mode === "flowstate") {
      flowstateStartedAt.current = Date.now() - elapsed * 1000;
      setRunning(true);
    }
  }

  function confirmPendingAction() {
    if (!confirmation) return;

    if (confirmation.type === "reset") {
      resetTimer();
    } else if (confirmation.type === "delete-topic") {
      deleteCustomTopic(confirmation.topicId);
    }

    setConfirmation(null);
  }

  function switchMode(nextMode) {
    if (running || nextMode === mode) return;
    setMode(nextMode);
    setEditingDuration(false);
    setDurationError("");
  }

  function startEditingDuration() {
    if (running) return;

    setDurationDraft("");
    setDurationError("");
    setEditingDuration(true);
  }

  function handleDurationInputChange(event) {
    const inputValue = event.currentTarget.value;
    const cursorPosition =
      event.currentTarget.selectionStart ?? inputValue.length;
    const normalizedValue = normalizeDurationDraft(inputValue);
    let nextCursorPosition = cursorPosition;

    if (!inputValue.includes(":")) {
      const digitsBeforeCursor = inputValue
        .slice(0, cursorPosition)
        .replace(/\D/g, "").length;

      if (digitsBeforeCursor > 2) {
        nextCursorPosition += 1;
      }
    }

    setDurationDraft(normalizedValue);
    setDurationError("");

    window.requestAnimationFrame(() => {
      const input = durationInputRef.current;

      if (input && document.activeElement === input) {
        const safePosition = Math.min(
          nextCursorPosition,
          normalizedValue.length
        );
        input.setSelectionRange(safePosition, safePosition);
      }
    });
  }

  function commitDuration() {
    if (!durationDraft.trim()) {
      setDurationDraft(formatTime(duration));
      setDurationError("");
      setEditingDuration(false);
      return;
    }

    const seconds = parseDurationDraft(durationDraft);

    if (seconds === null) {
      setDurationError(
        "Введите минуты от 00 до 60 и секунды от 00 до 59. Например, 06:30."
      );
      return;
    }

    setDuration(seconds);
    setProgressData((current) => ({
      ...current,
      durationSeconds: seconds,
    }));

    if (mode === "pomodoro") {
      setRemaining(seconds);
    }

    setDurationDraft(formatTime(seconds));
    setDurationError("");
    setEditingDuration(false);
  }

  function handleDurationKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      commitDuration();
    }

    if (event.key === "Escape") {
      setDurationDraft(formatTime(duration));
      setDurationError("");
      setEditingDuration(false);
    }
  }

  function handleDurationFieldKeyDown(event) {
    if (editingDuration) {
      handleDurationKeyDown(event);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      startEditingDuration();
    }
  }

  function toggleSessionTopic(topicId) {
    if (running) return;
    setSessionTopicIds([topicId]);
    setSelectedTopicId(topicId);
  }

  function addCustomTopic(event) {
    event.preventDefault();

    const title = newTopicTitle.trim();
    if (!title) return;

    const duplicate = allTopics.find(
      (topic) =>
        topic.title.trim().toLocaleLowerCase() === title.toLocaleLowerCase()
    );

    if (duplicate) {
      setSelectedTopicId(duplicate.id);
      setSessionTopicIds([duplicate.id]);
      setTopicError("Такая тема уже есть в списке.");
      return;
    }

    const newTopic = {
      id: "custom-" + Date.now(),
      title,
    };

    setProgressData((current) => ({
      ...current,
      customTopics: [newTopic, ...current.customTopics],
    }));

    setSessionTopicIds([newTopic.id]);
    setSelectedTopicId(newTopic.id);
    setNewTopicTitle("");
    setTopicError("");
  }

  function requestDeleteTopic(topicId) {
    const isCustomTopic = progressData.customTopics.some(
      (topic) => topic.id === topicId
    );

    if (running || !isCustomTopic) return;

    setConfirmation({
      type: "delete-topic",
      topicId,
    });
  }

  function deleteCustomTopic(topicId) {
    const isCustomTopic = progressData.customTopics.some(
      (topic) => topic.id === topicId
    );

    if (!isCustomTopic) return;

    setProgressData((current) => {
      const nextSessions = { ...current.sessions };
      const nextMastery = { ...current.mastery };
      delete nextSessions[topicId];
      delete nextMastery[topicId];

      return {
        ...current,
        customTopics: current.customTopics.filter(
          (topic) => topic.id !== topicId
        ),
        sessions: nextSessions,
        mastery: nextMastery,
      };
    });

    setSessionTopicIds((current) =>
      current.includes(topicId) ? [topics[0].id] : current
    );
    setSelectedTopicId((current) =>
      current === topicId ? topics[0].id : current
    );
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

  function finishFlowstate() {
    const actualElapsed = running
      ? getFlowstateElapsed(flowstateStartedAt.current)
      : elapsed;

    if (actualElapsed <= 0) return;

    setRunning(false);
    saveCompletedSession(actualElapsed, "flowstate");
    setElapsed(0);
  }

  const confirmationTitle =
    confirmation?.type === "reset" ? "Сбросить сессию?" : "Удалить тему?";
  const confirmationDescription =
    confirmation?.type === "reset"
      ? "Вы уверены, что хотите сбросить сессию? Ваш прогресс не будет сохранён."
      : "Вы уверены, что хотите удалить тему «" +
        (allTopics.find((topic) => topic.id === confirmation?.topicId)?.title ||
          "") +
        "»? Счётчик завершённых сессий и уровень освоения этой темы будут удалены. Записи в истории сессий останутся.";

  return (
    <main className="app">
      <header className="topbar">
        <div className="app-heading">
          <p className="eyebrow">ПОДГОТОВКА К ЕГЭ ПО ИНФОРМАТИКЕ</p>
        </div>

        <nav className="mode-switch" aria-label="Режим таймера">
          <button
            type="button"
            className={"mode-option" + (mode === "pomodoro" ? " active" : "")}
            onClick={() => switchMode("pomodoro")}
            disabled={running}
            aria-pressed={mode === "pomodoro"}
          >
            <span className="mode-dot pomodoro-dot" />
            Pomodoro
          </button>
          <button
            type="button"
            className={"mode-option" + (mode === "flowstate" ? " active" : "")}
            onClick={() => switchMode("flowstate")}
            disabled={running}
            aria-pressed={mode === "flowstate"}
          >
            <span className="mode-dot flowstate-dot" />
            Flowstate
          </button>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={() =>
              setTheme((current) => (current === "light" ? "dark" : "light"))
            }
            aria-label={
              theme === "light" ? "Включить тёмную тему" : "Включить светлую тему"
            }
            title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
          >
            <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
            {theme === "light" ? "Тёмная" : "Светлая"}
          </button>
          <StreakPanel history={progressData.history} />
        </div>
      </header>

      <div className="workspace-grid">
        <aside className="side-column">
          <section className="panel topics-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">ТЕМЫ</p>
              </div>
              <span className="topic-total">{allTopics.length}</span>
            </div>

            <form className="add-topic-form" onSubmit={addCustomTopic}>
              <input
                type="text"
                value={newTopicTitle}
                onChange={(event) => {
                  setNewTopicTitle(event.target.value);
                  setTopicError("");
                }}
                placeholder="Добавить свою тему..."
                aria-label="Название новой темы"
                maxLength={90}
                disabled={running}
              />
              <button
                className="add-topic-button"
                type="submit"
                aria-label="Добавить тему"
                disabled={running || !newTopicTitle.trim()}
              >
                +
              </button>
            </form>

            {topicError && <p className="topic-error">{topicError}</p>}

            <div className="topic-list" aria-label="Список тем">
              {allTopics.map((topic) => {
                const isInSession = sessionTopicIds.includes(topic.id);
                const topicSessions = progressData.sessions[topic.id] ?? 0;

                return (
                  <div
                    className={
                      "topic-row" +
                      (selectedTopicId === topic.id ? " focused" : "") +
                      (isInSession ? " in-session" : "")
                    }
                    key={topic.id}
                  >
                    <button
                      type="button"
                      className="topic-pick"
                      onClick={() => toggleSessionTopic(topic.id)}
                      disabled={running}
                      aria-pressed={isInSession}
                    >
                      <span className="topic-title">{topic.title}</span>
                      <span className="topic-meta">
                        {topicSessions} {topicSessions === 1 ? "сессия" : "сессий"}
                      </span>
                    </button>

                    {topic.id.startsWith("custom-") ? (
                      <button
                        type="button"
                        className="topic-delete"
                        onClick={() => requestDeleteTopic(topic.id)}
                        disabled={running}
                        aria-label={"Удалить свою тему: " + topic.title}
                        title="Удалить свою тему"
                      >
                        ×
                      </button>
                    ) : (
                      <span className="topic-action-spacer" aria-hidden="true" />
                    )}

                    <button
                      type="button"
                      className={"topic-add" + (isInSession ? " added" : "")}
                      onClick={() => toggleSessionTopic(topic.id)}
                      disabled={running || isInSession}
                      aria-label={
                        isInSession
                          ? "Тема выбрана для сессии"
                          : "Выбрать тему для сессии: " + topic.title
                      }
                      title={isInSession ? "Тема текущей сессии" : "Выбрать тему"}
                    >
                      <span className="topic-add-icon" aria-hidden="true">
                        {isInSession ? "✓" : ""}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="topic-mastery">
              <p className="field-label">ПРОГРЕСС ВЫБРАННОЙ ТЕМЫ</p>
              <p className="topic-name">
                {selectedTopic ? selectedTopic.title : "Выберите тему"}
              </p>
              <p className="session-count">
                Завершённых сессий: {completedSessions}
              </p>
              <label className="field-label" htmlFor="mastery-select">
                УРОВЕНЬ ОСВОЕНИЯ
              </label>
              <select
                id="mastery-select"
                className="mastery-select"
                value={mastery}
                onChange={handleMasteryChange}
                disabled={!selectedTopic}
              >
                {masteryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <details className="mastery-hint">
                <summary aria-label="Что означает этот уровень освоения?">
                  ⓘ  Что означает этот уровень?
                </summary>
                <p>
                  {masteryOptions.find((option) => option.value === mastery)?.hint}
                </p>
              </details>
            </div>
          </section>

          <section className="panel history-panel">
            <div className="panel-heading history-heading">
              <div>
                <p className="eyebrow">АКТИВНОСТЬ</p>
                <h2>Недавние сессии</h2>
              </div>
              <span className="history-total">{progressData.history.length}</span>
            </div>

            {progressData.history.length === 0 ? (
              <p className="empty-history">
                Здесь появятся завершённые занятия.
              </p>
            ) : (
              <div className="history-list">
                {progressData.history.slice(0, 8).map((session) => (
                  <article className="history-item" key={session.id}>
                    <span
                      className={
                        "history-dot " +
                        (session.mode === "flowstate"
                          ? "flowstate-dot"
                          : "pomodoro-dot")
                      }
                    />
                    <div className="history-content">
                      <div className="history-topline">
                        <strong>{formatTime(session.durationSeconds)}</strong>
                        <span>
                          {session.mode === "flowstate" ? "Flowstate" : "Pomodoro"}
                        </span>
                      </div>
                      <p className="history-topics">
                        {session.topicTitles && session.topicTitles.length > 0
                          ? session.topicTitles.join(", ")
                          : "Без выбранной темы"}
                      </p>
                      <time>{formatSessionDate(session.completedAt)}</time>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </aside>

        <section className="timer-card">
          <div className="timer-context">
            <div className="active-topics" aria-label="Тема текущей сессии">
              {selectedSessionTopics.length > 0 ? (
                <span className="glass-topic-tag">
                  {selectedSessionTopics[0].title}
                </span>
              ) : (
                <span className="glass-topic-tag muted">Тема не выбрана</span>
              )}
            </div>
          </div>

          <div className="tomato-stage">
            {mode === "pomodoro" ? (
              <TomatoRipeness progress={timerProgress} />
            ) : (
              <TreeCrossfade elapsed={elapsed} />
            )}
          </div>

          <p className="ripeness">
            {mode === "pomodoro"
              ? ripeness + "% цели"
              : "Текущий сезон: " + currentSeason}
          </p>

          <div className="timer-value-slot">
            {mode === "pomodoro" ? (
              <div className="timer-editing-display">
                <input
                ref={durationInputRef}
                className={
                  "time timer-display-input" +
                  (editingDuration ? " is-editing" : "")
                }
                type="text"
                role={editingDuration ? "textbox" : "button"}
                inputMode={editingDuration ? "numeric" : "none"}
                maxLength={5}
                placeholder=""
                value={editingDuration ? durationDraft : formatTime(remaining)}
                readOnly={!editingDuration || running}
                onClick={() => {
                  if (!editingDuration) startEditingDuration();
                }}
                onChange={editingDuration ? handleDurationInputChange : undefined}
                onBlur={editingDuration ? commitDuration : undefined}
                onKeyDown={handleDurationFieldKeyDown}
                aria-label={
                  editingDuration
                    ? "Измените длительность в формате минуты:секунды"
                    : "Длительность " +
                      formatTime(duration) +
                      ". Нажмите, чтобы изменить"
                }
                aria-readonly={!editingDuration}
                aria-invalid={Boolean(durationError)}
                aria-describedby="duration-hint"
                title={
                  editingDuration
                    ? "Enter — сохранить, Escape — отменить"
                    : "Нажмите, чтобы изменить длительность"
                }
                />
                {editingDuration && (
                  <span className="timer-edit-preview" aria-hidden="true">
                    <span>{durationDraft}</span>
                    <span className="timer-edit-ghost">
                      {getDurationDraftGhost(durationDraft)}
                    </span>
                  </span>
                )}
              </div>
            ) : (
              <div className="time elapsed-display">{formatTime(elapsed)}</div>
            )}
          </div>

          <p
            id="duration-hint"
            className={"timer-hint" + (durationError ? " has-error" : "")}
            role={durationError ? "alert" : undefined}
            aria-live="polite"
          >
            {durationError ||
              (mode === "pomodoro"
                ? "Нажмите на время, чтобы задать длительность сессии"
                : "Таймер считает время вверх и не имеет ограничения по длительности")}
          </p>

          <div className="controls">
            <button
              type="button"
              className="primary"
              onClick={handleStartPause}
              disabled={
                editingDuration ||
                (mode === "pomodoro" && remaining === 0)
              }
            >
              {running
                ? "Пауза"
                : mode === "pomodoro"
                  ? remaining === duration
                    ? "Старт"
                    : "Продолжить"
                  : elapsed > 0
                    ? "Продолжить"
                    : "Старт"}
            </button>
            {showResetButton && (
              <button
                type="button"
                className="secondary reset-button"
                onClick={requestReset}
              >
                Сбросить
              </button>
            )}
            {mode === "flowstate" && (running || elapsed > 0) && (
              <button
                type="button"
                className="finish-button"
                onClick={finishFlowstate}
                disabled={elapsed === 0}
              >
                Завершить сессию
              </button>
            )}
          </div>

          <div className="timer-footer">
            <span>
              {mode === "pomodoro"
                ? "После окончания сессия сохранится автоматически"
                : "Сессия сохранится, когда вы нажмёте «Завершить сессию»"}
            </span>
          </div>
        </section>
      </div>

      {confirmation && (
        <div className="modal-backdrop">
          <section
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-description"
          >
            <p className="eyebrow">ПОДТВЕРЖДЕНИЕ</p>
            <h2 id="confirm-title">{confirmationTitle}</h2>
            <p id="confirm-description">{confirmationDescription}</p>
            <div className="confirm-actions">
              <button
                type="button"
                className="confirm-danger"
                onClick={confirmPendingAction}
              >
                {confirmation.type === "reset" ? "Да, сбросить" : "Да, удалить"}
              </button>
              <button
                type="button"
                className="confirm-cancel"
                onClick={dismissConfirmation}
                autoFocus
              >
                {confirmation.type === "reset" ? "Нет, продолжить" : "Нет, оставить"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
