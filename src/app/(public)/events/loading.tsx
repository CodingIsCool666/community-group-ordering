export default function EventsLoading() {
  return (
    <main aria-busy="true" className="page-shell space-y-8 py-8 motion-safe:animate-pulse">
      <div className="h-10 w-3/4 max-w-md rounded-full bg-slate-200" />
      <div className="h-7 w-44 rounded-full bg-slate-200" />
      <div className="pickup-list divide-y divide-slate-200">
        {[0, 1].map((key) => (
          <div key={key} className="space-y-5 py-7">
            <div className="h-6 w-2/3 max-w-sm rounded-full bg-slate-200" />
            <div className="h-4 w-3/4 rounded-full bg-slate-100" />
            <div className="h-12 rounded-full bg-slate-200 md:hidden" />
          </div>
        ))}
      </div>
    </main>
  );
}
