"use client";

import { FormEvent, useEffect, useState } from "react";

const API = "http://127.0.0.1:8000/api/v1";
type LibraryQuestion = {
  id: string;
  extracted_text: string;
  question_type: string;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  examination: string | null;
  year: number | null;
  difficulty: string | null;
  options: string;
};

export default function LibraryPage() {
  const [items, setItems] = useState<LibraryQuestion[]>([]);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function search(event?: FormEvent) {
    event?.preventDefault();
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (query.trim()) params.set("query", query.trim());
    if (subject.trim()) params.set("subject", subject.trim());
    if (chapter.trim()) params.set("chapter", chapter.trim());
    try {
      const response = await fetch(API + "/documents/library/questions?" + params.toString());
      if (!response.ok) throw new Error("Could not load the local question library.");
      setItems(await response.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Local engine unavailable.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void search(); }, []);

  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div><a href="/" className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">JEE Question Intelligence</a><h1 className="mt-1 text-xl font-semibold">Question library</h1></div>
          <nav className="flex gap-2"><a href="/practice" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Practice</a><a href="/analytics" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Analytics</a><a href="/" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Import PDFs</a></nav>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-7">
        <form onSubmit={search} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-[2fr_1fr_1fr_auto]">
          <label className="text-sm font-medium">Search text<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a question or concept" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>
          <label className="text-sm font-medium">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Physics" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>
          <label className="text-sm font-medium">Chapter<input value={chapter} onChange={(event) => setChapter(event.target.value)} placeholder="Electrostatics" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>
          <button className="self-end rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white">Search</button>
        </form>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="flex items-center justify-between"><h2 className="font-semibold">Reviewed questions</h2><span className="text-sm text-slate-500">{items.length} results (maximum 100)</span></div>
        {loading ? <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Searching local question bank…</div>
          : items.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><h2 className="font-semibold">No reviewed questions found</h2><p className="mt-2 text-sm text-slate-500">Import a PDF and mark candidate questions as reviewed first.</p><a href="/" className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Import question bank</a></div>
          : <div className="space-y-4">{items.map((item, index) => {
            let options: Array<{key:string;text:string}> = [];
            try { options = JSON.parse(item.options || "[]") as Array<{key:string;text:string}>; } catch { options = []; }
            return <article key={item.id} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-[minmax(0,1fr)_260px]">
              <div><div className="mb-3 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-800">{item.subject || "Uncategorised"}</span>{item.chapter && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{item.chapter}</span>}<span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{item.question_type.replaceAll("_", " ")}</span></div><h3 className="text-sm font-semibold">Question {index + 1}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-7">{item.extracted_text}</p>{options.length > 0 && <ul className="mt-3 grid gap-2 sm:grid-cols-2">{options.map((option) => <li key={option.key} className="rounded-lg bg-slate-50 p-2 text-sm"><b className="mr-2">{option.key}.</b>{option.text}</li>)}</ul>}</div>
              <img src={API + "/documents/questions/" + item.id + "/image"} alt="Original question crop" loading="lazy" className="max-h-[320px] w-full rounded-lg border border-slate-200 bg-slate-50 object-contain" />
            </article>;
          })}</div>}
      </div>
    </main>
  );
}
