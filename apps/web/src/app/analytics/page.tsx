"use client";

import { useEffect, useState } from "react";

const API = "http://127.0.0.1:8000/api/v1";
type Stats = {
  reviewed_questions: number; attempts: number; correct: number;
  incorrect: number; unscored: number; accuracy_percent: number | null;
};
type ChapterStat = {
  subject: string; chapter: string; attempts: number;
  correct: number; incorrect: number; unscored: number; accuracy_percent: number | null;
};
type Mistake = {
  id: string; extracted_text: string; image_path: string; subject: string | null;
  chapter: string | null; question_type: string; last_attempted: string;
};

export default function AnalyticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [chapters, setChapters] = useState<ChapterStat[]>([]);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(API + "/documents/practice/stats").then((response) => response.json()),
      fetch(API + "/documents/practice/analytics").then((response) => response.json()),
      fetch(API + "/documents/practice/mistakes").then((response) => response.json()),
    ]).then(([summary, analytics, review]) => {
      setStats(summary as Stats);
      setChapters((analytics.chapters ?? []) as ChapterStat[]);
      setMistakes(review as Mistake[]);
    }).catch(() => setError("The local document engine is unavailable."));
  }, []);

  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div><a href="/" className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">JEE Question Intelligence</a><h1 className="mt-1 text-xl font-semibold">Performance & mistakes</h1></div>
          <nav className="flex gap-2"><a href="/practice" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Practice</a><a href="/" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Library</a></nav>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-7 px-6 py-7">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Reviewed", stats?.reviewed_questions],
            ["Attempts", stats?.attempts],
            ["Correct", stats?.correct],
            ["Incorrect", stats?.incorrect],
            ["Unscored", stats?.unscored],
            ["Accuracy", stats?.accuracy_percent == null ? "—" : String(stats.accuracy_percent) + "%"],
          ].map(([label, value]) => <div key={String(label)} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold">{value ?? "—"}</p></div>)}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">Chapter performance</h2>
          {chapters.length === 0 ? <p className="mt-3 text-sm text-slate-500">No scored attempts yet. Chapter statistics appear after you practise reviewed questions.</p>
            : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="pb-3 pr-4">Subject</th><th className="pb-3 pr-4">Chapter</th><th className="pb-3 pr-4">Attempts</th><th className="pb-3 pr-4">Correct</th><th className="pb-3 pr-4">Incorrect</th><th className="pb-3">Accuracy</th></tr></thead><tbody>{chapters.map((item) => <tr key={item.subject + item.chapter} className="border-b border-slate-100"><td className="py-3 pr-4">{item.subject}</td><td className="py-3 pr-4">{item.chapter}</td><td className="py-3 pr-4">{item.attempts}</td><td className="py-3 pr-4">{item.correct ?? 0}</td><td className="py-3 pr-4">{item.incorrect ?? 0}</td><td className="py-3">{item.accuracy_percent == null ? "—" : String(item.accuracy_percent) + "%"}</td></tr>)}</tbody></table></div>}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Mistake notebook</h2><span className="text-xs text-slate-500">{mistakes.length} questions</span></div>
          {mistakes.length === 0 ? <p className="mt-3 text-sm text-slate-500">No incorrect attempts recorded. Questions you answer incorrectly will appear here.</p>
            : <div className="mt-4 space-y-4">{mistakes.map((item) => <article key={item.id} className="grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-[minmax(0,1fr)_220px]"><div><p className="text-xs font-semibold text-rose-700">{item.subject || "Uncategorised"}{item.chapter ? " · " + item.chapter : ""}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-7">{item.extracted_text}</p><p className="mt-2 text-xs text-slate-500">Last incorrect attempt: {new Date(item.last_attempted).toLocaleString()}</p></div><img src={API + "/documents/questions/" + item.id + "/image"} alt="Question crop for mistake review" loading="lazy" className="max-h-[260px] w-full rounded-lg border border-slate-200 bg-slate-50 object-contain" /></article>)}</div>}
        </section>
      </div>
    </main>
  );
}
