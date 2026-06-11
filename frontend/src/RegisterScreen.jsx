import { useRef, useEffect, useState } from "react";

const USE_MOCK = false;

export default function RegisterScreen({ onGoToLogin }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    startCamera();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" }
      });
      videoRef.current.srcObject = stream;
      streamRef.current = stream;
      setCameraReady(true);
    } catch (err) {
      setStatus("error");
      if (err.name === "NotAllowedError") {
        setMessage("Camera access denied.");
      } else if (err.name === "NotFoundError") {
        setMessage("No camera found.");
      } else {
        setMessage("Camera error: " + err.message);
      }
    }
  }

  function captureFrame() {
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
  }

  async function handleRegister() {
    // Basic validation
    if (!name.trim() || !email.trim() || !password.trim()) {
      setStatus("error");
      setMessage("Please fill in all fields.");
      return;
    }
    if (!cameraReady) {
      setStatus("error");
      setMessage("Camera not ready.");
      return;
    }

    setStatus("loading");
    setMessage("");

    try {
      const imageBlob = await captureFrame();
      
      if (!imageBlob || imageBlob.size < 1000) {
        setStatus("error");
        setMessage("Captured image is invalid or empty. Ensure camera is working.");
        return;
      }

      let data;
      let ok = true;

      if (USE_MOCK) {
        await new Promise(r => setTimeout(r, 1400));
        data = { success: true, message: "Registered successfully!" };
        // To test failure, comment above and uncomment below:
        // data = { success: false, reason: "Email already exists" };
      } else {
        const formData = new FormData();
        formData.append("name", name);
        formData.append("email", email);
        formData.append("password", password);
        formData.append("selfie", imageBlob, "selfie.jpg");
        // ⚠️ Do NOT set Content-Type — browser sets it automatically

        const response = await fetch("http://localhost:8080/register", {
          method: "POST",
          body: formData,
        });
        ok = response.ok;
        data = await response.json();
      }

      if (USE_MOCK ? data.success : ok) {
        setStatus("success");
        setMessage("Registered! You can now log in.");
      } else {
        setStatus("error");
        setMessage(data.detail || data.reason || "Registration failed.");
      }

    } catch (err) {
      setStatus("error");
      setMessage("Network error: " + err.message);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h2 style={styles.title}>Create Account</h2>

        {/* Camera preview */}
        <video ref={videoRef} autoPlay playsInline muted style={styles.video} />

        {/* Input fields */}
        <input
          type="text"
          placeholder="Full Name"
          value={name}
          onChange={e => setName(e.target.value)}
          style={styles.input}
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          style={styles.input}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          style={styles.input}
        />

        {/* Register button */}
        <button
          onClick={handleRegister}
          disabled={!cameraReady || status === "loading"}
          style={{
            ...styles.button,
            background: "#16a34a",
            opacity: (!cameraReady || status === "loading") ? 0.6 : 1,
          }}
        >
          {status === "loading" ? "Registering..." : "Capture & Register"}
        </button>

        {/* Status message */}
        {message && (
          <p style={{ color: status === "error" ? "#e53e3e" : "#16a34a", marginTop: "4px", textAlign: "center" }}>
            {message}
          </p>
        )}

        {/* Switch to login */}
        <p style={styles.switchText}>
          Already registered?{" "}
          <span style={styles.link} onClick={onGoToLogin}>
            Log in here
          </span>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page:       { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f0f4f8" },
  card:       { background: "#fff", borderRadius: "12px", padding: "32px", boxShadow: "0 4px 20px rgba(0,0,0,0.1)", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", width: "360px" },
  title:      { margin: 0, fontSize: "22px", fontWeight: "700" },
  video:      { width: "300px", height: "225px", borderRadius: "8px", background: "#000", border: "2px solid #e2e8f0" },
  input:      { width: "100%", padding: "10px 14px", fontSize: "15px", border: "1px solid #cbd5e0", borderRadius: "8px", outline: "none", boxSizing: "border-box" },
  button:     { padding: "12px 28px", fontSize: "16px", fontWeight: "600", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", width: "100%" },
  switchText: { margin: "4px 0 0", fontSize: "14px", color: "#718096" },
  link:       { color: "#2563eb", cursor: "pointer", fontWeight: "600" },
};
