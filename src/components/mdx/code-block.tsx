import type { ComponentProps } from "react";

/** Highlighted at build time. Focusable, so keyboard users can scroll long lines. */
export function CodeBlock(props: ComponentProps<"pre">) {
  return (
    <div className="code-block">
      <pre {...props} tabIndex={0} />
    </div>
  );
}
