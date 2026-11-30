export default function TeamDetailLoading() {
  return (
    <div
      className="flex min-h-0 flex-1 overflow-hidden"
      aria-busy="true"
      aria-label="Cargando equipo"
    >
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-panel px-6 py-8 lg:px-14 lg:py-12">
          <div className="h-4 w-52 animate-pulse rounded-sm bg-surface-container" />
          <div className="mt-6 flex items-center gap-4">
            <div className="size-14 shrink-0 animate-pulse rounded-md bg-surface-container-high" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-8 w-64 animate-pulse rounded-sm bg-surface-container-high" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded-sm bg-surface-container" />
            </div>
          </div>
          <div className="mt-8 flex gap-2">
            <div className="h-9 w-28 animate-pulse rounded-full bg-surface-container-high" />
            <div className="h-9 w-24 animate-pulse rounded-full bg-surface-container-high" />
            <div className="h-9 w-28 animate-pulse rounded-full bg-surface-container-high" />
          </div>
          <div className="mt-8 grid grid-cols-2 gap-space-md lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-lg bg-surface-container-high"
              />
            ))}
          </div>
          <div className="mt-6 grid gap-space-md lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-lg bg-surface-container-high" />
            <div className="h-64 animate-pulse rounded-lg bg-surface-container-high" />
          </div>
        </div>
      </section>
    </div>
  );
}
