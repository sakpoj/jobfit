import { useState, type FormEvent } from "react";
import { api, type Analysis, type MatchResult } from "./api";
import ResultCard from "./ResultCard";

type Result = { analysis: Analysis; match: MatchResult; cached: boolean };

export default function Analyzer() {
  const [postingText, setPostingText] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);

  async function handleAnalyze(e: FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);
    try {
      // Step 1: AI reads the posting. Step 2: compare it to your resume.
      const analyzed = await api<{ jobId: number; cached: boolean; remainingToday: number; analysis: Analysis }>(
        "/jobs/analyze", "POST", { postingText }
      );
      setRemaining(analyzed.remainingToday);
      const match = await api<MatchResult>(`/jobs/${analyzed.jobId}/match`, "POST");
      setResult({ analysis: analyzed.analysis, match, cached: analyzed.cached });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card">
      <form onSubmit={handleAnalyze}>
        <label>
          Job posting
          <textarea
            rows={12}
            value={postingText}
            onChange={(e) => setPostingText(e.target.value)}
            placeholder="Paste the full job posting here"
          />
        </label>
        <p className="muted small">
          {postingText.length.toLocaleString()} / 20,000 characters
          {remaining !== null && ` · ${remaining} AI analyses left today`}
        </p>
        {error && <p className="error">{error}</p>}
        <button disabled={loading || postingText.trim().length < 20}>
          {loading ? "Analyzing..." : "Analyze"}
        </button>
      </form>
      {result && <ResultCard {...result} />}
    </section>
  );
}