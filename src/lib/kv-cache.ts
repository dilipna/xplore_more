// KV cache arithmetic for standard multi-head / grouped-query attention. tests/unit/kv-cache.test.ts
// checks it against what vLLM logged on a real GPU. It does not cover models that compress the
// cache (multi-head latent attention), slide a window, or mix in state-space layers.

export type ModelShape = {
  name: string;
  id: string;
  revision: string;
  layers: number;
  heads: number;
  kv_heads: number;
  head_dim: number;
  params: number;
  max_context: number;
};

export const GIB = 1024 ** 3;

/** One key and one value vector per layer, per KV head. */
export function kvBytesPerToken(m: Pick<ModelShape, "layers" | "kv_heads" | "head_dim">, bytesPerValue = 2): number {
  return 2 * m.layers * m.kv_heads * m.head_dim * bytesPerValue;
}

/** Tokens of cache that fit, rounded down to whole blocks as a paged allocator must. */
export function kvTokens(bytes: number, perToken: number, blockSize = 16): number {
  return Math.max(0, Math.floor(bytes / (perToken * blockSize)) * blockSize);
}

/**
 * Blocks one request holds at its peak. The last generated token is returned to the user but
 * never fed back in, so it needs no cache entry.
 */
export function requestBlocks(prompt: number, output: number, blockSize = 16): number {
  return Math.ceil((prompt + Math.max(0, output - 1)) / blockSize);
}

export type Plan = {
  weightsBytes: number;
  cacheBytes: number;
  perToken: number;
  tokens: number;
  blocksPerRequest: number;
  concurrent: number;
};

export function planMemory(
  m: ModelShape,
  opts: { gpuGiB: number; utilization: number; overheadGiB: number; weightBytes: number; kvBytes: number; prompt: number; output: number; blockSize?: number },
): Plan {
  const blockSize = opts.blockSize ?? 16;
  const weightsBytes = m.params * opts.weightBytes;
  const cacheBytes = Math.max(0, opts.gpuGiB * opts.utilization * GIB - weightsBytes - opts.overheadGiB * GIB);
  const perToken = kvBytesPerToken(m, opts.kvBytes);
  const tokens = kvTokens(cacheBytes, perToken, blockSize);
  const blocksPerRequest = requestBlocks(opts.prompt, opts.output, blockSize);
  return { weightsBytes, cacheBytes, perToken, tokens, blocksPerRequest, concurrent: Math.floor(tokens / blockSize / blocksPerRequest) };
}
