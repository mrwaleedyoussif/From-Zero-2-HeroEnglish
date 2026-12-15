import { Fragment } from "react";

const PART = /\[\[([a-d]):([^\]]*)\]\]|\{pic:(\w+)\}/g;

/**
 * Question wording with its marks drawn: `[[b:on]]` is an underlined part labelled b (find the
 * mistake), `{pic:apple}` a picture from public/placement/pics. Plain text otherwise.
 */
export function RichText({ text, big = false }: { text: string; big?: boolean }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(PART)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    if (m[3])
      out.push(
        // eslint-disable-next-line @next/next/no-img-element -- tiny local drawings, no resizing needed
        <img
          key={m.index}
          src={`/placement/pics/${m[3]}.png`}
          alt={m[3]}
          className={`inline-block rounded-xl bg-white p-1 align-middle ${big ? "h-28 w-28" : "h-16 w-16"}`}
          data-free-pic={m[3]}
        />,
      );
    else
      out.push(
        <Fragment key={m.index}>
          <span className="underline decoration-2 underline-offset-4">{m[2]}</span>
          <sub className="ms-0.5 font-bold text-[#f6dc9c]">{m[1]}</sub>
        </Fragment>,
      );
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

/** The wording without its marks, for places that show plain text. */
export const plainText = (text: string) =>
  text.replace(/\[\[[a-d]:([^\]]*)\]\]/g, "$1").replace(/\{pic:(\w+)\}/g, "$1");
