/** Title on the left, filters on the right. */
export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <h1 className="mr-auto text-2xl font-bold">{title}</h1>
      {children}
    </div>
  );
}
