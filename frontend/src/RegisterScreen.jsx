import { useRef, useEffect, useState } from "react";

const USE_MOCK = false;

export default function RegisterScreen({ onGoToLogin }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "success" | "error"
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
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      streamRef.current = stream;
      setCameraReady(true);
    } catch (err) {
      setStatus("error");
      if (err.name === "NotAllowedError") {
        setMessage("Camera access denied. Please grant permissions.");
      } else if (err.name === "NotFoundError") {
        setMessage("No webcam was detected on this device.");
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

  async function handleRegister() {
    // Basic validation
    if (!name.trim() || !email.trim() || !password.trim()) {
      setStatus("error");
      setMessage("All registration details must be filled in.");
      return;
    }
    if (!cameraReady) {
      setStatus("error");
      setMessage("Webcam initialization is not complete.");
      return;
    }

    setStatus("loading");
    setMessage("");

    try {
      const imageBlob = await captureFrame();
      
      if (!imageBlob || imageBlob.size < 1000) {
        setStatus("error");
        setMessage("Webcam frame loading. Please wait a moment and try again.");
        return;
      }

      let data;
      let ok = true;

      if (USE_MOCK) {
        await new Promise(r => setTimeout(r, 1400));
        data = { success: true, message: "Registered successfully!" };
      } else {
        const formData = new FormData();
        formData.append("name", name);
        formData.append("email", email);
        formData.append("password", password);
        formData.append("selfie", imageBlob, "selfie.jpg");

        const response = await fetch("http://localhost:8080/register", {
          method: "POST",
          body: formData,
        });
        ok = response.ok;
        data = await response.json();
      }

      if (USE_MOCK ? data.success : ok) {
        setStatus("success");
        setMessage("Identity enrolled! Redirecting to login portal...");
        setTimeout(() => {
          onGoToLogin();
        }, 1500);
      } else {
        setStatus("error");
        setMessage(data.detail || "Registration rejected. Please verify photo quality.");
      }

    } catch (err) {
      setStatus("error");
      setMessage("Network connection error: " + err.message);
    }
  }

  return (
    <div className="page-container">
      <div className="glass-card">
        <h2 className="card-title">Enroll Identity</h2>

        {/* Camera viewport */}
        <div className={`camera-wrapper ${cameraReady ? "active" : ""} ${status === "loading" ? "loading" : ""}`}>
          <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
          <div className="scan-line" />
          <div className="viewfinder-bracket bracket-tl" />
          <div className="viewfinder-bracket bracket-tr" />
          <div className="viewfinder-bracket bracket-bl" />
          <div className="viewfinder-bracket bracket-br" />
        </div>

        {/* Input fields */}
        <div className="input-group">
          <input
            type="text"
            placeholder="Full Name"
            value={name}
            onChange={e => setName(e.target.value)}
            className="form-input"
            disabled={status === "loading"}
          />
        </div>
        <div className="input-group">
          <input
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="form-input"
            disabled={status === "loading"}
          />
        </div>
        <div className="input-group">
          <input
            type="password"
            placeholder="Secure Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="form-input"
            disabled={status === "loading"}
          />
        </div>

        {/* Register button */}
        <button
          onClick={handleRegister}
          disabled={!cameraReady || status === "loading"}
          className="btn-primary btn-success"
        >
          {status === "loading" ? "Processing Enrollment..." : "Capture & Create Account"}
        </button>

        {/* Status message banner */}
        {message && (
          <div className={`status-msg ${status === "error" ? "error" : "success"}`}>
            {message}
          </div>
        )}

        {/* Switch to login */}
        <p className="nav-text">
          Already have an account?{" "}
          <span className="nav-link" onClick={onGoToLogin}>
            Access Portal
          </span>
        </p>
      </div>
    </div>
  );
}
