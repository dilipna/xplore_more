import type { ComponentProps } from "react";
import type { MDXComponents } from "mdx/types";
import { RrfPlayground } from "@/components/explainers/rrf-playground";
import { Caveat, Figure, Note, TLDR } from "@/components/mdx/callouts";
import { CodeBlock } from "@/components/mdx/code-block";
import {
  ArrivalFigure,
  KvCalculatorFigure,
  PrefixCacheFigure,
  QueryTypeTable,
  RequestAnatomy,
  RouterLagSimulator,
  SchedulerFigure,
  SweepFigure,
  TtftStripFigure,
  ScoreTimelineChart,
  SearchEvalChart,
  StallGapChart,
  WireTable,
} from "@/components/mdx/figures";
import { PR } from "@/components/mdx/pr";
import { Count, KvPerToken, Metric, OssCount, OssStat, Range, Src } from "@/components/mdx/receipts";
import { SmartLink } from "@/components/mdx/smart-link";

// Wide tables scroll inside a focusable region, so keyboard users can scroll them too.
function Table(props: ComponentProps<"table">) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Table">
      <table {...props} />
    </div>
  );
}

// Everything a post can use without importing it. Posts stay plain prose plus these tags.
const components: MDXComponents = {
  a: SmartLink,
  pre: CodeBlock,
  table: Table,
  Metric,
  Range,
  Count,
  Src,
  OssCount,
  OssStat,
  KvPerToken,
  PR,
  Caveat,
  Note,
  TLDR,
  Figure,
  SearchEvalChart,
  QueryTypeTable,
  StallGapChart,
  RouterLagSimulator,
  ScoreTimelineChart,
  WireTable,
  RrfPlayground,
  KvCalculatorFigure,
  PrefixCacheFigure,
  TtftStripFigure,
  SweepFigure,
  SchedulerFigure,
  ArrivalFigure,
  RequestAnatomy,
};

export function useMDXComponents(inherited: MDXComponents = {}): MDXComponents {
  return { ...inherited, ...components };
}
