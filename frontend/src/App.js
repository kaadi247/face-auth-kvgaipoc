import { useState, useEffect } from "react";
import LoginScreen from "./LoginScreen";
import RegisterScreen from "./RegisterScreen";
import "./App.css";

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
    <div className="page-container">
      <div className="glass-card">
        <div className="avatar-ring">
          <span className="avatar-text">
            {user?.charAt(0).toUpperCase()}
          </span>
        </div>
        
        <h2 className="card-title">Welcome back, {user}!</h2>
        <p className="dashboard-desc">You have successfully authenticated using face recognition.</p>
        
        <div className="token-container">
          <p className="token-title">Secure JWT Session Token</p>
          <div className="token-body">{token}</div>
        </div>
        
        <button onClick={handleLogout} className="btn-primary btn-logout">
          Disconnect Session
        </button>
      </div>
    </div>
  );
}