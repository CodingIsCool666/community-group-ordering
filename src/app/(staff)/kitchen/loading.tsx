export default function KitchenLoading() {
  return (
    <main className="page-shell pt-4 pb-10 sm:pt-6">
      <div className="space-y-6 motion-safe:animate-pulse">
        <div className="card h-32 bg-slate-200/50" />
        <div className="grid grid-cols-5 gap-3">
          {[...Array(5)].map((_, index) => (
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
