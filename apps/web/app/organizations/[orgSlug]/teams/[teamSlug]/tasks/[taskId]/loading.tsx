export default function TaskDetailLoading() {
  return (
    <div
      className="flex min-h-0 flex-1 overflow-hidden"
      aria-busy="true"
      aria-label="Cargando tarea"
    >
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-panel px-6 py-8 lg:px-12 lg:py-12">
          <div className="h-4 w-56 animate-pulse rounded-sm bg-surface-container" />
          <div className="mt-6 flex items-start gap-4">
            <div className="size-12 shrink-0 animate-pulse rounded-md bg-surface-container-high" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-8 w-72 max-w-full animate-pulse rounded-sm bg-surface-container-high" />
              <div className="h-4 w-96 max-w-full animate-pulse rounded-sm bg-surface-container" />
              <div className="h-4 w-64 animate-pulse rounded-sm bg-surface-container" />
            </div>
          </div>
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex flex-col gap-6">
              <div className="h-48 animate-pulse rounded-lg bg-surface-container-high" />
              <div className="h-72 animate-pulse rounded-lg bg-surface-container-high" />
            </div>
            <div className="flex flex-col gap-6">
              <div className="h-56 animate-pulse rounded-lg bg-surface-container-high" />
              <div className="h-48 animate-pulse rounded-lg bg-surface-container-high" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
