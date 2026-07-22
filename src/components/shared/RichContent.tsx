import type { RichContentBlockRecord } from "@/features/admin/content-types";

export function RichContent({ blocks }: { blocks: RichContentBlockRecord[] }) {
  return (
    <>
      {blocks.map((block) => {
        if (block.type === "h2") return <h2 key={block.id}>{block.text}</h2>;
        if (block.type === "h3") return <h3 key={block.id}>{block.text}</h3>;
        if (block.type === "blockquote")
          return <blockquote key={block.id}>{block.text}</blockquote>;
        if (block.type === "code") {
          return (
            <pre key={block.id}>
              <code>{block.text}</code>
            </pre>
          );
        }
        if (block.type === "separator") return <hr key={block.id} />;
        if (block.type === "bulleted-list") {
          return (
            <ul key={block.id}>
              {(block.items ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "numbered-list") {
          return (
            <ol key={block.id}>
              {(block.items ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          );
        }
        if (block.type === "image" && block.media?.url) {
          return (
            <figure key={block.id}>
              <img
                src={block.media.url}
                alt={block.media.altText ?? ""}
                width={block.media.width ?? 1200}
                height={block.media.height ?? 675}
                loading="lazy"
                decoding="async"
                className="rounded-lg"
              />
              {block.media.caption && <figcaption>{block.media.caption}</figcaption>}
            </figure>
          );
        }
        if (block.type === "faq") {
          return (
            <section key={block.id}>
              <h3>{block.question}</h3>
              <p>{block.answer}</p>
            </section>
          );
        }
        if (
          block.type === "callout" ||
          block.type === "direct-answer" ||
          block.type === "key-takeaway"
        ) {
          return (
            <aside
              key={block.id}
              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4"
            >
              {block.text}
            </aside>
          );
        }
        return <p key={block.id}>{block.text}</p>;
      })}
    </>
  );
}
