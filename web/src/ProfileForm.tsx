import { useState, type FormEvent } from "react";
import { api } from "./api";

export default function ProfileForm() {
  const [resumeText, setResumeText] = useState("");
  const [gpa, setGpa] = useState("");
  const [status, setStatus] = useState("");

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const body: { resumeText?: string; gpa?: number } = {};
    if (resumeText.trim()) body.resumeText = resumeText;
    if (gpa.trim()) body.gpa = Number(gpa);
    if (!body.resumeText && body.gpa === undefined) return;

    setStatus("Saving...");
    try {
      await api("/profile", "PUT", body);
      setStatus("Saved");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  return (
    <details className="card">
      <summary>Your resume and GPA</summary>
      <form onSubmit={handleSave}>
        <label>
          Resume text
          <textarea
            rows={8}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste your resume text. Leave blank to keep the one already saved."
          />
        </label>
        <label>
          GPA (optional, only used for screen-out warnings)
          <input type="number" step="0.01" min="0" max="4" value={gpa} onChange={(e) => setGpa(e.target.value)} />
        </label>
        <div className="row">
          <button>Save</button>
          {status && <span className="muted">{status}</span>}
        </div>
      </form>
    </details>
  );
}