/** The main text of a table row, which opens its details. */
export function TextButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block max-w-full truncate text-left font-medium hover:underline"
    >
      {children}
    </button>
  );
}
