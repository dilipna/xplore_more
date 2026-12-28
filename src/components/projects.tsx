import type { CSSProperties } from "react";
import { Go } from "@/components/lists";
import { compactNumber, plural, shortDate } from "@/lib/format";
import { busiestWeek, languageColor, mergedProjects, recentActivity, weekStrip, type Project, type Repo } from "@/lib/projects";

/** A repository's last weeks of commits. The count is written out beside it, so it is hidden from screen readers. */
export function WeekStrip({ repo, max }: { repo: Repo; max: number }) {
  const d = weekStrip(repo.weeks, max, languageColor(repo.language));
  return (
    <svg className="weeks" viewBox={`0 0 ${d.w} ${d.h}`} preserveAspectRatio="none" aria-hidden>
      {d.shapes.map((s, i) => (
        <path key={i} d={s.d} fill={s.fill} />
      ))}
    </svg>
  );
}

export function ProjectList({ projects }: { projects: Project[] }) {
  const max = busiestWeek();
  return (
    <ul className="entries c-project">
      {projects.map((p) => {
        const commits = p.weeks.reduce((a, b) => a + b, 0);
        return (
          <li key={p.nameWithOwner} className="card">
            <div className="card-main">
            <a href={p.url} className="title">
              {p.title}
            </a>
            <p className="about">{p.summary}</p>
            <WeekStrip repo={p} max={max} />
            <p className="facts">
              {p.language ? <span style={{ color: languageColor(p.language) }}>{p.language}</span> : null}
              <span>
                {plural(commits, "commit")} in {p.weeks.length} weeks
              </span>
              <span>last pushed {shortDate(p.pushedAt.slice(0, 10))}</span>
              {p.stars ? <span>{plural(p.stars, "star")}</span> : null}
              {p.live ? <a href={p.live}>{p.title} website</a> : null}
            </p>
            </div>
            <Go>View code</Go>
          </li>
        );
      })}
    </ul>
  );
}

/** The names of the projects that merged my code, larger the more stars they have. */
export function MergedInto() {
  const projects = mergedProjects();
  const top = Math.log(Math.max(2, ...projects.map((p) => p.stars)));
  return (
    <ul className="merged-into">
      {projects.map((p) => (
        <li key={p.repo} style={{ "--weight": (Math.log(Math.max(1, p.stars)) / top) ** 3 } as CSSProperties}>
          <a href={p.url}>
            <span className="owner">{p.owner}/</span>
            {p.name}
          </a>
          <span className="n">
            {p.stars >= 100 ? `${compactNumber(p.stars)} stars` : null}
            {p.stars >= 100 && p.count > 1 ? ", " : null}
            {p.count > 1 ? `${p.count} merged` : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The last 30 days in a sentence, then the repositories that moved most. */
export function Lately() {
  const r = recentActivity();
  const max = busiestWeek();
  const parts = [
    r.merged.length ? { kind: "merged", text: plural(r.merged.length, "pull request") + " merged" } : null,
    r.commits
      ? { kind: "project", text: `${plural(r.commits, "commit")} to ${plural(r.active.length, "repository", "repositories")} of my own` }
      : null,
    r.posts.length ? { kind: "post", text: plural(r.posts.length, "post") } : null,
    r.notes.length ? { kind: "note", text: plural(r.notes.length, "note") } : null,
  ].filter((p) => p !== null);
  return (
    <>
      <p className="lately">
        In the {r.days} days to {shortDate(r.asOf)}:{" "}
        {parts.length
          ? parts.map((p, i) => (
              <span key={p.text}>
                {i ? (i === parts.length - 1 ? " and " : ", ") : ""}
                <b>{p.text}</b>
              </span>
            ))
          : "nothing public yet"}
        .{r.inReview ? ` ${plural(r.inReview, "more pull request", "more pull requests")} ${r.inReview === 1 ? "is" : "are"} in review.` : ""}
      </p>
      {r.active.length ? (
        <ul className="entries compact c-project">
          {r.active.slice(0, 4).map((repo) => (
            <li key={repo.nameWithOwner} className="card">
              <div className="card-main">
              <a href={repo.url} className="title">
                {repo.name}
              </a>
              <p className="facts">
                <span>
                  {plural(repo.last30, "commit")} in the last {r.days} days
                </span>
                {repo.description ? <span>{repo.description}</span> : null}
              </p>
              <WeekStrip repo={repo} max={max} />
              </div>
              <Go>View code</Go>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
