"use client";

import { Check, Copy, Download, ExternalLink, KeyRound, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useCopy } from "@/hooks/use-copy";
import { shellThemes, type ShellThemeId } from "@/lib/design-tokens";

export function ShareKit({
  shareUrl,
  managementUrl,
  title,
  recipient,
  shellTheme = "ivory",
  songCount
}: {
  shareUrl: string;
  managementUrl?: string;
  title: string;
  recipient: string;
  shellTheme?: ShellThemeId;
  songCount: number;
}) {
  const { copiedKey, copyError, copyText } = useCopy();
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      color: { dark: "#1f1b18", light: "#fdfaf4" }
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [shareUrl]);

  function downloadManagementKey() {
    if (!managementUrl) return;
    const text = [
      `MusTape — Private Management Key`,
      `================================`,
      `Tape: ${title}`,
      `For: ${recipient}`,
      ``,
      `Receiver Share Link (send this):`,
      shareUrl,
      ``,
      `Private Management Link (DO NOT SHARE — lets you edit or delete this tape):`,
      managementUrl,
      ``,
      `Generated ${new Date().toISOString()}`
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mustape-key-${recipient.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "tape"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function downloadJCardPng() {
    const theme = shellThemes[shellTheme] || shellThemes.ivory;
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 1280;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Archival warm paper card background
    ctx.fillStyle = "#f9f4ea";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#d8cab6";
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, 864, 1184);

    // Top cassette band
    ctx.fillStyle = theme.swatch;
    ctx.fillRect(88, 96, 784, 340);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(88, 96, 784, 340);

    // Label card inside
    ctx.fillStyle = "#fdfaf4";
    ctx.fillRect(140, 148, 680, 236);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(140, 326, 680, 10);

    ctx.fillStyle = "#7a6652";
    ctx.font = "500 22px monospace";
    ctx.fillText(`MUSTAPE · SIDE A · ${songCount} ${songCount === 1 ? "TRACE" : "TRACES"}`, 176, 198);

    ctx.fillStyle = "#1f1b18";
    ctx.font = "bold 56px Georgia, serif";
    ctx.fillText(title.slice(0, 24), 176, 266);

    ctx.fillStyle = "#625345";
    ctx.font = "italic 34px Georgia, serif";
    ctx.fillText(`For ${recipient.slice(0, 30)}`, 176, 310);

    // QR Code
    if (qrDataUrl) {
      const img = new Image();
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = qrDataUrl;
      });
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(290, 520, 380, 380);
      ctx.strokeStyle = "#d8cab6";
      ctx.lineWidth = 3;
      ctx.strokeRect(290, 520, 380, 380);
      ctx.drawImage(img, 310, 540, 340, 340);
    }

    ctx.fillStyle = "#625345";
    ctx.textAlign = "center";
    ctx.font = "500 26px Georgia, serif";
    ctx.fillText("Scan to open when the room gets quiet.", 480, 965);

    ctx.fillStyle = "#8e7b65";
    ctx.font = "18px monospace";
    ctx.fillText(shareUrl.slice(0, 62), 480, 1020);

    ctx.fillStyle = "#1f1b18";
    ctx.font = "italic 26px Georgia, serif";
    ctx.fillText("The tape has reached its end. But memories rarely do.", 480, 1140);

    const pngUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = `mustape-jcard-${recipient.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "keepsake"}.png`;
    a.click();
  }

  return (
    <div className="grid gap-4">
      {copyError ? <p className="text-xs text-oxblood">{copyError}</p> : null}

      {/* Receiver link */}
      <div className="grid gap-2">
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-ink-400">
          Receiver link — send this to {recipient || "them"}
        </p>
        <div className="grid gap-3 rounded-[1.2rem] border border-brass/40 bg-brass/10 p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center">
          <p className="break-all font-mono text-xs text-ink-800 sm:text-sm">{shareUrl}</p>
          <button
            type="button"
            onClick={() => copyText(shareUrl, "share")}
            className="button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface))] px-4 text-sm text-ink-700 hover:border-brass"
          >
            {copiedKey === "share" ? <Check className="h-4 w-4 text-moss" /> : <Copy className="h-4 w-4" />}
            {copiedKey === "share" ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface))] px-4 text-sm text-ink-700 hover:border-brass"
          >
            <QrCode className="h-4 w-4" />
            QR Card
          </button>
          <a
            href={shareUrl}
            className="button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full bg-ink-900 px-4 text-sm text-paper-100 hover:bg-rosewood"
          >
            <ExternalLink className="h-4 w-4" />
            Open
          </a>
        </div>
      </div>

      {/* Expandable QR + printable J-Card */}
      {showQr && qrDataUrl ? (
        <div className="flex flex-col items-center gap-4 rounded-[1.3rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-6 text-center sm:flex-row sm:text-left">
          <img src={qrDataUrl} alt="QR code to open this MusTape" className="h-36 w-36 rounded-[0.8rem] border border-[rgb(var(--border))] bg-[#fdfaf4] p-2" />
          <div className="grid gap-3">
            <h4 className="font-display text-2xl text-ink-900">Tuck it into a real letter.</h4>
            <p className="max-w-md text-sm leading-6 text-ink-500">
              Download a printable cassette J-card with this scannable QR code — perfect for a gift box, bouquet, or envelope.
            </p>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <button
                type="button"
                onClick={downloadJCardPng}
                className="button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full bg-rosewood px-5 text-sm text-paper-100 hover:bg-ink-900"
              >
                <Download className="h-4 w-4" />
                Download Printable J-Card
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Private management key */}
      {managementUrl ? (
        <div className="grid gap-3 rounded-[1.2rem] border border-rosewood/35 bg-rosewood/[0.06] p-4 sm:grid-cols-[1fr_auto_auto] sm:items-center">
          <div className="min-w-0">
            <p className="mb-1 flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-[0.18em] text-rosewood">
              <KeyRound className="h-3.5 w-3.5" />
              Private management key — never share this
            </p>
            <p className="break-all font-mono text-xs text-ink-700">{managementUrl}</p>
            <p className="mt-1.5 text-xs text-ink-500">
              Stored only inside your URL fragment (<code className="font-mono">#</code>) so it never touches server logs. Save a backup to edit or delete later.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText(managementUrl, "manage")}
            className="button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full border border-rosewood/35 bg-[rgb(var(--surface))] px-4 text-sm text-rosewood hover:border-rosewood"
          >
            {copiedKey === "manage" ? <Check className="h-4 w-4 text-moss" /> : <Copy className="h-4 w-4" />}
            {copiedKey === "manage" ? "Copied" : "Copy Key"}
          </button>
          <button
            type="button"
            onClick={downloadManagementKey}
            className="button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full border border-rosewood/35 bg-[rgb(var(--surface))] px-4 text-sm text-rosewood hover:border-rosewood"
          >
            <Download className="h-4 w-4" />
            Save .txt
          </button>
        </div>
      ) : null}
    </div>
  );
}
