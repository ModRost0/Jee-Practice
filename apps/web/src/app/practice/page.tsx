"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const API = "http://127.0.0.1:8000/api/v1";

type Option = { key: string; text: string };
type PracticeQuestion = {
  id: string;
  extracted_text: string;
  question_type: string;
  subject: string | null;
  chapter: string | null;
  options: string;
};
type AttemptResult = { scored: boolean; is_correct: boolean | null; message: string };
type Stats = {
  reviewed_questions: number;
  attempts: number;
  correct: number;
  incorrect: number;
  unscored: number;
  accuracy_percent: number | null;
};

export default function PracticePage() {
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [numericalAnswer, setNumericalAnswer] = useState("");
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [startedAt, setStartedAt] = useState(Date.now());

  const question = questions[index];
  const options = useMemo<Option[]>(() => {
    if (!question?.options) return [];
    try { return JSON.parse(question.options) as Option[]; }
    catch { return []; }
  }, [question]);

  const loadStats = useCallback(async () => {
    try {
      const response = await fetch(API + "/documents/practice/stats");
      if (response.ok) setStats(await response.json());
    } catch { /* Local engine status is shown by the question loader. */ }
  }, []);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(API + "/documents/practice/questions?limit=10");
      if (!response.ok) throw new Error("Could not load your reviewed questions.");
      const items = await response.json() as PracticeQuestion[];
      setQuestions(items);
      setIndex(0);
      setSelected([]);
      setNumericalAnswer("");
      setResult(null);
      setStartedAt(Date.now());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Local practice service unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuestions();
    void loadStats();
  }, [loadQuestions, loadStats]);

  function toggleOption(key: string) {
    if (question?.question_type === "multiple_correct") {
      setSelected((current) => current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key]);
    } else {
      setSelected([key]);
    }
  }

  async function submitAnswer() {
    if (!question) return;
    const responseText = ["numerical", "integer"].includes(question.question_type)
      ? numericalAnswer.trim()
      : selected.slice().sort().join(",");
    if (!responseText) return;

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(API + "/documents/practice/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question_id: question.id,
          response: responseText,
          time_spent_seconds: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail ?? "Could not save this attempt.");
      setResult(payload as AttemptResult);
      await loadStats();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this attempt.");
    } finally {
      setSubmitting(false);
    }
  }

  function nextQuestion() {
    setIndex((current) => current + 1);
    setSelected([]);
    setNumericalAnswer("");
    setResult(null);
    setStartedAt(Date.now());
  }

  const isNumerical = question && ["numerical", "integer"].includes(question.question_type);
  const answerReady = isNumerical ? numericalAnswer.trim().length > 0 : selected.length > 0;

  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div><a href="/" className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">JEE Question Intelligence</a><h1 className="mt-1 text-xl font-semibold">Practice session</h1></div>
          <a href="/" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Back to library</a>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-7">
        <section className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Reviewed questions</p><p className="mt-1 text-2xl font-semibold">{stats?.reviewed_questions ?? "—"}</p></div>
          <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Attempts</p><p className="mt-1 text-2xl font-semibold">{stats?.attempts ?? "—"}</p></div>
          <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Correct</p><p className="mt-1 text-2xl font-semibold">{stats?.correct ?? "—"}</p></div>
          <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Accuracy</p><p className="mt-1 text-2xl font-semibold">{stats?.accuracy_percent == null ? "—" : String(stats.accuracy_percent) + "%"}</p></div>
        </section>

        {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
        {loading ? <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading your local question bank…</div>
          : !question || index >= questions.length ? <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <h2 className="text-xl font-semibold">{questions.length ? "Practice set completed" : "No reviewed questions yet"}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">{questions.length ? "You reached the end of this practice set. Your attempts have been saved locally." : "Import a PDF, review its detected questions, add their options and mark them as reviewed before starting practice."}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3"><button onClick={() => void loadQuestions()} className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white">Load another set</button><a href="/" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">Go to question library</a></div>
          </section>
          : <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Question {index + 1} of {questions.length}</p><h2 className="mt-1 text-lg font-semibold">{question.subject || "Uncategorised"}{question.chapter ? " · " + question.chapter : ""}</h2></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{question.question_type.replaceAll("_", " ")}</span></div>
            <div className="mt-5 whitespace-pre-wrap text-base leading-8">{question.extracted_text}</div>
            <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2"><img src={API + "/documents/questions/" + question.id + "/image"} alt="Original question crop" className="mx-auto max-h-[420px] max-w-full object-contain" /></div>
            {isNumerical ? <label className="mt-5 block max-w-sm text-sm font-medium">Your numerical answer<input value={numericalAnswer} onChange={(event) => setNumericalAnswer(event.target.value)} disabled={Boolean(result)} placeholder="Enter your answer" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" /></label>
              : <div className="mt-5 space-y-2"><h3 className="text-sm font-semibold">{question.question_type === "multiple_correct" ? "Select all correct options" : "Choose one option"}</h3>{options.map((option) => <button key={option.key} disabled={Boolean(result)} onClick={() => toggleOption(option.key)} className={"flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm " + (selected.includes(option.key) ? "border-blue-400 bg-blue-50" : "border-slate-200 hover:bg-slate-50")}><span className="font-semibold">{option.key}.</span><span>{option.text}</span></button>)}</div>}
            {result ? <div className={"mt-5 rounded-lg p-4 " + (result.is_correct === true ? "bg-emerald-50 text-emerald-800" : result.is_correct === false ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-900")}><p className="font-semibold">{result.is_correct === true ? "Correct" : result.is_correct === false ? "Not correct" : "Attempt saved — not scored"}</p><p className="mt-1 text-sm">{result.message}</p><button onClick={nextQuestion} className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Next question</button></div>
              : <button onClick={() => void submitAnswer()} disabled={!answerReady || submitting} className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{submitting ? "Saving…" : "Submit answer"}</button>}
          </section>}
      </div>
    </main>
  );
}
