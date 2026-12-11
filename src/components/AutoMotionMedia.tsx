import React, { useEffect, useRef, useState } from 'react';

interface AutoMotionMediaProps {
  posterSrc: string;
  alt: string;
  aspectClass?: string;
  overlayCaption?: string;
  focalPosition?: string;
}

/**
 * Renders a crisp, proportional 16:9 / 4:3 visual reel that plays automatically
 * (muted, looping, zero playback controls, zero pause icon) with an editorial
 * photograph base and subtle ambient light-wave video canvas overlay.
 */
export function AutoMotionMedia({
  posterSrc,
  alt,
  aspectClass = 'aspect-video',
  overlayCaption,
  focalPosition = 'object-center'
}: AutoMotionMediaProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [streamReady, setStreamReady] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    const videoEl = videoRef.current;
    if (!ctx || !videoEl || typeof canvas.captureStream !== 'function') return;

    let rafId = 0;
    let phase = 0;

    const renderFrame = () => {
      phase += 0.015;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Subtle champagne gold & violet ambient light trails
      const grad = ctx.createLinearGradient(
        Math.sin(phase) * 200 + 200,
        0,
        canvas.width,
        canvas.height
      );
      grad.addColorStop(0, 'rgba(12, 25, 48, 0.12)');
      grad.addColorStop(0.5, 'rgba(199, 167, 108, 0.16)');
      grad.addColorStop(1, 'rgba(128, 98, 217, 0.18)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Flowing golden trajectory wave
      ctx.strokeStyle = 'rgba(199, 167, 108, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= canvas.width; x += 20) {
        const y =
          canvas.height * 0.72 +
          Math.sin(x * 0.012 + phase * 1.6) * 24 +
          Math.cos(x * 0.006 - phase) * 12;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      rafId = requestAnimationFrame(renderFrame);
    };

    try {
      renderFrame();
      const stream = canvas.captureStream(20);
      videoEl.srcObject = stream;
      videoEl.play().then(() => setStreamReady(true)).catch(() => {});
    } catch {
      // Poster + Ken Burns CSS fallback remains active
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (videoEl.srcObject) {
        const mediaStream = videoEl.srcObject as MediaStream;
        mediaStream.getTracks().forEach((t) => t.stop());
        videoEl.srcObject = null;
      }
    };
  }, []);

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-gradient-to-br from-[#0C1930] via-[#14243B] to-[#231942] group`}
    >
      {!imgError && (
        <img
          src={posterSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`w-full h-full object-cover ${focalPosition} animate-ken-burns transition-transform duration-700 group-hover:scale-[1.03]`}
        />
      )}
      <video
        ref={videoRef}
        autoPlay
        muted
        loop
        playsInline
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
          streamReady ? 'opacity-70' : 'opacity-0'
        }`}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1930]/85 via-[#0C1930]/20 to-transparent" />
      {overlayCaption && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4">
          <p className="text-sm sm:text-base font-medium text-[#FAF8F2] max-w-xl leading-snug">
            {overlayCaption}
          </p>
        </div>
      )}
    </div>
  );
}
