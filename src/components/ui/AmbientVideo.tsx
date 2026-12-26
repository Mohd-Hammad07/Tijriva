"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useSafeReducedMotion } from "@/lib/useMediaCapabilities";

interface AmbientVideoProps {
  posterSrc: string;
  videoSrc?: string;
  priority?: boolean;
  lazyLoad?: boolean;
  sizes?: string;
  objectPosition?: string;
  className?: string;
}

/**
 * Locked-position ambient video layer with identical object-fit / object-position
 * between poster <Image> and <video>, eliminating framing mismatches on first paint,
 * rotation, Safari low-power mode, and prefers-reduced-motion.
 */
export function AmbientVideo({
  posterSrc,
  videoSrc,
  priority = false,
  lazyLoad = false,
  sizes = "100vw",
  objectPosition = "center center",
  className = "",
}: AmbientVideoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const prefersReducedMotion = useSafeReducedMotion();

  const [mounted, setMounted] = useState(false);
  const [shouldMountSource, setShouldMountSource] = useState(!lazyLoad);
  const [inView, setInView] = useState(!lazyLoad);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && lazyLoad) {
          setShouldMountSource(true);
        }
      },
      { rootMargin: "150px 0px", threshold: 0.05 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [lazyLoad]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || videoFailed || !videoSrc) return;

    if (prefersReducedMotion || !inView) {
      video.pause();
      return;
    }

    if (shouldMountSource) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Keep poster crisp and identically framed when autoplay is restricted
        });
      }
    }
  }, [inView, prefersReducedMotion, shouldMountSource, videoFailed, videoSrc]);

  const sharedMediaStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition,
  };

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden ${className}`}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
      }}
    >
      <Image
        src={posterSrc}
        alt=""
        fill
        priority={priority}
        sizes={sizes}
        style={sharedMediaStyle}
      />

      {mounted && videoSrc && !prefersReducedMotion && !videoFailed && shouldMountSource && (
        <video
          ref={videoRef}
          src={videoSrc}
          poster={posterSrc}
          muted
          autoPlay
          loop
          playsInline
          preload={lazyLoad ? "metadata" : "auto"}
          onError={() => setVideoFailed(true)}
          aria-hidden="true"
          style={{
            ...sharedMediaStyle,
            opacity: 1,
          }}
        />
      )}
    </div>
  );
}
