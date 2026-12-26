import { useEffect, useMemo, useState } from "react";
import { useTheme } from "../../context/ThemeContext.jsx";
import Icon from "../common/Icon.jsx";

function formatTimer(sec) {
  if (sec === null || sec === undefined) return "Untimed";
  const clamped = Math.max(0, Math.floor(sec));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function hasAnswerValue(value) {
  if (value === undefined || value === null || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function formatQuestionType(type) {
  return {
    SINGLE_MCQ: "Single Choice MCQ",
    MULTIPLE_SELECT: "Multiple Select",
    TRUE_FALSE: "True / False",
    FILL_BLANK: "Fill in the Blank",
    NUMERICAL: "Numerical",
    SCENARIO: "Scenario",
    CONCEPTUAL: "Conceptual",
    CODING: "Coding",
  }[type] || "Question";
}

function formatMarksLabel(marks) {
  const n = Number(marks || 1);
  return `+${n} ${n === 1 ? "mark" : "marks"}`;
}

function formatNegativeLabel(neg) {
  const n = Math.max(0, Number(neg || 0));
  if (n === 0) return "No negative marking";
  return `−${n} for wrong answer`;
}

function formatExpectedAnswer(question) {
  const ans = question.correctAnswer;
  if (ans === null || ans === undefined) return "";
  if (Array.isArray(ans)) return ans.map((v) => String(v).toUpperCase()).join(", ");
  if (typeof ans === "boolean") return ans ? "True" : "False";
  if (typeof ans === "object") return ans.rubric || JSON.stringify(ans);
  if (question.questionType === "SINGLE_MCQ" || (question.questionType === "SCENARIO" && question.options?.length)) {
    const opt = question.options?.find((o) => o.id === String(ans).toLowerCase());
    return opt ? `${opt.id.toUpperCase()}. ${opt.label}` : String(ans).toUpperCase();
  }
  return String(ans);
}

export default function CbtExamWorkspace({
  attempt,
  questions,
  responses,
  visitedIds,
  markedReviewIds,
  candidate,
  secondsLeft,
  savingState,
  submitting,
  error,
  currentIdx,
  onSelectQuestion,
  onDraftChange,
  onSaveAndNext,
  onMarkReviewAndNext,
  onClearResponse,
  onSubmitExam,
  onRetryAssessment,
  onExit,
  proctoringConsentGranted = false,
  onGrantProctoringConsent,
  onLogProctoringEvent,
}) {
  const { theme, toggleTheme } = useTheme();
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [cameraStatus, setCameraStatus] = useState("idle");
  const [cameraStream, setCameraStream] = useState(null);
  const [proctoringWarnings, setProctoringWarnings] = useState(
    Array.isArray(attempt.proctoringEvents) ? attempt.proctoringEvents.filter((e) => e.type === "TAB_HIDDEN").length : 0,
  );
  const videoRef = (el) => {
    if (el && cameraStream && el.srcObject !== cameraStream) {
      el.srcObject = cameraStream;
    }
  };

  const isCompleted = attempt.status === "SUBMITTED" || attempt.status === "EXPIRED";
  const isFormalProctored = !isCompleted && attempt.examMode === "FORMAL" && Boolean(attempt.proctoringEnabled);

  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraStream]);

  // Transparent tab-visibility warning logging during formal proctored exams
  useEffect(() => {
    if (!isFormalProctored || !proctoringConsentGranted) return;
    const handleVisibility = () => {
      if (document.hidden) {
        setProctoringWarnings((c) => c + 1);
        onLogProctoringEvent?.("TAB_HIDDEN", "Student switched away from exam tab");
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isFormalProctored, proctoringConsentGranted, onLogProctoringEvent]);

  async function enableCameraWithConsent() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus("unsupported");
      onGrantProctoringConsent?.();
      onLogProctoringEvent?.("CAMERA_DENIED", "Camera API not available in browser");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setCameraStream(stream);
      setCameraStatus("active");
      onGrantProctoringConsent?.();
      onLogProctoringEvent?.("CAMERA_ACTIVE", "Consent-based camera preview active");
    } catch {
      setCameraStatus("denied");
      onGrantProctoringConsent?.();
      onLogProctoringEvent?.("CAMERA_DENIED", "Camera permission declined");
    }
  }
  const activeQuestion = questions[currentIdx] || null;
  const activeAnswer = activeQuestion ? responses[activeQuestion.id] : undefined;
  const isFirst = currentIdx === 0;
  const isLast = currentIdx >= questions.length - 1;
  const activeIsMarked = activeQuestion ? markedReviewIds.has(activeQuestion.id) : false;

  const paletteStats = useMemo(() => {
    let answered = 0;
    let markedOnly = 0;
    let answeredAndMarked = 0;
    let unanswered = 0;
    let notVisited = 0;

    for (const q of questions) {
      const hasAns = hasAnswerValue(responses[q.id]);
      const isMarked = markedReviewIds.has(q.id);
      const isVisited = visitedIds.has(q.id);

      if (hasAns && isMarked) answeredAndMarked += 1;
      else if (hasAns) answered += 1;
      else if (isMarked) markedOnly += 1;
      else if (isVisited) unanswered += 1;
      else notVisited += 1;
    }

    return {
      answered,
      markedOnly,
      answeredAndMarked,
      markedTotal: markedOnly + answeredAndMarked,
      unanswered,
      notVisited,
      total: questions.length,
    };
  }, [questions, responses, visitedIds, markedReviewIds]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setConfirmSubmitOpen(false);
        setMobilePaletteOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  function getQuestionStateClass(q, idx) {
    if (isCompleted) {
      if (q.isCorrect === true) return "cbt-pal-correct";
      if (q.isCorrect === false && hasAnswerValue(q.studentAnswer)) return "cbt-pal-wrong";
      if (q.isCorrect === null) return "cbt-pal-review";
      return "cbt-pal-not-visited";
    }
    const hasAns = hasAnswerValue(responses[q.id]);
    const isMarked = markedReviewIds.has(q.id);
    const isVisited = visitedIds.has(q.id) || idx === currentIdx;

    if (hasAns && isMarked) return "cbt-pal-answered-marked";
    if (hasAns) return "cbt-pal-answered";
    if (isMarked) return "cbt-pal-marked";
    if (isVisited) return "cbt-pal-unanswered";
    return "cbt-pal-not-visited";
  }

  function getQuestionStateLabel(q, idx) {
    if (isCompleted) {
      if (q.isCorrect === true) return "Correct";
      if (q.isCorrect === false && hasAnswerValue(q.studentAnswer)) return "Incorrect";
      if (q.isCorrect === null) return "Pending review";
      return "Unanswered";
    }
    const hasAns = hasAnswerValue(responses[q.id]);
    const isMarked = markedReviewIds.has(q.id);
    const isVisited = visitedIds.has(q.id) || idx === currentIdx;

    if (hasAns && isMarked) return "Answered & marked for review";
    if (hasAns) return "Answered";
    if (isMarked) return "Marked for review";
    if (isVisited) return "Unanswered";
    return "Not visited";
  }

  const candidateName = candidate?.profile?.fullName || candidate?.fullName || candidate?.email || "Student";
  const candidateEmail = candidate?.email || "";
  const timerStateClass = secondsLeft !== null && secondsLeft <= 60
    ? "is-critical"
    : secondsLeft !== null && secondsLeft <= 300
      ? "is-warning"
      : "";

  const examStatusLabel = attempt.status === "IN_PROGRESS"
    ? "In Progress"
    : attempt.status === "EXPIRED"
      ? "Time Expired"
      : "Submitted";

  const examStatusTone = attempt.status === "IN_PROGRESS"
    ? "status-badge-blue"
    : attempt.status === "EXPIRED"
      ? "status-badge-warning"
      : "status-badge-success";

  const negativePerWrong = Number(attempt.negativeMarks ?? activeQuestion?.negativeMarks ?? 0);

  return (
    <div className="cbt-shell" role="region" aria-label="Fun2Learn Examination Workspace">
      {/* Native Fun2Learn CBT Header */}
      <header className="cbt-header">
        <div className="cbt-header-left">
          <div className="cbt-brand" aria-label="Fun2Learn by PlacePro">
            <span className="cbt-brand-mark" aria-hidden="true">F2L</span>
            <div className="cbt-brand-text">
              <strong>Fun2Learn</strong>
              <span>by PlacePro</span>
            </div>
          </div>
          <div className="cbt-header-divider" aria-hidden="true" />
          <div className="cbt-exam-meta">
            <h1 className="cbt-exam-title">{attempt.assessmentTitle}</h1>
            <span className="cbt-exam-topic">
              {attempt.topicTitle}
              {attempt.difficulty ? ` · ${attempt.difficulty}` : ""}
            </span>
          </div>
        </div>

        <div className="cbt-header-right">
          {!isCompleted && (
            <div className={`cbt-timer ${timerStateClass}`} role="timer" aria-live="off">
              <Icon name="clock" size={16} />
              <div className="cbt-timer-copy">
                <span className="cbt-timer-label">Time Left</span>
                <strong>{formatTimer(secondsLeft)}</strong>
              </div>
            </div>
          )}

          <span className={`status-badge ${attempt.examMode === "PRACTICE" ? "status-badge-muted" : "status-badge-blue"}`}>
            {attempt.examMode === "PRACTICE" ? "Practice Mode" : "Formal Exam"}
          </span>
          <span className={`status-badge ${examStatusTone}`}>{examStatusLabel}</span>

          <div className="cbt-candidate" title={candidateEmail || candidateName}>
            <span className="cbt-candidate-avatar" aria-hidden="true">
              <Icon name="user" size={15} />
            </span>
            <div className="cbt-candidate-info">
              <strong>{candidateName}</strong>
              {candidateEmail && <span>{candidateEmail}</span>}
            </div>
          </div>

          <button
            type="button"
            className="icon-button theme-button"
            aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
            onClick={toggleTheme}
          >
            <Icon name={theme === "light" ? "moon" : "sun"} size={17} />
          </button>

          <button
            type="button"
            className="icon-button cbt-mobile-palette-btn"
            aria-label="Toggle question palette"
            aria-expanded={mobilePaletteOpen}
            onClick={() => setMobilePaletteOpen((open) => !open)}
          >
            <Icon name="grid" size={17} />
          </button>

          <button type="button" className="rm-ghost-btn cbt-exit-btn" onClick={onExit}>
            <Icon name="arrowLeft" size={15} />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Main CBT Workspace: Question Area + Palette */}
      <div className="cbt-body">
        <div className="cbt-main">
          {error && (
            <div className="request-error cbt-alert" role="alert">
              <p>{error}</p>
            </div>
          )}

          {isFormalProctored && proctoringConsentGranted && (
            <div className="cbt-proctor-bar" role="status">
              <div className="cbt-proctor-info">
                {cameraStatus === "active" && cameraStream && (
                  <video ref={videoRef} autoPlay muted playsInline className="cbt-camera-preview" />
                )}
                <div>
                  <strong>
                    {cameraStatus === "active"
                      ? "Camera preview active (consent granted)"
                      : "Focus monitoring active"}
                  </strong>
                  <span>No face recognition or identity verification is performed. Tab switches logged: {proctoringWarnings}.</span>
                </div>
              </div>
              {cameraStatus === "active" && cameraStream && (
                <button
                  type="button"
                  className="secondary-button pr-row-btn"
                  onClick={() => {
                    cameraStream.getTracks().forEach((t) => t.stop());
                    setCameraStream(null);
                    setCameraStatus("stopped");
                    onLogProctoringEvent?.("CAMERA_STOPPED", "Student stopped camera preview");
                  }}
                >
                  Stop camera
                </button>
              )}
            </div>
          )}

          {isCompleted && (
            <section className="cbt-result-card" aria-label="Examination result summary">
              <div className="cbt-result-copy">
                <span className="eyebrow">Examination Result</span>
                <h2>{attempt.score} / {attempt.totalMarks} marks ({attempt.percentage}%)</h2>
                <p>
                  {attempt.status === "EXPIRED"
                    ? "Your examination was automatically submitted when time expired."
                    : "Your answers have been evaluated on the server."}
                  {negativePerWrong > 0 ? ` Negative marking: −${negativePerWrong} per incorrect objective answer.` : ""}
                </p>
              </div>
              <div className="cbt-result-actions">
                <button type="button" className="secondary-button" onClick={onRetryAssessment}>
                  <Icon name="refresh" size={15} />
                  <span>Retry Assessment</span>
                </button>
                <button type="button" className="primary-button" onClick={onExit}>
                  <span>Back to Assessments</span>
                </button>
              </div>
            </section>
          )}

          {activeQuestion && (
            <article className="cbt-question-card" aria-label={`Question ${currentIdx + 1}`}>
              <div className="cbt-question-header">
                <div className="cbt-q-title-row">
                  <span className="cbt-q-number">Question {currentIdx + 1} of {questions.length}</span>
                  <span className="status-badge status-badge-muted">{formatQuestionType(activeQuestion.questionType)}</span>
                  {activeIsMarked && !isCompleted && (
                    <span className="status-badge status-badge-warning">
                      <Icon name="flag" size={12} />
                      Marked for Review
                    </span>
                  )}
                </div>

                <div className="cbt-q-marking">
                  <span className="cbt-mark-positive">{formatMarksLabel(activeQuestion.marks)}</span>
                  <span className="cbt-mark-sep" aria-hidden="true">·</span>
                  <span className={negativePerWrong > 0 ? "cbt-mark-negative" : "cbt-mark-neutral"}>
                    {formatNegativeLabel(negativePerWrong)}
                  </span>
                </div>
              </div>

              <div className="cbt-question-body">
                <p className="cbt-question-prompt">{activeQuestion.prompt}</p>

                {activeQuestion.questionType === "SINGLE_MCQ" || (activeQuestion.questionType === "SCENARIO" && activeQuestion.options?.length > 0) ? (
                  <fieldset className="cbt-options" disabled={isCompleted}>
                    <legend className="sr-only">Select one option</legend>
                    {(activeQuestion.options || []).map((opt) => {
                      const selected = activeAnswer === opt.id;
                      const isCorrectOpt = isCompleted && String(activeQuestion.correctAnswer).toLowerCase() === opt.id;
                      const isWrongChoice = isCompleted && selected && activeQuestion.isCorrect === false;
                      return (
                        <label
                          key={opt.id}
                          className={`cbt-option${selected ? " is-selected" : ""}${isCorrectOpt ? " is-correct" : ""}${isWrongChoice ? " is-incorrect" : ""}`}
                        >
                          <input
                            type="radio"
                            name={`cbt-q-${activeQuestion.id}`}
                            value={opt.id}
                            checked={selected}
                            onChange={() => onDraftChange(activeQuestion.id, opt.id)}
                          />
                          <span className="cbt-option-key">{opt.id.toUpperCase()}</span>
                          <span className="cbt-option-label">{opt.label}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                ) : activeQuestion.questionType === "MULTIPLE_SELECT" ? (
                  <fieldset className="cbt-options" disabled={isCompleted}>
                    <legend className="sr-only">Select all options that apply</legend>
                    {(activeQuestion.options || []).map((opt) => {
                      const selectedArr = Array.isArray(activeAnswer) ? activeAnswer : [];
                      const checked = selectedArr.includes(opt.id);
                      const expectedArr = isCompleted && Array.isArray(activeQuestion.correctAnswer)
                        ? activeQuestion.correctAnswer.map((v) => String(v).toLowerCase())
                        : [];
                      const isCorrectOpt = isCompleted && expectedArr.includes(opt.id);
                      const isWrongChoice = isCompleted && checked && !isCorrectOpt;
                      return (
                        <label
                          key={opt.id}
                          className={`cbt-option${checked ? " is-selected" : ""}${isCorrectOpt ? " is-correct" : ""}${isWrongChoice ? " is-incorrect" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? selectedArr.filter((id) => id !== opt.id)
                                : [...selectedArr, opt.id];
                              onDraftChange(activeQuestion.id, next);
                            }}
                          />
                          <span className="cbt-option-key">{opt.id.toUpperCase()}</span>
                          <span className="cbt-option-label">{opt.label}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                ) : activeQuestion.questionType === "TRUE_FALSE" ? (
                  <fieldset className="cbt-options cbt-options-inline" disabled={isCompleted}>
                    <legend className="sr-only">Select True or False</legend>
                    {[{ id: true, label: "True", key: "T" }, { id: false, label: "False", key: "F" }].map((opt) => {
                      const selected = activeAnswer === opt.id;
                      const isCorrectOpt = isCompleted && Boolean(activeQuestion.correctAnswer) === opt.id;
                      const isWrongChoice = isCompleted && selected && activeQuestion.isCorrect === false;
                      return (
                        <label
                          key={opt.key}
                          className={`cbt-option${selected ? " is-selected" : ""}${isCorrectOpt ? " is-correct" : ""}${isWrongChoice ? " is-incorrect" : ""}`}
                        >
                          <input
                            type="radio"
                            name={`cbt-q-${activeQuestion.id}`}
                            checked={selected}
                            onChange={() => onDraftChange(activeQuestion.id, opt.id)}
                          />
                          <span className="cbt-option-key">{opt.key}</span>
                          <span className="cbt-option-label">{opt.label}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                ) : (
                  <div className="cbt-text-response">
                    <label htmlFor={`cbt-input-${activeQuestion.id}`}>
                      {activeQuestion.questionType === "NUMERICAL"
                        ? "Enter numeric answer"
                        : activeQuestion.questionType === "FILL_BLANK"
                          ? "Enter your answer"
                          : "Write your response"}
                    </label>
                    <textarea
                      id={`cbt-input-${activeQuestion.id}`}
                      rows={activeQuestion.questionType === "NUMERICAL" || activeQuestion.questionType === "FILL_BLANK" ? 2 : 6}
                      value={activeAnswer ?? ""}
                      disabled={isCompleted}
                      onChange={(event) => onDraftChange(activeQuestion.id, event.target.value)}
                      placeholder={
                        activeQuestion.questionType === "NUMERICAL"
                          ? "Type a number..."
                          : "Type your response..."
                      }
                    />
                  </div>
                )}

                {isCompleted && (
                  <div
                    className={`pr-feedback cbt-review-feedback ${
                      activeQuestion.isCorrect === true
                        ? "pr-feedback-success"
                        : activeQuestion.isCorrect === false
                          ? "pr-feedback-warning"
                          : "cbt-feedback-info"
                    }`}
                    role="status"
                  >
                    <Icon
                      name={activeQuestion.isCorrect === true ? "checkCircle" : activeQuestion.isCorrect === null ? "info" : "alertCircle"}
                      size={18}
                    />
                    <div>
                      <strong>
                        {activeQuestion.isCorrect === true
                          ? "Correct"
                          : activeQuestion.isCorrect === false
                            ? (hasAnswerValue(activeQuestion.studentAnswer) ? "Incorrect" : "Unanswered")
                            : "Saved for review"}
                        {" · "}
                        {activeQuestion.marksAwarded > 0 ? `+${activeQuestion.marksAwarded}` : activeQuestion.marksAwarded} / {activeQuestion.marks} marks
                      </strong>
                      {formatExpectedAnswer(activeQuestion) && (
                        <p className="cbt-correct-ans">
                          <strong>Correct answer: </strong>
                          {formatExpectedAnswer(activeQuestion)}
                        </p>
                      )}
                      <p>{activeQuestion.explanation || activeQuestion.feedback}</p>
                    </div>
                  </div>
                )}
              </div>

              {!isCompleted && savingState && (
                <div className="cbt-save-indicator" aria-live="polite">
                  {savingState}
                </div>
              )}
            </article>
          )}
        </div>

        {/* Question Palette Sidebar (desktop sticky, mobile collapsible) */}
        <aside
          className={`cbt-palette-panel${mobilePaletteOpen ? " is-open" : ""}`}
          aria-label="Question navigation palette"
        >
          <div className="cbt-palette-header">
            <div>
              <h2>Question Palette</h2>
              <span>{paletteStats.total} questions</span>
            </div>
            <button
              type="button"
              className="icon-button cbt-palette-close"
              aria-label="Close question palette"
              onClick={() => setMobilePaletteOpen(false)}
            >
              <Icon name="x" size={16} />
            </button>
          </div>

          <div className="cbt-palette-grid" role="tablist" aria-label="Jump to question">
            {questions.map((q, idx) => {
              const stateClass = getQuestionStateClass(q, idx);
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Question ${idx + 1}: ${getQuestionStateLabel(q, idx)}`}
                  className={`cbt-pal-btn ${stateClass}${isCurrent ? " is-current" : ""}`}
                  onClick={() => {
                    onSelectQuestion(idx);
                    setMobilePaletteOpen(false);
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Clearly visible status legend with live counts */}
          <div className="cbt-legend" aria-label="Question status legend">
            {isCompleted ? (
              <>
                <div className="cbt-legend-item">
                  <span className="cbt-legend-swatch cbt-pal-correct" />
                  <span>Correct</span>
                  <strong>{questions.filter((q) => q.isCorrect === true).length}</strong>
                </div>
                <div className="cbt-legend-item">
                  <span className="cbt-legend-swatch cbt-pal-wrong" />
                  <span>Incorrect</span>
                  <strong>{questions.filter((q) => q.isCorrect === false && hasAnswerValue(q.studentAnswer)).length}</strong>
                </div>
                <div className="cbt-legend-item">
                  <span className="cbt-legend-swatch cbt-pal-not-visited" />
                  <span>Unanswered</span>
                  <strong>{questions.filter((q) => !hasAnswerValue(q.studentAnswer)).length}</strong>
                </div>
              </>
            ) : (
              <>
                <div className="cbt-legend-item">
                  <span className="cbt-legend-swatch cbt-pal-answered" />
                  <span>Answered</span>
                  <strong>{paletteStats.answered}</strong>
                </div>
                <div className="cbt-legend-item">
                  <span className="cbt-legend-swatch cbt-pal-unanswered" />
                  <span>Unanswered</span>
                  <strong>{paletteStats.unanswered}</strong>
                </div>
                <div className="cbt-legend-item">
                  <span className="cbt-legend-swatch cbt-pal-not-visited" />
                  <span>Not Visited</span>
                  <strong>{paletteStats.notVisited}</strong>
                </div>
                <div className="cbt-legend-item">
                  <span className="cbt-legend-swatch cbt-pal-marked" />
                  <span>Marked for Review</span>
                  <strong>{paletteStats.markedOnly}</strong>
                </div>
                {paletteStats.answeredAndMarked > 0 && (
                  <div className="cbt-legend-item">
                    <span className="cbt-legend-swatch cbt-pal-answered-marked" />
                    <span>Answered &amp; Review</span>
                    <strong>{paletteStats.answeredAndMarked}</strong>
                  </div>
                )}
              </>
            )}
          </div>

          {!isCompleted && (
            <div className="cbt-palette-footer">
              <button
                type="button"
                className="primary-button full-width"
                disabled={submitting}
                onClick={() => setConfirmSubmitOpen(true)}
              >
                Submit Examination
              </button>
            </div>
          )}
        </aside>

        {mobilePaletteOpen && (
          <button
            type="button"
            className="cbt-palette-backdrop"
            aria-label="Close question palette"
            onClick={() => setMobilePaletteOpen(false)}
          />
        )}
      </div>

      {/* CBT Footer Controls */}
      <footer className="cbt-footer">
        <div className="cbt-footer-left">
          <button
            type="button"
            className="secondary-button"
            disabled={isFirst}
            onClick={() => onSelectQuestion(Math.max(0, currentIdx - 1))}
          >
            <Icon name="arrowLeft" size={15} />
            <span>Previous</span>
          </button>

          {!isCompleted && activeQuestion && (
            <>
              <button
                type="button"
                className="secondary-button"
                disabled={!hasAnswerValue(activeAnswer) || submitting}
                onClick={() => onClearResponse(activeQuestion.id)}
              >
                <span>Clear Response</span>
              </button>

              <button
                type="button"
                className="secondary-button cbt-btn-review"
                disabled={submitting}
                onClick={() => onMarkReviewAndNext(activeQuestion.id)}
              >
                <Icon name="flag" size={14} />
                <span>Mark for Review &amp; Next</span>
              </button>
            </>
          )}
        </div>

        <div className="cbt-footer-right">
          {!isCompleted && activeQuestion ? (
            <>
              <button
                type="button"
                className="primary-button"
                disabled={submitting}
                onClick={() => onSaveAndNext(activeQuestion.id)}
              >
                <span>{isLast ? "Save Response" : "Save & Next"}</span>
                {!isLast && <Icon name="arrowRight" size={15} />}
              </button>
              <button
                type="button"
                className="cbt-submit-btn"
                disabled={submitting}
                onClick={() => setConfirmSubmitOpen(true)}
              >
                Submit Examination
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="primary-button"
                disabled={isLast}
                onClick={() => onSelectQuestion(Math.min(questions.length - 1, currentIdx + 1))}
              >
                <span>Next</span>
                <Icon name="arrowRight" size={15} />
              </button>
              <button type="button" className="secondary-button" onClick={onExit}>
                Done Reviewing
              </button>
            </>
          )}
        </div>
      </footer>

      {/* Transparent Proctoring Consent Modal */}
      {isFormalProctored && !proctoringConsentGranted && (
        <div className="cbt-modal-backdrop" role="presentation">
          <div className="cbt-modal" role="dialog" aria-modal="true" aria-labelledby="cbt-consent-title">
            <h2 id="cbt-consent-title">Formal Examination Monitoring</h2>
            <p>
              This timed examination supports transparent camera preview and tab-switch logging. No video is recorded, and no face recognition or identity verification is performed.
            </p>
            <div className="cbt-modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  onGrantProctoringConsent?.();
                  onLogProctoringEvent?.("CAMERA_DENIED", "Student continued without camera");
                }}
              >
                Continue without camera
              </button>
              <button type="button" className="primary-button" onClick={enableCameraWithConsent}>
                Enable camera &amp; start
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Submit Confirmation Modal */}
      {confirmSubmitOpen && (
        <div className="cbt-modal-backdrop" role="presentation" onClick={() => setConfirmSubmitOpen(false)}>
          <div
            className="cbt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cbt-submit-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="cbt-submit-title">Submit Examination?</h2>
            <p>Review your progress below. Once submitted, your answers cannot be modified.</p>

            <dl className="cbt-modal-stats">
              <div>
                <dt>Answered</dt>
                <dd>{paletteStats.answered + paletteStats.answeredAndMarked}</dd>
              </div>
              <div>
                <dt>Marked for Review</dt>
                <dd>{paletteStats.markedTotal}</dd>
              </div>
              <div>
                <dt>Unanswered</dt>
                <dd>{paletteStats.unanswered}</dd>
              </div>
              <div>
                <dt>Not Visited</dt>
                <dd>{paletteStats.notVisited}</dd>
              </div>
            </dl>

            <div className="cbt-modal-actions">
              <button type="button" className="secondary-button" onClick={() => setConfirmSubmitOpen(false)}>
                Continue Examination
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={submitting}
                onClick={() => {
                  setConfirmSubmitOpen(false);
                  onSubmitExam(false);
                }}
              >
                {submitting ? "Submitting..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
