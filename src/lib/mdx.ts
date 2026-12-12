// Loads compiled MDX bodies. The template literals give the bundler a fixed folder and
// extension to build an import context from; anything outside content/ can't be imported.
import type { MDXContent } from "mdx/types";

type MdxModule = { default: MDXContent };

export async function loadPostBody(dir: string): Promise<MDXContent> {
  const mod: MdxModule = await import(`@content/blog/${dir}/index.mdx`);
  return mod.default;
}

export async function loadNoteBody(stem: string): Promise<MDXContent> {
  const mod: MdxModule = await import(`@content/notes/${stem}.mdx`);
  return mod.default;
}

export async function loadNowBody(stem: string): Promise<MDXContent> {
  const mod: MdxModule = await import(`@content/now/${stem}.mdx`);
  return mod.default;
}

export async function loadPageBody(stem: string): Promise<MDXContent> {
  const mod: MdxModule = await import(`@content/pages/${stem}.mdx`);
  return mod.default;
}
