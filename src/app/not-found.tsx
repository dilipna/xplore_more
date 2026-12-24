import { Container, PageHeader } from "@/components/lists";

export default function NotFound() {
  return (
    <Container>
      <PageHeader title="That page doesn't exist">
        <p>
          It may have moved, or the link may be wrong. Try <a href="/search">search</a>, the <a href="/timeline">timeline</a> or{" "}
          <a href="/">the home page</a>.
        </p>
      </PageHeader>
    </Container>
  );
}
