import { useEffect, useRef, useState } from "react";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
const API_URL = import.meta.env.VITE_APPS_SCRIPT_URL || "";

async function callApi(payload) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      "서버 응답을 읽지 못했습니다. Apps Script 배포 설정을 확인하세요.",
    );
  }
}

export default function App() {
  const btnRef = useRef(null);
  const [idToken, setIdToken] = useState("");
  const [user, setUser] = useState(null);
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  async function loginWithToken(token) {
    setLoading(true);
    setStatus("구글 로그인 확인 및 기록 불러오는 중...");
    try {
      const data = await callApi({ type: "user", idToken: token });
      if (!data.ok) throw new Error(data.error || "로그인 실패");
      setUser(data.user);
      setLogs(Array.isArray(data.logs) ? data.logs : []);
      setStatus("");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user || !CLIENT_ID || !API_URL) return;

    const timer = setInterval(() => {
      if (window.google?.accounts?.id && btnRef.current) {
        clearInterval(timer);
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (res) => {
            if (!res?.credential) return;
            setIdToken(res.credential);
            loginWithToken(res.credential);
          },
        });
        btnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(btnRef.current, {
          theme: "outline",
          size: "large",
          text: "signin_with",
        });
      }
    }, 200);

    return () => clearInterval(timer);
  }, [user]);

  async function handleRecordSubmit(e) {
    e.preventDefault();
    const trimmed = note.trim();
    if (!trimmed || !idToken) return;

    setLoading(true);
    setStatus("AI 코치가 피드백을 만들고 저장하는 중...");
    try {
      const data = await callApi({
        type: "log",
        idToken,
        content: trimmed,
      });
      if (!data.ok) throw new Error(data.error || "저장 실패");

      const item = data.item;
      setFeedback(item.ai_feedback || "");
      setLogs((prev) => [item, ...prev]);
      setNote("");
      setStatus("");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    setIdToken("");
    setUser(null);
    setFeedback("");
    setLogs([]);
    setStatus("");
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect();
    }
  }

  return (
    <main
      style={{
        maxWidth: 560,
        margin: "48px auto",
        padding: 24,
        fontFamily: "sans-serif",
      }}
    >
      <h1
        style={{
          margin: 0,
          fontSize: "2rem",
          lineHeight: 1.35,
          wordBreak: "keep-all",
        }}
      >
        오늘의 기록 &amp; AI 코치
      </h1>

      {(!CLIENT_ID || !API_URL) && (
        <p style={{ color: "#b91c1c" }}>
          .env에 VITE_GOOGLE_CLIENT_ID 또는 VITE_APPS_SCRIPT_URL이 비어
          있습니다.
        </p>
      )}

      {!user ? (
        <section style={{ marginTop: 20, display: "grid", gap: 12 }}>
          <p style={{ margin: 0, lineHeight: 1.5, wordBreak: "keep-all" }}>
            구글 계정으로 로그인하면 기록과 AI 코치 피드백이 시트에 저장됩니다.
          </p>
          <div ref={btnRef} />
        </section>
      ) : (
        <section style={{ marginTop: 20, display: "grid", gap: 16 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span>
              <strong>{user.name}</strong> ({user.email})
            </span>
            <button
              type="button"
              onClick={handleLogout}
              style={{ padding: "6px 10px", cursor: "pointer" }}
            >
              로그아웃
            </button>
          </div>

          <form
            onSubmit={handleRecordSubmit}
            style={{ display: "grid", gap: 10 }}
          >
            <label style={{ display: "grid", gap: 6 }}>
              <span>오늘의 기록</span>
              <textarea
                rows={4}
                placeholder="오늘 한 일, 기분, 목표를 적어 보세요."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                style={{ padding: 10, lineHeight: 1.5 }}
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              style={{ padding: 12, cursor: "pointer" }}
            >
              {loading ? "처리 중..." : "기록 저장 및 코치 피드백 받기"}
            </button>
          </form>

          {feedback && (
            <div
              style={{
                padding: 14,
                border: "1px solid #ccc",
                borderRadius: 8,
                lineHeight: 1.5,
              }}
            >
              <strong>AI 코치 피드백</strong>
              <p style={{ margin: "8px 0 0", whiteSpace: "pre-line" }}>
                {feedback}
              </p>
            </div>
          )}

          {logs.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <strong>내 기록 목록</strong>
              {logs.map((item, idx) => (
                <div
                  key={item.id || `${item.created_at}-${idx}`}
                  style={{
                    padding: 12,
                    border: "1px solid #e5e5e5",
                    borderRadius: 6,
                    fontSize: 14,
                  }}
                >
                  <div style={{ color: "#666", fontSize: 12 }}>
                    {String(item.created_at || "")}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <strong>기록:</strong> {item.content}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <strong>AI:</strong> {item.ai_feedback}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {status && <p style={{ marginTop: 12, color: "#374151" }}>{status}</p>}
    </main>
  );
}
