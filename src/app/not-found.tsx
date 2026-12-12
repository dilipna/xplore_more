import Link from "next/link";
import { Container } from "@/components/lists";

export default function NotFound() {
  return (
    <Container>
      <div className="py-24">
        <p className="eyebrow">404</p>
        <h1 className="mt-3 font-serif text-[2.2rem] font-semibold leading-tight tracking-tight text-ink">
          That page doesn&apos;t exist.
        </h1>
        <p className="mt-4 max-w-[34rem] font-serif text-[1.1rem] leading-relaxed text-muted">
          It may have moved, or the link may be wrong. Press <kbd className="font-mono text-[0.9em]">/</kbd> to search, or
          start from one of these.
        </p>
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 font-sans text-[0.95rem]">
          <li>
            <Link href="/" className="link">
              Home
            </Link>
          </li>
          <li>
            <Link href="/blog" className="link">
              Writing
            </Link>
          </li>
          <li>
            <Link href="/open-source" className="link">
              Open source
            </Link>
          </li>
          <li>
            <Link href="/about" className="link">
              About
            </Link>
          </li>
        </ul>
      </div>
    </Container>
  );
}
