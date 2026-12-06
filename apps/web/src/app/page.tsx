"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const API = "http://127.0.0.1:8000/api/v1";
type DocumentItem = { id: string; filename: string; page_count: number; question_count: number; status: string; created_at: string };
type QuestionItem = {
  id: string; sequence_number: number; page_number: number; extracted_text: string;
  review_status: string; options: string; subject: string | null; chapter: string | null;
  question_type: string; answer_key: string | null; answer_verified: number;
};
type PageItem = { page_number: number; extracted_text: string };

export default function HomePage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocument, setSelectedDocument] = useState("");
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState("");
  const [editedText, setEditedText] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [questionType, setQuestionType] = useState("single_correct");
  const [answerKey, setAnswerKey] = useState("");
  const [answerVerified, setAnswerVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Starting local workspace…");
  const [connected, setConnected] = useState(false);

  const currentQuestion = useMemo(
    () => questions.find((question) => question.id === selectedQuestion),
    [questions, selectedQuestion],
  );
  const detectedOptions = useMemo(() => {
    if (!currentQuestion?.options) return [];
    try {
      return JSON.parse(currentQuestion.options) as Array<{ key: string; text: string }>;
    } catch {
      return [];
    }
  }, [currentQuestion]);

  const loadDocuments = useCallback(async () => {
    try {
      const response = await fetch(`${API}/documents`);
      if (!response.ok) throw new Error("Local engine is unavailable.");
      setDocuments(await response.json());
      setConnected(true);
      setMessage("Everything is stored on this computer.");
    } catch {
      setConnected(false);
      setMessage("Local engine not running. Start the Python service using the instructions below.");
    }
  }, []);

  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  useEffect(() => {
    if (!selectedDocument) { setQuestions([]); setSelectedQuestion(""); return; }
    let active = true;
    fetch(`${API}/documents/${selectedDocument}/questions`)
      .then((response) => {
        if (!response.ok) throw new Error("Could not load questions.");
        return response.json() as Promise<QuestionItem[]>;
      })
      .then((items) => {
        if (!active) return;
        setQuestions(items);
        setSelectedQuestion(items[0]?.id ?? "");
      })
      .catch(() => { if (active) setMessage("Could not load questions for this PDF."); });
    return () => { active = false; };
  }, [selectedDocument]);

  useEffect(() => {
    if (!selectedDocument) { setPages([]); return; }
    let active = true;
    fetch(`${API}/documents/${selectedDocument}/pages`)
      .then((response) => {
        if (!response.ok) throw new Error("Could not load source pages.");
        return response.json() as Promise<PageItem[]>;
      })
      .then((items) => { if (active) setPages(items); })
      .catch(() => { if (active) setPages([]); });
    return () => { active = false; };
  }, [selectedDocument]);

  useEffect(() => {
    setEditedText(currentQuestion?.extracted_text ?? "");
    setSubject(currentQuestion?.subject ?? "");
    setChapter(currentQuestion?.chapter ?? "");
    setQuestionType(currentQuestion?.question_type ?? "single_correct");
    setAnswerKey(currentQuestion?.answer_key ?? "");
    setAnswerVerified(Boolean(currentQuestion?.answer_verified));
  }, [currentQuestion]);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem("pdf") as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage("Reading and processing PDF locally…");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(`${API}/documents`, { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail ?? "PDF processing failed.");
      await loadDocuments();
      setSelectedDocument(result.id);
      setMessage(`Processed ${result.page_count} pages and detected ${result.question_count} candidate question regions.`);
      form.reset();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function saveQuestion() {
    if (!currentQuestion) return;
    setBusy(true);
    try {
      const response = await fetch(`${API}/documents/questions/${currentQuestion.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extracted_text: editedText,
          review_status: "reviewed",
          subject: subject.trim() || null,
          chapter: chapter.trim() || null,
          question_type: questionType,
          answer_key: answerKey.trim() || null,
          answer_verified: answerVerified,
        }),
      });
      if (!response.ok) throw new Error("Could not save this question.");
      setQuestions((items) => items.map((item) => item.id === currentQuestion.id
        ? {
            ...item, extracted_text: editedText, review_status: "reviewed",
            subject: subject.trim() || null, chapter: chapter.trim() || null,
            question_type: questionType, answer_key: answerKey.trim() || null,
            answer_verified: answerVerified ? 1 : 0,
          } : item));
      setMessage("Question saved to your local library.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed.");
    } finally { setBusy(false); }
  }

  async function removeDocument(id: string) {
    if (!window.confirm("Delete this PDF and all questions extracted from it?")) return;
    const response = await fetch(`${API}/documents/${id}`, { method: "DELETE" });
    if (!response.ok) { setMessage("Could not delete the PDF."); return; }
    if (selectedDocument === id) setSelectedDocument("");
    await loadDocuments();
    setMessage("PDF and its extracted data were deleted from this computer.");
  }

  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">JEE Question Intelligence</p><h1 className="mt-1 text-xl font-semibold">Local study workspace</h1></div>
          <div className="flex items-center gap-2"><a href="/library" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Question library</a><a href="/practice" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Practice</a><a href="/analytics" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Analytics</a><div className={`rounded-full px-3 py-1.5 text-xs font-semibold ${connected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{connected ? "● Offline engine connected" : "○ Engine disconnected"}</div></div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-7 lg:grid-cols-[330px_1fr]">
        <aside className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">Import a question bank</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">PDFs are processed on this computer. Page images are preserved so you can compare extraction with the original.</p>
            <form onSubmit={upload} className="mt-4 space-y-3">
              <input name="pdf" type="file" accept="application/pdf,.pdf" required disabled={!connected || busy} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium" />
              <button disabled={!connected || busy} className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">{busy ? "Working…" : "Process PDF locally"}</button>
            </form>
            <p className="mt-3 text-xs leading-5 text-slate-500">Limits: 50 MB and 500 pages per PDF. Scanned pages use optional local Tesseract OCR when installed; otherwise their page images are still preserved.</p>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Your PDFs</h2><span className="text-xs text-slate-500">{documents.length} files</span></div>
            {documents.length === 0 ? <p className="mt-4 text-sm text-slate-500">Your library is empty. Import a PDF to begin.</p> : <ul className="mt-3 space-y-2">
              {documents.map((document) => <li key={document.id} className={`rounded-lg border p-3 ${selectedDocument === document.id ? "border-blue-300 bg-blue-50" : "border-slate-200"}`}>
                <button onClick={() => setSelectedDocument(document.id)} className="w-full text-left"><span className="block break-words text-sm font-medium">{document.filename}</span><span className="mt-1 block text-xs text-slate-500">{document.page_count} pages · {document.question_count} candidates</span></button>
                <button onClick={() => void removeDocument(document.id)} className="mt-2 text-xs text-red-700">Delete PDF</button>
              </li>)}
            </ul>}
          </section>
        </aside>

        <section className="min-w-0 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-700">{message}</p></div>
          {!selectedDocument ? <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><div className="text-4xl">▤</div><h2 className="mt-4 text-lg font-semibold">Your question library starts here</h2><p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Import a PDF. The local engine will extract page text, preserve page images, and create candidate question crops for review.</p></div> : <div className="grid min-w-0 gap-5 xl:grid-cols-[250px_1fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="font-semibold">Detected questions</h2>
              <p className="mt-1 text-xs text-slate-500">Candidates require your verification.</p>
              <ul className="mt-3 max-h-[650px] space-y-2 overflow-y-auto">
                {questions.map((question) => <li key={question.id}><button onClick={() => setSelectedQuestion(question.id)} className={`w-full rounded-lg border p-3 text-left ${selectedQuestion === question.id ? "border-blue-300 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}><span className="block text-sm font-medium">Question {question.sequence_number}</span><span className="mt-1 block text-xs text-slate-500">Page {question.page_number} · {question.review_status.replace("_", " ")}</span></button></li>)}
              </ul>
              {questions.length === 0 && <p className="mt-4 text-sm text-slate-500">No question candidates detected. Use the original pages below to inspect this PDF.</p>}
            </div>
            {currentQuestion ? <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Review question {currentQuestion.sequence_number}</h2><p className="mt-1 text-xs text-slate-500">Source page {currentQuestion.page_number} · Original crop</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">{currentQuestion.review_status.replace("_", " ")}</span></div>
              <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2"><img src={`${API}/documents/questions/${currentQuestion.id}/image`} alt={`Original crop for question ${currentQuestion.sequence_number}`} className="mx-auto max-h-[440px] max-w-full object-contain" /></div>
              {detectedOptions.length > 0 && <section className="mt-5"><h3 className="text-sm font-semibold">Detected answer choices</h3><ul className="mt-2 grid gap-2 sm:grid-cols-2">{detectedOptions.map((option) => <li key={option.key} className="rounded-lg border border-slate-200 p-3 text-sm"><span className="mr-2 font-semibold">{option.key}.</span>{option.text}</li>)}</ul><p className="mt-2 text-xs text-slate-500">Automatically detected choices. Verify them against the original crop.</p></section>}
              <label className="mt-5 block text-sm font-semibold">Extracted question text <span className="font-normal text-slate-500">— edit OCR/text extraction before saving</span><textarea value={editedText} onChange={(event) => setEditedText(event.target.value)} rows={12} className="mt-2 w-full rounded-lg border border-slate-300 p-3 font-mono text-sm leading-6 outline-none focus:border-blue-500" /></label>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Physics, Chemistry, Mathematics" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>
                <label className="text-sm font-medium">Chapter<input value={chapter} onChange={(event) => setChapter(event.target.value)} placeholder="e.g. Limits and Continuity" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>
                <label className="text-sm font-medium">Question type<select value={questionType} onChange={(event) => setQuestionType(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"><option value="single_correct">Single correct</option><option value="multiple_correct">Multiple correct</option><option value="numerical">Numerical</option><option value="integer">Integer</option><option value="matching">Matching</option><option value="comprehension">Comprehension</option><option value="assertion_reason">Assertion–Reason</option><option value="matrix">Matrix</option></select></label>
                <label className="text-sm font-medium">Answer key<input value={answerKey} onChange={(event) => setAnswerKey(event.target.value)} placeholder="e.g. B or A,C or 2.5" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>
              </div>
              <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={answerVerified} onChange={(event) => setAnswerVerified(event.target.checked)} disabled={!answerKey.trim()} className="mt-1" /><span><span className="font-medium">I verified this answer key against a trusted solution.</span><span className="block text-xs text-slate-500">Only verified keys are used to mark practice answers correct or incorrect.</span></span></label>
              <button onClick={() => void saveQuestion()} disabled={busy || !editedText.trim()} className="mt-4 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">Save reviewed question</button>
            </article> : <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Select a detected question to review it.</div>}
          </div>}
          {selectedDocument && pages.length > 0 && <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Original PDF pages</h2><span className="text-xs text-slate-500">{pages.length} pages · showing first 12</span></div>
            <div className="mt-4 grid max-h-[620px] grid-cols-1 gap-4 overflow-y-auto sm:grid-cols-2">
              {pages.slice(0, 12).map((page) => <figure key={page.page_number} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                <figcaption className="mb-2 text-xs font-medium text-slate-600">Page {page.page_number}</figcaption>
                <img src={`${API}/documents/${selectedDocument}/pages/${page.page_number}/image`} alt={`Original PDF page ${page.page_number}`} loading="lazy" className="mx-auto max-h-[440px] max-w-full object-contain" />
              </figure>)}
            </div>
          </section>}
        </section>
      </div>
      <footer className="mx-auto max-w-7xl px-6 pb-8 text-xs text-slate-500">Local-only mode · No login · No cloud sync · Your data lives in the local data folder.</footer>
    </main>
  );
}
