export default function EventsLoading() {
  return (
    <main className="mx-auto w-full max-w-screen-sm px-4 pb-24 pt-10">
      <div className="space-y-6 animate-pulse">
        <div className="card h-40 bg-slate-200/50" />
        <div className="space-y-3">
          <div className="h-4 w-32 rounded-full bg-slate-200/70" />
          <div className="space-y-3">
            {[...Array(3)].map((_, index) => (
              <div
                key={index}
                className="card h-32 border border-slate-200/60 bg-slate-100"
              />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
