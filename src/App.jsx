import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./index.css";
import { topics } from "./topics";

const SESSION_SECONDS = 25 * 60;
const STORAGE_KEY = "pomi-progress-v1";
const MAX_SESSION_MINUTES = 600;

const tomatoes = [
  "/pomi1.png",
  "/pomi2.png",
  "/pomi3.png",
  "/pomi4.png",
  "/pomi5.png",
];

const trees = [
  "/tree0.png", "/tree1.png", "/tree2.png", "/tree3.png",
  "/tree4.png", "/tree5.png", "/tree6.png", "/tree7.png",
  "/tree8.png", "/tree9.png", "/tree10.png", "/tree11.png",
];
//I want this to have a little info sign "ⓘ" near each mastery option, so the user can read what it means, so I added hints
const masteryOptions = [
  { value: "theory", label: "Теоретическая база", hint: "Изучены основные формулы и алгоритмы, но практики пока недостаточно." },
  { value: "intermediate", label: "Базовый уровень", hint: "Успешное выполнение стандартных заданий по шаблонам."}, 
  { value: "advanced", label: "Продвинутый уровень", hint: "Уверенное решение вариативных задач с нестандартными условиями."},
  { value: "mastered", label: "Полное освоение", hint: "Безошибочное выполнение заданий любой сложности."}, 
];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!isPlainObject(saved)) {
      return {
        sessions: {},
        mastery: {},
        customTopics: [],
        history: [],
        durationSeconds: SESSION_SECONDS,
      };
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
      ? saved.history
          .filter(
            (session) =>
              session &&
              typeof session.id === "string" &&
              typeof session.completedAt === "string" &&
              Number.isFinite(session.durationSeconds)
          )
          .slice(0, 30)
      : [];

    const savedDuration = Number(saved.durationSeconds);

    return {
      sessions: isPlainObject(saved.sessions) ? saved.sessions : {},
      mastery: isPlainObject(saved.mastery) ? saved.mastery : {},
      customTopics,
      history,
      durationSeconds:
        Number.isInteger(savedDuration) &&
        savedDuration >= 60 &&
        savedDuration <= MAX_SESSION_MINUTES * 60
          ? savedDuration
          : SESSION_SECONDS,
    };
  } catch {
    return {
      sessions: {},
      mastery: {},
      customTopics: [],
      history: [],
      durationSeconds: SESSION_SECONDS,
    };
  }
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;

  if (hours > 0) {
    return (
      String(hours).padStart(2, "0") +
      ":" +
      String(minutes).padStart(2, "0") +
      ":" +
      String(remainingSeconds).padStart(2, "0")
    );
  }

  return (
    String(minutes).padStart(2, "0") +
    ":" +
    String(remainingSeconds).padStart(2, "0")
  );
}

function formatMinutes(seconds) {
  const minutes = Math.round(seconds / 60);
  return minutes + " мин";
}

