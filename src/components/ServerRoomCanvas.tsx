import { useEffect, useRef, useState } from "react";
import { mountServerRoomScene } from "../three/serverRoomScene";

export function ServerRoomCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let controller: ReturnType<typeof mountServerRoomScene> | null = null;
    try {
      controller = mountServerRoomScene(container, {
        reducedMotion: prefersReduced,
        onContextLost: () => setFallbackActive(true),
        onContextRestored: () => setFallbackActive(false),
      });
    } catch {
      setFallbackActive(true);
    }

    return () => {
      controller?.dispose();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden bg-[#050914] server-fallback-bg"
      aria-hidden="true"
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Subtle CSS fallback perspective grid when WebGL is unavailable */}
      {fallbackActive && (
        <div
          className="absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              "linear-gradient(rgba(34,211,238,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.2) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      )}

      {/* Measured contrast scrim so the central Bangla terminal stays razor-legible */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, rgba(5, 9, 20, 0.28) 0%, rgba(5, 9, 20, 0.56) 68%, rgba(5, 9, 20, 0.78) 100%)",
        }}
      />
    </div>
  );
}
