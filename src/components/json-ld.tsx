/**
 * Structured data for search engines, as a JSON-LD script tag.
 *
 * `<` is escaped so a string in the data — a translated FAQ answer, a
 * description — can never close the script tag early.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
