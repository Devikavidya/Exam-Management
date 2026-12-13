import { useState } from "react";
import { ShieldCheck, Eye, EyeOff, LogIn, GraduationCap } from "lucide-react";
import StudentPortal from "./StudentPortal";
import { findStudent, normalizePRN, STUDENT_DEMO_PASSWORD } from "../utils/studentSeating";

// DEMO ONLY: These credentials are visible in the client-side source.
const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "Demo@123";
const SESSION_KEY = "exam-management-demo-admin";
const STUDENT_SESSION_KEY = "exam-management-demo-student";

const shell = {
  minHeight: "100vh",
  display: "grid",
  placeItems: "center",
  padding: "24px",
  background: "#eef5f0",
  boxSizing: "border-box"
};

const panel = {
  width: "100%",
  maxWidth: 440,
  padding: "32px",
  background: "#fff",
  borderRadius: 20,
  boxShadow: "0 18px 60px #163d2420",
  boxSizing: "border-box",
  color: "#1f2937"
};

const field = {
  width: "100%",
  padding: "12px 14px",
  border: "1px solid #cbd5cb",
  borderRadius: 8,
  fontSize: 16,
  boxSizing: "border-box",
  background: "#fff",
  color: "#1f2937"
};

export default function AdminLogin({ children }) {
  const [loggedIn, setLoggedIn] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [studentPRN, setStudentPRN] = useState(() => {
    try {
      const prn = sessionStorage.getItem(STUDENT_SESSION_KEY);
      return prn && findStudent(prn) ? prn : "";
    } catch { return ""; }
  });
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const login = (e) => {
    e.preventDefault();

    if (role === "student") {
      const student = findStudent(username);
      if (!student || password !== STUDENT_DEMO_PASSWORD) {
        setError("Incorrect PRN or password. Use a registered PRN.");
        return;
      }
      const prn = normalizePRN(student.prn);
      try {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.setItem(STUDENT_SESSION_KEY, prn);
      } catch {}
      setLoggedIn(false);
      setStudentPRN(prn);
      setPassword("");
      setShowPassword(false);
      setError("");
      return;
    }

    if (username.trim() !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
      setError("Incorrect username or password.");
      return;
    }

    try {
      sessionStorage.removeItem(STUDENT_SESSION_KEY);
      sessionStorage.setItem(SESSION_KEY, "true");
    } catch {
      // Login still works until refresh if browser session storage is unavailable.
    }

    setError("");
    setPassword("");
    setShowPassword(false);
    setStudentPRN("");
    setLoggedIn(true);
  };

  const logout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(STUDENT_SESSION_KEY);
    } catch {}
    setLoggedIn(false);
    setStudentPRN("");
    setUsername("");
    setPassword("");
    setShowPassword(false);
    setError("");
  };

  if (studentPRN && !loggedIn) return <StudentPortal prn={studentPRN} onLogout={logout} />;

  if (loggedIn) {
    return children({ user: { username: ADMIN_USERNAME }, onLogout: logout });
  }

  return (
    <main style={shell}>
      <section style={panel} aria-label="Examination portal login">
        <div style={{ textAlign: "center", color: "#166534", marginBottom: 24 }}>
          {role === "admin" ? <ShieldCheck size={54} /> : <GraduationCap size={54} />}
          <h1 style={{ margin: "10px 0 6px", fontSize: 28 }}>{role === "admin" ? "Admin Login" : "Student Login"}</h1>
          <p style={{ color: "#526359", margin: 0 }}>Examination Management System</p>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 22 }}>
          {[["admin", "Admin Login"], ["student", "Student Login"]].map(([value, label]) => (
            <button key={value} type="button" className={role === value ? "save-btn" : "clear-btn"}
              aria-pressed={role === value} style={{ flex: 1, justifyContent: "center" }}
              onClick={() => { setRole(value); setUsername(""); setPassword(""); setShowPassword(false); setError(""); }}>
              {label}
            </button>
          ))}
        </div>
        <form onSubmit={login}>
          <label htmlFor="admin-username" style={{ display: "block", marginBottom: 6, fontWeight: 600 }}>{role === "admin" ? "Username" : "PRN"}</label>
          <input
            id="admin-username"
            style={field}
            type="text"
            autoComplete="username"
            required
            placeholder={role === "admin" ? "Enter username" : "Enter your PRN"}
            value={username}
            onChange={(e) => { setUsername(e.target.value); setError(""); }}
          />

          <label htmlFor="admin-password" style={{ display: "block", marginTop: 18, marginBottom: 6, fontWeight: 600 }}>Password</label>
          <div style={{ position: "relative" }}>
            <input
              id="admin-password"
              style={{ ...field, paddingRight: 50 }}
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Enter password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((prev) => !prev)}
              style={{ position: "absolute", right: 10, top: 8, border: 0, background: "transparent", cursor: "pointer", color: "#166534", padding: 4 }}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          {error && <p role="alert" style={{ color: "#b91c1c", marginTop: 12 }}>{error}</p>}

          <button type="submit" className="save-btn" style={{ marginTop: 24, width: "100%", justifyContent: "center" }}>
            <LogIn size={18} /> LOGIN
          </button>
        </form>

        <div style={{ marginTop: 20, padding: 16, background: "#ecfdf5", border: "1px solid #bbf7d0", borderRadius: 10, color: "#166534", textAlign: "center" }}>
          <h4 style={{ margin: "0 0 10px" }}>Demo Login Credentials</h4>
          {role === "admin" ? (
            <><p style={{ margin: "5px 0" }}>Username: <strong>{ADMIN_USERNAME}</strong></p>
              <p style={{ margin: "5px 0" }}>Password: <strong>{ADMIN_PASSWORD}</strong></p></>
          ) : (
            <><p style={{ margin: "5px 0" }}>PRN: <strong>Your registered PRN</strong></p>
              <p style={{ margin: "5px 0" }}>Password: <strong>{STUDENT_DEMO_PASSWORD}</strong></p></>
          )}
        </div>
        <p style={{ textAlign: "center", color: "#64748b", fontSize: 13, marginTop: 20 }}>
          Examination Management · College Project
        </p>
      </section>
    </main>
  );
}