function TomatoRipeness({ progress = 0 }) {
  const p = Math.max(0, Math.min(1, progress));
  const position = p * (tomatoes.length - 1);
  const stage = Math.min(Math.floor(position), tomatoes.length - 2);
  const blend = position - stage;

  return (
    <div className="tomato-sprite">
      <img
        className="tomato-sprite-image"
        src={tomatoes[stage]}
        alt={"Спелость томата: " + Math.round(p * 100) + "%"}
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

function TreeCrossfade({ elapsed = 0 }) {
  const minuteIndex = Math.floor(elapsed / 60) % trees.length;
  const nextIndex = (minuteIndex + 1) % trees.length;
  const secondsInMinute = elapsed % 60;
  const blend = Math.max(0, Math.min(1, (secondsInMinute - 56) / 4));

  return (
    <div className="tree-sprite" aria-label="Пейзаж Flowstate">
      <img
        className="tree-sprite-image"
        src={trees[minuteIndex]}
        alt="Дерево"
        draggable="false"
      />
      <img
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
    String(Math.round((progressData.durationSeconds || SESSION_SECONDS) / 60))
  );

  const pomodoroDeadline = useRef(0);
  const flowstateStartedAt = useRef(0);

  const allTopics = useMemo(
    () => topics.concat(progressData.customTopics),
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
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("pomi-theme", theme);
    } catch {
      // Theme still works for the current visit if storage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progressData));
    } catch {
      // The app can still work if browser storage is unavailable.
    }
  }, [progressData]);

  const saveCompletedSession = useCallback(
    (actualSeconds, sessionMode) => {
      const topicIds = sessionTopicIds.slice();
      const topicTitles = topicIds
        .map((id) => allTopics.find((topic) => topic.id === id)?.title)
        .filter(Boolean);

      const session = {
        id: String(Date.now()) + "-" + Math.random().toString(36).slice(2, 8),
        completedAt: new Date().toISOString(),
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
          history: [session, ...current.history].slice(0, 30),
        };
      });
    },
    [allTopics, sessionTopicIds]
  );

  useEffect(() => {
    if (!running) {
      return undefined;
    }

    let interval;

    if (mode === "pomodoro") {
      interval = setInterval(() => {
        const next = Math.max(
          0,
          Math.ceil((pomodoroDeadline.current - Date.now()) / 1000)
        );

        setRemaining(next);

        if (next === 0) {
          clearInterval(interval);
          setRunning(false);
          saveCompletedSession(duration, "pomodoro");
        }
      }, 200);
    } else {
      interval = setInterval(() => {
        const next = Math.max(
          0,
          Math.floor((Date.now() - flowstateStartedAt.current) / 1000)
        );

        setElapsed(next);
      }, 200);
    }

    return () => clearInterval(interval);
  }, [running, mode, duration, saveCompletedSession]);

  const timerProgress =
    mode === "pomodoro"
      ? 1 - remaining / duration
      : Math.min(elapsed / duration, 1);

  const ripeness = Math.round(Math.max(0, timerProgress) * 100);
  const currentTime = mode === "pomodoro" ? remaining : elapsed;

  function handleStartPause() {
    if (running) {
      setRunning(false);
      return;
    }

    if (mode === "pomodoro") {
      if (remaining <= 0) return;
      pomodoroDeadline.current = Date.now() + remaining * 1000;
    } else {
      flowstateStartedAt.current = Date.now() - elapsed * 1000;
    }

    setRunning(true);
  }

  function resetTimer() {
    setRunning(false);
    setEditingDuration(false);

    if (mode === "pomodoro") {
      setRemaining(duration);
    } else {
      setElapsed(0);
    }
  }

  function switchMode(nextMode) {
    if (running || nextMode === mode) return;
    setMode(nextMode);
    setEditingDuration(false);
  }

  function startEditingDuration() {
    if (running) return;
    setDurationDraft(String(Math.round(duration / 60)));
    setEditingDuration(true);
  }

  function commitDuration() {
    const minutes = Number(durationDraft);

    if (
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > MAX_SESSION_MINUTES
    ) {
      setDurationDraft(String(Math.round(duration / 60)));
      setEditingDuration(false);
      return;
    }

    const seconds = minutes * 60;
    setDuration(seconds);
    setProgressData((current) => ({
      ...current,
      durationSeconds: seconds,
    }));

    if (mode === "pomodoro") {
      setRemaining(seconds);
    }

    setEditingDuration(false);
  }

  function handleDurationKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }

    if (event.key === "Escape") {
      setDurationDraft(String(Math.round(duration / 60)));
      setEditingDuration(false);
    }
  }

  function toggleSessionTopic(topicId) {
    if (running) return;

    const isSelected = sessionTopicIds.includes(topicId);
    const nextIds = isSelected
      ? sessionTopicIds.filter((id) => id !== topicId)
      : sessionTopicIds.concat(topicId);

    setSessionTopicIds(nextIds);

    if (!isSelected) {
      setSelectedTopicId(topicId);
    } else if (selectedTopicId === topicId && nextIds.length > 0) {
      setSelectedTopicId(nextIds[0]);
    }
  }

  function addCustomTopic(event) {
    event.preventDefault();

    const title = newTopicTitle.trim();

    if (!title) return;

    const duplicate = allTopics.find(
      (topic) => topic.title.trim().toLocaleLowerCase() === title.toLocaleLowerCase()
    );

    if (duplicate) {
      setSelectedTopicId(duplicate.id);
      setTopicError("Такая тема уже есть в списке.");
      return;
    }

    const newTopic = {
      id: "custom-" + Date.now(),
      title,
    };

    setProgressData((current) => ({
      ...current,
      customTopics: current.customTopics.concat(newTopic),
    }));

    setSessionTopicIds((current) => current.concat(newTopic.id));
    setSelectedTopicId(newTopic.id);
    setNewTopicTitle("");
    setTopicError("");
  }

  function deleteCustomTopic(topicId) {
    if (running || !progressData.customTopics.some((topic) => topic.id === topicId)) {
      return;
    }

    setProgressData((current) => {
      const nextSessions = { ...current.sessions };
      const nextMastery = { ...current.mastery };
      delete nextSessions[topicId];
      delete nextMastery[topicId];

      return {
        ...current,
        customTopics: current.customTopics.filter((topic) => topic.id !== topicId),
        sessions: nextSessions,
        mastery: nextMastery,
      };
    });

    setSessionTopicIds((current) => current.filter((id) => id !== topicId));
    setSelectedTopicId((current) => current === topicId ? topics[0].id : current);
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
    if (elapsed <= 0) return;

    setRunning(false);
    saveCompletedSession(elapsed, "flowstate");
    setElapsed(0);
  }

  return (
    <main className="app">
      <header className="topbar">
        <div className="app-heading">
          <p className="eyebrow">ПОДГОТОВКА К ЕГЭ ПО ИНФОРМАТИКЕ</p>
        </div>

        <nav className="mode-switch" aria-label="Режим таймера">
          <button
            type="button"
            className={
              "mode-option" + (mode === "pomodoro" ? " active" : "")
            }
            onClick={() => switchMode("pomodoro")}
            disabled={running}
            aria-pressed={mode === "pomodoro"}
          >
            <span className="mode-dot pomodoro-dot" />
            Pomodoro
          </button>
          <button
            type="button"
            className={
              "mode-option" + (mode === "flowstate" ? " active" : "")
            }
            onClick={() => switchMode("flowstate")}
            disabled={running}
            aria-pressed={mode === "flowstate"}
          >
            <span className="mode-dot flowstate-dot" />
            Flowstate
          </button>
        </nav>
        <button
          type="button"
          className="theme-toggle"
          onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
          aria-label={theme === "light" ? "Включить тёмную тему" : "Включить светлую тему"}
          title={theme === "light" ? "Тёмная тема" : "Светлая тема"}
        >
          <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
          {theme === "light" ? "Тёмная" : "Светлая"}
        </button>
      </header>

      <div className="workspace-grid">
        <aside className="side-column">
          <section className="panel topics-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Темы</p>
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
                      onClick={() => setSelectedTopicId(topic.id)}
                      disabled={running}
                    >
                      <span className="topic-title">{topic.title}</span>
                      <span className="topic-meta">
                        {topicSessions} {topicSessions === 1 ? "сессия" : "сессий"}
                      </span>
                    </button>
                    {topic.id.startsWith("custom-") && (
                      <button
                        type="button"
                        className="topic-delete"
                        onClick={() => deleteCustomTopic(topic.id)}
                        disabled={running}
                        aria-label={"Удалить свою тему: " + topic.title}
                        title="Удалить свою тему"
                      >
                        ×
                      </button>
                    )}
                    <button
                      type="button"
                      className={
                        "topic-add" + (isInSession ? " added" : "")
                      }
                      onClick={() => toggleSessionTopic(topic.id)}
                      disabled={running}
                      aria-label={
                        isInSession
                          ? "Убрать тему из сессии: " + topic.title
                          : "Добавить тему в сессию: " + topic.title
                      }
                      title={isInSession ? "Убрать из сессии" : "Добавить в сессию"}
                    >
                      {isInSession ? "✓" : "+"}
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
                        <strong>
                          {formatTime(session.durationSeconds)}
                        </strong>
                        <span>
                          {session.mode === "flowstate"
                            ? "Flowstate"
                            : "Pomodoro"}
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
            <div className="active-topics" aria-label="Темы текущей сессии">
              {selectedSessionTopics.length > 0 ? (
                selectedSessionTopics.map((topic) => (
                  <span className="glass-topic-tag" key={topic.id}>
                    {topic.title}
                  </span>
                ))
              ) : (
                <span className="glass-topic-tag muted">
                  Тема не выбрана
                </span>
              )}
            </div>
          </div>

          <div className="tomato-stage">
            {mode === "pomodoro"
              ? <TomatoRipeness progress={timerProgress} />
              : <TreeCrossfade elapsed={elapsed} />}
          </div>

          <p className="ripeness">
            {mode === "pomodoro"
              ? ripeness + "% цели"
              : ripeness + "% цели"}
          </p>

          {mode === "pomodoro" ? (
            editingDuration ? (
              <div className="duration-editor">
                <input
                  type="number"
                  min="1"
                  max={MAX_SESSION_MINUTES}
                  step="1"
                  value={durationDraft}
                  onChange={(event) => setDurationDraft(event.target.value)}
                  onBlur={commitDuration}
                  onKeyDown={handleDurationKeyDown}
                  autoFocus
                  aria-label="Длительность сессии в минутах"
                />
                
              </div>
            ) : (
              <button
                type="button"
                className="time timer-display"
                onClick={startEditingDuration}
                disabled={running}
                title="Нажмите, чтобы изменить длительность"
                aria-label={
                  "Длительность " +
                  formatMinutes(duration) +
                  ". Нажмите, чтобы изменить"
                }
              >
                {formatTime(remaining)}
              </button>
            )
          ) : (
            <>
              <button
                type="button"
                className="goal-button"
                onClick={startEditingDuration}
                disabled={running}
                title="Изменить целевую длительность"
              >
                Цель: {formatMinutes(duration)} · изменить
              </button>
              {editingDuration ? (
                <div className="duration-editor flow-duration-editor">
                  <input
                    type="number"
                    min="1"
                    max={MAX_SESSION_MINUTES}
                    step="1"
                    value={durationDraft}
                    onChange={(event) => setDurationDraft(event.target.value)}
                    onBlur={commitDuration}
                    onKeyDown={handleDurationKeyDown}
                    autoFocus
                    aria-label="Целевая длительность в минутах"
                  />
        
                </div>
              ) : (
                <div className="time elapsed-display">{formatTime(elapsed)}</div>
              )}
            </>
          )}

          <p className="timer-hint">
            {mode === "pomodoro"
              ? "Нажмите на время, чтобы задать длительность"
              : "Таймер считает время вверх — можно поставить паузу и продолжить позже"}
          </p>

          <div className="controls">
            <button
              type="button"
              className="primary"
              onClick={handleStartPause}
              disabled={mode === "pomodoro" && remaining === 0}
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
            <button type="button" className="secondary" onClick={resetTimer}>
              Сбросить
            </button>
            {mode === "flowstate" && elapsed > 0 && (
              <button
                type="button"
                className="finish-button"
                onClick={finishFlowstate}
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
            <span className="timer-footer-mark">
              {mode === "pomodoro" ? "25 / ∞" : "∞ / 25"}
            </span>
          </div>
        </section>
      </div>
    </main>
  );
}
