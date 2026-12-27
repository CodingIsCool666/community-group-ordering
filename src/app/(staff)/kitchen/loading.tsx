export default function KitchenLoading() {
  return (
    <main className="mx-auto w-full max-w-screen-lg px-4 pb-24 pt-10">
      <div className="animate-pulse space-y-6">
        <div className="card h-32 bg-slate-200/50" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          {[...Array(6)].map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-slate-200/70 bg-slate-100/70 px-4 py-6"
            />
          ))}
        </div>
        <div className="space-y-4">
          {[...Array(2)].map((_, index) => (
            <div
              key={index}
              className="rounded-3xl border border-slate-200/70 bg-slate-100/70 px-5 py-8"
            />
          ))}
        </div>
      </div>
    </main>
  );
}
