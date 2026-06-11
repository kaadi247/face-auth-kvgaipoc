import { useState } from "react";
import LoginScreen from "./LoginScreen";
import RegisterScreen from "./RegisterScreen";

export default function App() {
  const [screen, setScreen] = useState("login"); // "login" | "register" | "dashboard"
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  function handleLoginSuccess(tok, name) {
    setToken(tok);
    setUser(name);
    setScreen("dashboard");
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setScreen("login");
  }

  if (screen === "register") {
    return (
      <RegisterScreen
        onGoToLogin={() => setScreen("login")}
      />
    );
  }

  if (screen === "login") {
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
        onGoToRegister={() => setScreen("register")}
      />
    );
  }

  // Dashboard — shown after successful login
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.avatar}>
          {user?.charAt(0).toUpperCase()}
        </div>
        <h2 style={{ margin: 0 }}>Welcome, {user}!</h2>
        <p style={{ color: "#718096", margin: 0 }}>You are logged in successfully.</p>
        <div style={styles.tokenBox}>
          <p style={styles.tokenLabel}>JWT Token (stored in memory)</p>
          <p style={styles.tokenValue}>{token}</p>
        </div>
        <button onClick={handleLogout} style={styles.logoutBtn}>
          Log out
        </button>
      </div>
    </div>
  );
}

const styles = {
  page:       { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f0f4f8" },
  card:       { background: "#fff", borderRadius: "12px", padding: "40px", boxShadow: "0 4px 20px rgba(0,0,0,0.1)", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", width: "360px" },
  avatar:     { width: "64px", height: "64px", borderRadius: "50%", background: "#2563eb", color: "#fff", fontSize: "28px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center" },
  tokenBox:   { background: "#f7fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px", width: "100%", boxSizing: "border-box" },
  tokenLabel: { margin: "0 0 4px", fontSize: "11px", color: "#a0aec0", fontWeight: "600", textTransform: "uppercase" },
  tokenValue: { margin: 0, fontSize: "11px", color: "#4a5568", wordBreak: "break-all" },
  logoutBtn:  { padding: "10px 24px", fontSize: "15px", fontWeight: "600", background: "#e53e3e", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", width: "100%" },
};