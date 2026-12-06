import { signOut } from "@/app/login/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-8">
      <header className="flex items-center justify-between border-b border-slate-200 pb-5">
        <div><p className="text-sm font-semibold text-blue-700">JEE Question Intelligence</p><h1 className="mt-1 text-2xl font-semibold">Your workspace</h1></div>
        <form action={signOut}><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Sign out</button></form>
      </header>
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-sm text-slate-500">Signed in as</p><p className="mt-1 font-medium">{user?.email ?? "Authenticated user"}</p>
        <h2 className="mt-8 text-lg font-semibold">Document library</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Your account-protected workspace is connected. PDF upload, extraction jobs, and question review are the next implementation layer.</p>
        <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No documents yet.</div>
      </section>
    </main>
  );
}
