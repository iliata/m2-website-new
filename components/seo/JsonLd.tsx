/** Структурирани данни (JSON-LD) за търсачките. `<` се екранира, за да не може текст от данните да затвори тага. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\u003c") }} />;
}
