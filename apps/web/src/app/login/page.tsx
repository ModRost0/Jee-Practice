import { signIn, signUp } from "./actions";
type Props = { searchParams: Promise<{ error?: string; message?: string; reason?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <a href="/" className="text-sm font-semibold text-blue-700">JEE Question Intelligence</a>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">Sign in to your workspace</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">Your question library and study history are private to your account.</p>
      {params.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">We could not complete that request. Check your details and try again.</p>}
      {params.message === "check-email" && <p className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Check your email for the account confirmation link.</p>}
      {params.reason === "configuration" && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Configure Supabase before signing in.</p>}
      <form action={signIn} className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <label className="block text-sm font-medium">Email<input required type="email" name="email" autoComplete="email" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="block text-sm font-medium">Password<input required type="password" name="password" autoComplete="current-password" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <button className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white">Sign in</button>
      </form>
      <form action={signUp} className="mt-4 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">Create an account</h2>
        <p className="mt-1 text-sm text-slate-600">Use an email address and a password of at least 8 characters.</p>
        <label className="mt-4 block text-sm font-medium">Email<input required type="email" name="email" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="mt-3 block text-sm font-medium">Password<input required minLength={8} type="password" name="password" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <button className="mt-4 w-full rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold">Create account</button>
      </form>
    </main>
  );
}
