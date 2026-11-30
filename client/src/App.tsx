export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 text-slate-900">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold tracking-wide text-indigo-600">PASSNOTE</p>
        <h1 className="mt-3 text-3xl font-semibold">Text, together.</h1>
        <p className="mt-3 leading-7 text-slate-600">
          Your temporary text-sharing room will be here. Create a room or join
          one with a code to share text between devices.
        </p>
        <div className="mt-7 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
          Project setup is ready. Room creation and live editing are the next
          step.
        </div>
      </section>
    </main>
  );
}
