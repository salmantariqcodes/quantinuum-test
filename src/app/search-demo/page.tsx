import { SearchBox } from "@/app/components/SearchBox";

export default function SearchDemoPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Search Demo</h1>
      <p className="mt-2 text-sm text-slate-600">
        Use this page to test dropdown behavior and keyboard interactions.
      </p>

      <div className="mt-6 max-w-2xl">
        <SearchBox />
      </div>

      <section className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
        <h2 className="font-medium text-slate-900">Keyboard Shortcuts</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <code>ArrowDown</code> / <code>ArrowUp</code>: Move active result
          </li>
          <li>
            <code>Enter</code>: Open active result
          </li>
          <li>
            <code>Escape</code>: Close dropdown
          </li>
        </ul>
      </section>
    </main>
  );
}
