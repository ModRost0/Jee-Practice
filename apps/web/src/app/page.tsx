import Link from "next/link";

const capabilities = [
  ["PDF ingestion", "Upload question banks and preserve source-page imagery."],
  ["Question library", "Organise questions by subject, chapter, topic, and format."],
  ["Practice and exams", "Build focused practice sets and timed examination sessions."],
  ["Performance insights", "Track real attempts, accuracy, and revision priorities."],
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8">
      <header className="flex items-center justify-between border-b border-slate-200 pb-5">
        <Link href="/" className="font-semibold tracking-tight">JEE Question Intelligence</Link>
        <span className="text-sm text-slate-500">Development foundation</span>
      </header>
      <section className="grid flex-1 content-center gap-8 py-20 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-blue-700">Built for serious preparation</p>
          <h1 className="max-w-2xl text-5xl font-semibold leading-tight tracking-tight">Your JEE questions, organised into a system.</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">A platform foundation for turning PDF question banks into a searchable, reviewable library and measurable practice workflow.</p>
          <p className="mt-8 inline-flex rounded-lg bg-slate-900 px-5 py-3 text-sm font-medium text-white">Milestone 1 foundation is underway</p>
        </div>
        <div className="grid gap-3 self-center">
          {capabilities.map(([title, description]) => (
            <article key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="border-t border-slate-200 py-5 text-xs text-slate-500">Early development build · No sample performance data is fabricated.</footer>
    </main>
  );
}
