import { Fragment } from "react";
import type { Drawing as Data } from "@/lib/drawings";
import { metadataRequests } from "@/lib/drawings";

/** A full-width strip. The caption says what it shows, so the picture itself is hidden from screen readers. */
export function Drawing({ data, caption = true }: { data: Data; caption?: boolean }) {
  return (
    <figure className="strip">
      <svg viewBox={`0 0 ${data.w} ${data.h}`} preserveAspectRatio="none" aria-hidden>
        {data.shapes.map((s, i) => (
          <path key={i} d={s.d} fill={s.stroke ? "none" : s.fill} stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} />
        ))}
      </svg>
      {caption ? <figcaption>{data.caption}</figcaption> : null}
    </figure>
  );
}

const SLOW = 300;

/** Measured requests as plain numbers. Colour marks the prompt layout, and the ones that took far longer. */
export function RequestNumbers() {
  const { last, first } = metadataRequests();
  const run = (values: number[], kind: string) => {
    const out: Array<{ slow: boolean; text: string[] }> = [];
    for (const v of values) {
      const slow = v > SLOW;
      const cur = out.at(-1);
      if (cur && cur.slow === slow) cur.text.push(String(Math.round(v)));
      else out.push({ slow, text: [String(Math.round(v))] });
    }
    return out.map((r, i) => (
      <Fragment key={`${kind}${i}`}>
        <span className={r.slow ? "n-slow" : kind}>{r.text.join(" ")}</span>{" "}
      </Fragment>
    ));
  };
  return (
    <figure className="numbers">
      <div aria-hidden>
        {run(last, "n-last")}
        {run(first, "n-first")}
      </div>
      <figcaption>
        {last.length + first.length} requests I timed on my laptop, in milliseconds to the first word. The <b className="n-last">blue</b> and{" "}
        <b className="n-first">orange</b> prompts say the same thing. The orange ones just have the request ID and timestamp at the top instead of the end, and{" "}
        <a href="/blog/prefix-cache-prompt-layout">that one line turned the cache off</a>. Yellow marks the odd ones that took over{" "}
        {SLOW} ms.
      </figcaption>
    </figure>
  );
}
