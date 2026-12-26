import { RrfPlayground } from "@/components/explainers/rrf-playground";
import { Container, PageHeader, Section } from "@/components/lists";
import { KvCalculatorFigure, PrefixCacheFigure, RouterLagSimulator, SchedulerFigure, SweepFigure } from "@/components/mdx/figures";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Lab",
  description:
    "Interactive explainers for LLM inference: size a KV cache, watch prefix caching hit and miss, run a scheduler under memory pressure, and explore a real serving sweep.",
  path: "/lab",
});

const ITEMS = [
  {
    id: "kv-cache",
    title: "How many tokens fit in the KV cache",
    blurb: "Pick a model and a GPU. For my own server it lands within one 16-token block of what vLLM logged.",
    post: "/blog/kv-cache-by-hand",
    node: <KvCalculatorFigure />,
  },
  {
    id: "prefix-cache",
    title: "Where the metadata goes",
    blurb: "Block-level prefix caching, block by block, next to what 720 measured requests showed.",
    post: "/blog/prefix-cache-prompt-layout",
    node: <PrefixCacheFigure />,
  },
  {
    id: "scheduler",
    title: "A KV pool under pressure",
    blurb: "Evict a request, or drop this step's draft tokens? The decision behind my vLLM pull request.",
    post: "/blog/spec-decode-preemption",
    node: <SchedulerFigure />,
  },
  {
    id: "sweep",
    title: "Throughput, TPOT, TTFT and goodput",
    blurb: "Thirty configurations of vLLM on one laptop GPU, and the setting that improved every metric except the one users feel.",
    post: "/blog/goodput-not-throughput",
    node: <SweepFigure />,
  },
  {
    id: "router",
    title: "A router that trusts a lifetime average",
    blurb: "How long AIBrix kept sending traffic to a slowed pod, before and after my fix.",
    post: "/blog/aibrix-router-lag",
    node: <RouterLagSimulator />,
  },
  {
    id: "rrf",
    title: "Reciprocal rank fusion",
    blurb: "Fuse a keyword ranking with an embedding ranking without comparing their scores.",
    post: "/blog/hybrid-search-postgres",
    node: <RrfPlayground />,
  },
];

export default function LabPage() {
  return (
    <Container section="/lab">
      <PageHeader title="Lab">
        <p>
          Interactive versions of the ideas in my posts. Each one runs on the same data or model the post uses, and links back to
          it.
        </p>
      </PageHeader>
      <nav aria-label="Explainers on this page" className="mt-4">
        <ul className="run">
          {ITEMS.map((it) => (
            <li key={it.id}>
              <a href={`#${it.id}`}>{it.title}</a>
            </li>
          ))}
        </ul>
      </nav>
      {ITEMS.map((it) => (
        <Section
          key={it.id}
          id={it.id}
          title={it.title}
          aside={
            <p>
              {it.blurb} <a href={it.post} className="c-post">Read the post</a>
            </p>
          }
        >
          {it.node}
        </Section>
      ))}
    </Container>
  );
}
