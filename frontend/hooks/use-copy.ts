"use client";

import { useCallback, useState } from "react";

export function useCopy() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState("");

  const copyText = useCallback(async (text: string, key = "default") => {
    if (!text) return false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.setAttribute("readonly", "");
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
      setCopiedKey(key);
      setCopyError("");
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2400);
      return true;
    } catch {
      setCopyError("Your browser blocked automatic copying — please select and copy the link manually.");
      return false;
    }
  }, []);

  return { copiedKey, copyError, copyText };
}
