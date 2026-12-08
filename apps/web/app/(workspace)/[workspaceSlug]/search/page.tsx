import { LayoutGrid } from "lucide-react";

export default function Page() {
  return (
    <div className="p-8 flex items-center justify-center min-h-full">
      <div className="max-w-md rounded-xl border border-line bg-sheet px-8 py-10 text-center">
        <LayoutGrid className="w-16 h-16 text-stone mx-auto mb-4 opacity-50" />
        <h1 className="text-2xl font-bold text-ink mb-2">
          Search
        </h1>
        <p className="text-graphite">Search is not available in this workspace yet.</p>
      </div>
    </div>
  );
}
