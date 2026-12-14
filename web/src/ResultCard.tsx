import type { Analysis, MatchResult } from "./api";

type Props = { analysis: Analysis; match: MatchResult; cached: boolean };

function scoreClass(score: number): string {
  if (score >= 75) return "good";
  if (score >= 50) return "ok";
  return "bad";
}

function formatSalary(min: number | null, max: number | null): string | null {
  if (min === null && max === null) return null;
  const k = (n: number) => `$${Math.round(n / 1000)}k`;
  if (min !== null && max !== null) return min === max ? k(min) : `${k(min)} - ${k(max)}`;
  return k((min ?? max) as number);
}

export default function ResultCard({ analysis, match, cached }: Props) {
  const details = [analysis.company, analysis.location, formatSalary(analysis.salaryMin, analysis.salaryMax)]
    .filter(Boolean)
    .join(" · ");
  const hasBlocker = match.flags.some((f) => f.level === "blocker");

  return (
    <div className="result">
      <div className="result-header">
        <div>
          <h2>{analysis.title}</h2>
          {details && <p className="muted">{details}</p>}
        </div>
        <div className={`score ${scoreClass(match.score)}`}>{match.score}</div>
      </div>

      {hasBlocker && <p className="verdict">This posting has a hard requirement you don't meet.</p>}

      {match.flags.length > 0 && (
        <ul className="flags">
          {match.flags.map((f) => (
            <li key={f.message} className={`flag ${f.level}`}>{f.message}</li>
          ))}
        </ul>
      )}

      <h3>You have</h3>
      <div className="chips">
        {match.matchedSkills.map((s) => <span key={s} className="chip have">{s}</span>)}
      </div>

      {match.missingRequired.length > 0 && (
        <>
          <h3>Missing (required)</h3>
          <div className="chips">
            {match.missingRequired.map((s) => <span key={s} className="chip missing">{s}</span>)}
          </div>
        </>
      )}

      {match.missingPreferred.length > 0 && (
        <>
          <h3>Missing (nice to have)</h3>
          <div className="chips">
            {match.missingPreferred.map((s) => <span key={s} className="chip maybe">{s}</span>)}
          </div>
        </>
      )}

      {cached && <p className="muted small">Loaded from cache, no AI call needed.</p>}
    </div>
  );
}