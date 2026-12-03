import { strengths } from "@/content/home";

/** Лентата с четирите силни страни под първия екран. */
export function Strengths() {
  return (
    <section className="wrap mt-7" aria-label="Защо М2">
      <ul className="grid-strengths border-b border-line max-sm:grid-cols-2">
        {strengths.map((s, i) => (
          <li key={s.title} className={`pb-6.5 pt-5.5 max-sm:pb-4 max-sm:pt-4 ${i < strengths.length - 1 ? "pr-6" : ""}`}>
            <p className="font-medium">{s.title}</p>
            <p className="text-small text-fg-secondary">{s.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
