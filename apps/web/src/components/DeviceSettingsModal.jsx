import React, { useEffect, useRef, useState, useCallback } from "react";
import { Sliders } from "lucide-react";
import { Modal } from "./studio/ui";
import { useStudioTheme } from "./studio/theme";
import { safeCloseAudioContext, createSafeAudioContext } from "../utils/audioUtils";

export default function DeviceSettingsModal({
  isOpen,
  onClose,
  activeCameraId,
  activeMicId,
  onSelectCamera,
  onSelectMic,
  activeStream,
}) {
  const t = useStudioTheme();
  const [cameras, setCameras] = useState([]);
  const [microphones, setMicrophones] = useState([]);
  const [speakers, setSpeakers] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState(activeCameraId || "");
  const [selectedMic, setSelectedMic] = useState(activeMicId || "");
  const [selectedSpeaker, setSelectedSpeaker] = useState(
    localStorage.getItem("sangam_speaker_id") || ""
  );
  const [backgroundEffect, setBackgroundEffect] = useState(
    () => (typeof localStorage !== "undefined" ? localStorage.getItem("sangam_background_effect") || "none" : "none")
  );
  const [noiseSuppression, setNoiseSuppression] = useState(
    () => (typeof localStorage !== "undefined" ? localStorage.getItem("sangam_noise_suppression") !== "false" : true)
  );
  const [micLevel, setMicLevel] = useState(0);
  const [supportsSinkId, setSupportsSinkId] = useState(false);
  const [isPlayingTestSound, setIsPlayingTestSound] = useState(false);
  const [deviceError, setDeviceError] = useState("");

  const previewVideoRef = useRef(null);
  const audioContextRef = useRef(null);
  const animFrameRef = useRef(null);
  const localPreviewStreamRef = useRef(null);

  // Check sinkId support
  useEffect(() => {
    if (typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype) {
      setSupportsSinkId(true);
    }
  }, []);

  // Enumerate devices
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === "videoinput");
      const audioInputs = devices.filter((d) => d.kind === "audioinput");
      const audioOutputs = devices.filter((d) => d.kind === "audiooutput");

      setCameras(videoInputs);
      setMicrophones(audioInputs);
      setSpeakers(audioOutputs);

      if (!selectedCamera && videoInputs.length > 0) {
        const storedCam = localStorage.getItem("sangam_camera_id");
        const found = videoInputs.find((c) => c.deviceId === storedCam);
        setSelectedCamera(found ? found.deviceId : videoInputs[0].deviceId);
      }
      if (!selectedMic && audioInputs.length > 0) {
        const storedMic = localStorage.getItem("sangam_mic_id");
        const found = audioInputs.find((m) => m.deviceId === storedMic);
        setSelectedMic(found ? found.deviceId : audioInputs[0].deviceId);
      }
      if (!selectedSpeaker && audioOutputs.length > 0) {
        const storedSpeaker = localStorage.getItem("sangam_speaker_id");
        const found = audioOutputs.find((s) => s.deviceId === storedSpeaker);
        setSelectedSpeaker(found ? found.deviceId : audioOutputs[0].deviceId);
      }
    } catch (err) {
      setDeviceError("Unable to enumerate devices: " + (err.message || "Unknown error"));
    }
  }, [selectedCamera, selectedMic, selectedSpeaker]);

  useEffect(() => {
    if (!isOpen) return;
    refreshDevices();
    if (navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener("devicechange", refreshDevices);
      return () => {
        navigator.mediaDevices.removeEventListener("devicechange", refreshDevices);
      };
    }
  }, [isOpen, refreshDevices]);

  // Camera preview in modal
  useEffect(() => {
    if (!isOpen) {
      if (localPreviewStreamRef.current) {
        localPreviewStreamRef.current.getTracks().forEach((t) => t.stop());
        localPreviewStreamRef.current = null;
      }
      return;
    }

    let isMounted = true;
    const startPreview = async () => {
      try {
        if (localPreviewStreamRef.current) {
          localPreviewStreamRef.current.getTracks().forEach((t) => t.stop());
        }

        const constraints = {
          video: selectedCamera ? { deviceId: { exact: selectedCamera } } : true,
          audio: false,
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localPreviewStreamRef.current = stream;
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
        }
      } catch (err) {
        if (isMounted) {
          setDeviceError("Camera preview error: " + (err.message || "Unavailable"));
        }
      }
    };

    startPreview();

    return () => {
      isMounted = false;
      if (localPreviewStreamRef.current) {
        localPreviewStreamRef.current.getTracks().forEach((t) => t.stop());
        localPreviewStreamRef.current = null;
      }
    };
  }, [isOpen, selectedCamera]);

  // Audio level meter
  useEffect(() => {
    if (!isOpen) {
      if (audioContextRef.current) {
        const ctx = audioContextRef.current;
        audioContextRef.current = null;
        safeCloseAudioContext(ctx);
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      setMicLevel(0);
      return;
    }

    let audioStream = null;
    let isCancelled = false;

    const setupMeter = async () => {
      try {
        const stream = activeStream?.getAudioTracks().length > 0
          ? activeStream
          : await navigator.mediaDevices.getUserMedia({
              audio: selectedMic ? { deviceId: { exact: selectedMic } } : true,
              video: false,
            });

        if (isCancelled) {
          if (stream !== activeStream) stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (stream !== activeStream) {
          audioStream = stream;
        }

        const ctx = createSafeAudioContext();
        if (!ctx) return;
        audioContextRef.current = ctx;

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateMeter = () => {
          if (isCancelled) return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          // Scale from 0 to 100
          const level = Math.min(100, Math.round((avg / 128) * 100));
          setMicLevel(level);
          animFrameRef.current = requestAnimationFrame(updateMeter);
        };

        updateMeter();
      } catch (_) {
        // Microphone access denied or in use
      }
    };

    setupMeter();

    return () => {
      isCancelled = true;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (audioContextRef.current) {
        const ctx = audioContextRef.current;
        audioContextRef.current = null;
        safeCloseAudioContext(ctx);
      }
      if (audioStream) {
        audioStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isOpen, selectedMic, activeStream]);

  // Play test sound
  const playTestSpeaker = () => {
    try {
      const ctx = createSafeAudioContext();
      if (!ctx) return;
      setIsPlayingTestSound(true);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.15); // E5
      osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.3); // G5

      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.6);

      setTimeout(() => {
        setIsPlayingTestSound(false);
        safeCloseAudioContext(ctx);
      }, 700);
    } catch (_) {
      setIsPlayingTestSound(false);
    }
  };

  const handleApply = () => {
    if (selectedCamera) {
      localStorage.setItem("sangam_camera_id", selectedCamera);
      onSelectCamera?.(selectedCamera);
    }
    if (selectedMic) {
      localStorage.setItem("sangam_mic_id", selectedMic);
      onSelectMic?.(selectedMic);
    }
    if (selectedSpeaker) {
      localStorage.setItem("sangam_speaker_id", selectedSpeaker);
    }
    localStorage.setItem("sangam_background_effect", backgroundEffect);
    localStorage.setItem("sangam_noise_suppression", noiseSuppression ? "true" : "false");
    onClose();
  };


  if (!isOpen) return null;

  const select = `w-full box-border px-3 py-2 rounded-xl border text-xs outline-none ${t.input}`;
  const label = `block text-xs font-medium mb-1.5 ${t.muted}`;
  const help = `m-0 mt-1.5 text-[11px] ${t.muted}`;
  const options = (list, kind, empty) =>
    list.length === 0 ? (
      <option value="">{empty}</option>
    ) : (
      list.map((d, i) => (
        <option key={d.deviceId || i} value={d.deviceId}>{d.label || `${kind} ${i + 1}`}</option>
      ))
    );

  return (
    <div className="sgm-root contents">
      <Modal title="Audio & Video Settings" icon={Sliders} onClose={onClose}>
        {deviceError && <div role="alert" className={`rounded-xl border px-3 py-2 mb-3 text-xs ${t.accentSoft}`}>{deviceError}</div>}

        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div>
            <label htmlFor="device-camera" className={label}>Camera</label>
            <select id="device-camera" className={select} value={selectedCamera} onChange={(e) => setSelectedCamera(e.target.value)}>
              {options(cameras, "Camera", "No cameras detected")}
            </select>
            <video ref={previewVideoRef} autoPlay playsInline muted aria-label="Camera preview" className="mt-2 w-full h-32 rounded-xl object-cover bg-black -scale-x-100" />
          </div>

          <div>
            <label htmlFor="device-mic" className={label}>Microphone</label>
            <select id="device-mic" className={select} value={selectedMic} onChange={(e) => setSelectedMic(e.target.value)}>
              {options(microphones, "Microphone", "No microphones detected")}
            </select>
            <div role="meter" aria-label="Input level" aria-valuenow={micLevel} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1.5 w-full rounded-full bg-black/20 overflow-hidden">
              <div className="h-full bg-[#D9A55B]" style={{ width: `${micLevel}%` }} />
            </div>
          </div>

          <div>
            <label htmlFor="device-speaker" className={label}>Speaker / Audio Output</label>
            {supportsSinkId ? (
              <select id="device-speaker" className={select} value={selectedSpeaker} onChange={(e) => setSelectedSpeaker(e.target.value)}>
                {options(speakers, "Speaker", "Default Output Device")}
              </select>
            ) : (
              <p className={help}>Your browser uses the system default audio output.</p>
            )}
            <button type="button" onClick={playTestSpeaker} disabled={isPlayingTestSound} className={`mt-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${t.surface} ${t.hover}`}>
              {isPlayingTestSound ? "Playing Test Chime..." : "Test Audio Output"}
            </button>
          </div>

          <div>
            <label htmlFor="device-background" className={label}>Visual Background Effects</label>
            <select id="device-background" className={select} value={backgroundEffect} onChange={(e) => setBackgroundEffect(e.target.value)} aria-label="Visual Background Effects">
              <option value="none">None (Standard Video)</option>
              <option value="blur">Background Blur</option>
              <option value="virtual-studio">Virtual Studio</option>
              <option value="virtual-office">Virtual Office</option>
            </select>
            <p className={help}>Your choice is saved, but is not yet applied to video.</p>
          </div>

          <div>
            <span className={label}>Audio Noise Suppression</span>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={noiseSuppression} onChange={(e) => setNoiseSuppression(e.target.checked)} className="w-4 h-4 m-0 accent-[#8A6020]" />
              Prefer suppression (saved, not yet applied)
            </label>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${t.surface} ${t.hover}`}>Cancel</button>
          <button type="button" onClick={handleApply} className={`px-4 py-2 rounded-xl text-xs cursor-pointer ${t.accentBg}`}>Save & Apply</button>
        </div>
      </Modal>
    </div>
  );
}
