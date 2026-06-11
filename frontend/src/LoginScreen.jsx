import { useRef, useEffect, useState } from "react";

const USE_MOCK = false;

export default function LoginScreen({ onLoginSuccess, onGoToRegister }) {
  const videoRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "success" | "error"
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
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      streamRef.current = stream;
      setCameraReady(true);
    } catch (err) {
      setStatus("error");
      if (err.name === "NotAllowedError") {
        setMessage("Camera access denied. Please check site permissions.");
      } else if (err.name === "NotFoundError") {
        setMessage("No camera found on this device.");
      } else {
        setMessage("Camera error: " + err.message);
      }
    }
  }

  function captureFrame() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    
    // Mirror the frame drawing to match what user sees
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.95));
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
      } else {
        const imageBlob = await captureFrame();
        if (!imageBlob || imageBlob.size < 1000) {
          setStatus("error");
          setMessage("Camera is initializing. Please wait a moment and try again.");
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
        setMessage("Verification successful!");
        setTimeout(() => {
          onLoginSuccess(data.token, data.name || "User");
        }, 800);
      } else {
        setStatus("error");
        setMessage(data.detail || "Authentication failed. Face not recognized.");
      }

    } catch (err) {
      setStatus("error");
      setMessage("Network connection error: " + err.message);
    }
  }

  return (
    <div className="page-container">
      <div className="glass-card">
        <h2 className="card-title">Biometric Portal</h2>

        <div className={`camera-wrapper ${cameraReady ? "active" : ""} ${status === "loading" ? "loading" : ""}`}>
          <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
          <div className="scan-line" />
          <div className="viewfinder-bracket bracket-tl" />
          <div className="viewfinder-bracket bracket-tr" />
          <div className="viewfinder-bracket bracket-bl" />
          <div className="viewfinder-bracket bracket-br" />
        </div>

        <button
          onClick={handleLogin}
          disabled={!cameraReady || status === "loading"}
          className="btn-primary"
        >
          {status === "loading" ? "Authenticating Face..." : "Scan & Verify Identity"}
        </button>

        {message && (
          <div className={`status-msg ${status === "error" ? "error" : "success"}`}>
            {message}
          </div>
        )}

        <p className="nav-text">
          Access credentials missing?{" "}
          <span className="nav-link" onClick={onGoToRegister}>
            Request Enrollment
          </span>
        </p>
      </div>
    </div>
  );
}