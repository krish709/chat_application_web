import { FormEvent, useState } from "react";
import { MessageCircle, LockKeyhole, Mail } from "lucide-react";
import { api } from "../services/api";
import { useAuthStore } from "../store/authStore";
import { useNavigate } from "react-router-dom";

export default function Login() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const response = await api.post(endpoint, { username, email, password });
      setSession(response.data.accessToken, response.data.user);
      navigate("/chat");
    } catch (err: any) {
      setError(err.response?.data?.message || "Unable to continue. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-mark"><MessageCircle size={24} /></div>
        <p className="eyebrow">CONNECT • REAL-TIME MESSAGING</p>
        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="muted">Simple, secure conversations in one place.</p>
        <div className="auth-tabs">
          <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Login</button>
          <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Register</button>
        </div>
        <form onSubmit={submit}>
          {mode === "register" && <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your name" minLength={2} required /></label>}
          <label><span><Mail size={15}/> Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
          <label><span><LockKeyhole size={15}/> Password</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>
          {error && <p className="error-text">{error}</p>}
          <button className="primary-button" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
        </form>
        <p className="fine-print">By continuing, you agree to use this demo responsibly.</p>
      </section>
    </main>
  );
}