// How block-level prefix caching decides what to reuse. A block's key covers its own tokens and
// the key of the block before it, so the first difference breaks every block after it.

export type Segment = { kind: "shared" | "unique"; tokens: number; label: string };

export type Block = { index: number; start: number; end: number; /** Token share per segment. */ parts: Array<{ segment: number; tokens: number }>; hit: boolean };

/** Splits a prompt into blocks and marks which a second, similar request can reuse. */
export function blocksOf(segments: Segment[], blockSize = 16): Block[] {
  const total = segments.reduce((n, s) => n + s.tokens, 0);
  const out: Block[] = [];
  let chain = true; // every token so far is identical to the previous request's
  for (let start = 0, index = 0; start < total; start += blockSize, index++) {
    const end = Math.min(total, start + blockSize);
    const parts: Block["parts"] = [];
    let offset = 0;
    segments.forEach((s, segment) => {
      const n = Math.min(end, offset + s.tokens) - Math.max(start, offset);
      if (n > 0) parts.push({ segment, tokens: n });
      offset += s.tokens;
    });
    if (parts.some((p) => segments[p.segment]!.kind === "unique")) chain = false;
    // Only full blocks are cached.
    out.push({ index, start, end, parts, hit: chain && end - start === blockSize });
  }
  return out;
}

export function reuse(segments: Segment[], blockSize = 16): { total: number; hit: number; rate: number } {
  const total = segments.reduce((n, s) => n + s.tokens, 0);
  const hit = blocksOf(segments, blockSize).filter((b) => b.hit).length * blockSize;
  return { total, hit, rate: total ? hit / total : 0 };
}
