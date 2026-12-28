"use client";

import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function VoiceRecorder({ onRecorded }: { onRecorded: (file: File, suggestedTitle: string) => void }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function startRecording() {
    setError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Voice recording isn't supported in this browser. Upload an audio file instead.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || "audio/webm";
        const ext = finalMime.includes("mp4") ? ".m4a" : finalMime.includes("ogg") ? ".ogg" : ".webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const file = new File([blob], `voice-note-${Date.now()}${ext}`, { type: finalMime });
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (blob.size > 0) {
          onRecorded(file, "Voice Note");
        }
      };

      recorder.start();
      setSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => {
          if (s >= 179) {
            stopRecording();
            return s;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setError("Microphone access was declined. Allow mic access or upload an audio file.");
    }
  }

  function stopRecording() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setRecording(false);
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={recording ? stopRecording : startRecording}
        className={`button-lift touch-target inline-flex w-full items-center justify-center gap-2 rounded-full border px-4 text-sm font-medium ${
          recording
            ? "border-oxblood bg-oxblood text-paper-100"
            : "border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.7)] text-ink-700 hover:border-rosewood hover:text-rosewood"
        }`}
      >
        {recording ? (
          <>
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-paper-100" />
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop Recording ({mm}:{ss})
          </>
        ) : (
          <>
            <Mic className="h-4 w-4 text-rosewood" />
            Record a Voice Memo
          </>
        )}
      </button>
      {error ? <p className="text-xs text-oxblood">{error}</p> : null}
    </div>
  );
}
