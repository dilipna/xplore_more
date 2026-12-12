import Link from "next/link";
import type { ComponentProps } from "react";

/** Internal links get client-side navigation; external ones get rel="noopener". */
export function SmartLink({ href = "", ...rest }: ComponentProps<"a">) {
  if (href.startsWith("/") && !href.startsWith("//")) return <Link href={href} {...rest} />;
  if (href.startsWith("#")) return <a href={href} {...rest} />;
  return <a href={href} rel="noopener" {...rest} />;
}
