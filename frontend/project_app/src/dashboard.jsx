import { useState } from "react";
import "./dashboard.css";

const API = "/api";

export default function Dashboard() {
  // Section 1: CV ingestion
  const [cvFile, setCvFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");

  // Section 2: Recommendations
  const [matches, setMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matchError, setMatchError] = useState("");

  // Section 3: Single-turn RAG chat
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [chatError, setChatError] = useState("");

  async function uploadCv() {
    if (!cvFile) return;
    setUploading(true);
    setUploadStatus("");
    try {
      const form = new FormData();
      form.append("cv_file", cvFile);
      const res = await fetch(`${API}/upload-cv/`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setUploadStatus("CV uploaded. Embedding is running in the background.");
    } catch (err) {
      setUploadStatus(`Error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  }

  async function findMatches() {
    setLoadingMatches(true);
    setMatchError("");
    try {
      const res = await fetch(`${API}/recommendations/`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load matches");
      setMatches(data.matches);
    } catch (err) {
      setMatchError(err.message);
      setMatches([]);
    } finally {
      setLoadingMatches(false);
    }
  }

  async function askAi() {
    if (!question.trim()) return;
    setAsking(true);
    setChatError("");
    setAnswer("");
    try {
      const res = await fetch(`${API}/ask-ai/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chat request failed");
      setAnswer(data.answer);
    } catch (err) {
      setChatError(err.message);
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="dashboard">
      <h1>Student Dashboard</h1>

      <section className="card">
        <h2>1. Upload your CV</h2>
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => setCvFile(e.target.files[0] ?? null)}
        />
        <button disabled={!cvFile || uploading} onClick={uploadCv}>
          {uploading ? "Uploading..." : "Upload CV"}
        </button>
        {uploadStatus && <p className="status">{uploadStatus}</p>}
      </section>

      <section className="card">
        <h2>2. Job matches</h2>
        <button disabled={loadingMatches} onClick={findMatches}>
          {loadingMatches ? "Finding matches..." : "Find Matches"}
        </button>
        {matchError && <p className="error">{matchError}</p>}
        {matches.length > 0 && (
          <ul className="matches">
            {matches.map((m) => (
              <li key={m.offer_id}>
                <div className="match-header">
                  <strong>{m.title}</strong>
                  <span className="badge">{m.match_score}%</span>
                </div>
                <p className="company">{m.company}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>3. Ask the AI</h2>
        <div className="chat-input">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && askAi()}
            placeholder="e.g. What do students think about OCP?"
          />
          <button disabled={asking || !question.trim()} onClick={askAi}>
            {asking ? "Thinking..." : "Ask"}
          </button>
        </div>
        {chatError && <p className="error">{chatError}</p>}
        {answer && <div className="answer">{answer}</div>}
      </section>
    </div>
  );
}
