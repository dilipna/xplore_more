import { Container, PageHeader } from "@/components/lists";
import { SiteSearch } from "@/components/site-search";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Search",
  description: "Search posts, notes, pull requests and the resource library.",
  path: "/search",
});

export default function SearchPage() {
  return (
    <Container section="/search">
      <PageHeader title="Search" />
      <SiteSearch />
      <noscript>
        <p>
          Search needs JavaScript. The <a href="/timeline">timeline</a> and <a href="/resources">resources</a> list everything
          on one page each, so your browser&apos;s own find works there.
        </p>
      </noscript>
    </Container>
  );
}
