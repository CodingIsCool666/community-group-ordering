export default function MenuLoading() {
  return (
    <main className="mx-auto w-full max-w-screen-sm px-4 pb-28 pt-10">
      <div className="space-y-6 animate-pulse">
        <div className="card h-48 bg-slate-200/50" />
        <div className="card h-36 bg-slate-100/60" />
      </div>
      <div className="mx-auto mt-8 w-full max-w-screen-lg">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[...Array(4)].map((_, index) => (
            <div
              key={index}
              className="card h-60 border border-slate-200/60 bg-slate-100/70"
            />
          ))}
        </div>
      </div>
    </main>
  );
}
