import type { ComponentProps } from "react";

/** Links in MDX. External ones get rel="noopener". */
export function SmartLink({ href = "", ...rest }: ComponentProps<"a">) {
  const internal = href.startsWith("#") || (href.startsWith("/") && !href.startsWith("//"));
  return <a href={href} rel={internal ? undefined : "noopener"} {...rest} />;
}
