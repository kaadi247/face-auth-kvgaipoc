import { useRef, useEffect, useState } from "react";

const USE_MOCK = false;

export default function LoginScreen({ onLoginSuccess, onGoToRegister }) {
  const videoRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const streamRef = useRef(null);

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

  async function handleLogin() {
    setStatus("loading");
    setMessage("");

    try {
      let data;
      let ok = true;

      if (USE_MOCK) {
        await new Promise(r => setTimeout(r, 1200));
        data = { token: "mock-jwt-token-abc123", name: "Aarush" };
        // To test failure, comment above line and uncomment below:
        // data = { reason: "Face not recognized" };
      } else {
        const imageBlob = await captureFrame();
        if (!imageBlob || imageBlob.size < 1000) {
          setStatus("error");
          setMessage("Captured image is invalid or empty. Ensure camera is working.");
          return;
        }
        const formData = new FormData();
        formData.append("selfie", imageBlob, "selfie.jpg");
        const response = await fetch("http://localhost:8080/login", {
          method: "POST",
          body: formData,
        });
        ok = response.ok;
        data = await response.json();
      }

      if (ok && data.token) {
        setStatus("success");
        setMessage("Login successful!");
        onLoginSuccess(data.token, data.name || "User");
      } else {
        setStatus("error");
        setMessage(data.detail || data.reason || "Login failed. Face not recognized.");
      }

    } catch (err) {
      setStatus("error");
      setMessage("Network error: " + err.message);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h2 style={styles.title}>Face Login</h2>
        <video ref={videoRef} autoPlay playsInline muted style={styles.video} />
        <button
          onClick={handleLogin}
          disabled={!cameraReady || status === "loading"}
          style={{ ...styles.button, opacity: (!cameraReady || status === "loading") ? 0.6 : 1 }}
        >
          {status === "loading" ? "Verifying face..." : "Login with Face"}
        </button>
    {message && (
          <p style={{ color: status === "error" ? "#e53e3e" : "#38a169", marginTop: "12px" }}>
            {message}
          </p>
        )}

        <p style={{ margin: "4px 0 0", fontSize: "14px", color: "#718096" }}>
          No account?{" "}
          <span
            style={{ color: "#2563eb", cursor: "pointer", fontWeight: "600" }}
            onClick={onGoToRegister}
          >
            Register here
          </span>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page:   { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f0f4f8" },
  card:   { background: "#fff", borderRadius: "12px", padding: "32px", boxShadow: "0 4px 20px rgba(0,0,0,0.1)", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", width: "360px" },
  title:  { margin: 0, fontSize: "22px", fontWeight: "700" },
  video:  { width: "300px", height: "225px", borderRadius: "8px", background: "#000", border: "2px solid #e2e8f0" },
  button: { padding: "12px 28px", fontSize: "16px", fontWeight: "600", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", width: "100%" },
};