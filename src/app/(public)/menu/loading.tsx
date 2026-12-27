export default function MenuLoading() {
  return (
    <main aria-busy="true" className="page-shell space-y-6 py-6 motion-safe:animate-pulse">
      <div className="h-10 w-2/3 max-w-xs rounded-full bg-slate-200" />
      <div className="h-20 max-w-lg rounded-2xl bg-slate-200/50" />
      <div className="h-14 max-w-sm rounded-full bg-white" />
      <div className="h-7 w-40 rounded-full bg-slate-200" />
      <div className="max-w-3xl divide-y divide-slate-200 rounded-3xl bg-white px-5">
        {[0, 1, 2].map((key) => (
          <div key={key} className="flex items-center gap-5 py-6">
            <div className="size-20 rounded-2xl bg-slate-100" />
            <div className="flex-1 space-y-4">
              <div className="h-5 w-2/3 rounded-full bg-slate-200" />
              <div className="h-4 rounded-full bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
