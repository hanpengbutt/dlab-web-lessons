"use client";

import { useState } from "react";

export function CopyButton({ text, label = "복사", className = "button button-secondary" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button type="button" className={className} onClick={copy}>
      {copied ? "복사했어요" : label}
    </button>
  );
}
