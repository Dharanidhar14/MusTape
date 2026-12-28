"use client";

import { useCallback, useEffect, useRef } from "react";
import type { ComposerSong } from "@/lib/mustape";

export function useBlobUrls() {
  const mapRef = useRef<Map<string, string>>(new Map());

  const getOrCreate = useCallback((song: ComposerSong & { type: "local" }): string => {
    if (song.audioUrl && !song.file) return song.audioUrl;
    const existing = mapRef.current.get(song.clientId);
    if (existing) return existing;
    if (!song.file) return song.audioUrl || "";
    const url = URL.createObjectURL(song.file);
    mapRef.current.set(song.clientId, url);
    return url;
  }, []);

  const get = useCallback((song?: ComposerSong): string => {
    if (!song || song.type !== "local") return "";
    if (song.audioUrl && !song.file) return song.audioUrl;
    return mapRef.current.get(song.clientId) || "";
  }, []);

  const revoke = useCallback((clientId: string) => {
    const url = mapRef.current.get(clientId);
    if (url) {
      URL.revokeObjectURL(url);
      mapRef.current.delete(clientId);
    }
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    return () => {
      map.forEach((url) => URL.revokeObjectURL(url));
      map.clear();
    };
  }, []);

  return { getOrCreate, get, revoke };
}
