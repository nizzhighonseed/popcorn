"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const PopcornCanvas = dynamic(() => import("./popcorn-canvas").then((module) => module.PopcornCanvas), {
  ssr: false,
  loading: () => null,
});

export function HeroPopcorn() {
  const [canUse3d, setCanUse3d] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const compact = window.matchMedia("(max-width: 700px)").matches;
    const saveData = "connection" in navigator && Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    setCanUse3d(!reduced && !compact && !saveData && "WebGLRenderingContext" in window);

    const node = document.getElementById("hero-kernel-art");
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: "100px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div id="hero-kernel-art" className="relative mx-auto aspect-square w-full max-w-[430px]" aria-label="A small bowl of popcorn kernels representing ideas ready to pop">
      <div className="absolute inset-[8%] rounded-full bg-brand-500/10 blur-3xl" />
      <div className="absolute inset-[15%] rounded-full border border-brand-300/10 bg-gradient-to-br from-brand-400/[0.09] via-transparent to-coral-500/[0.1]" />
      <div className="absolute inset-[23%] rounded-full border border-dashed border-brand-300/20" />
      <div className="absolute left-[18%] top-[25%] h-3 w-3 rounded-full bg-ice-300 shadow-[0_0_18px_rgba(114,188,232,0.65)] float-kernel" />
      <div className="absolute right-[19%] top-[31%] h-2.5 w-2.5 rounded-full bg-coral-400 shadow-[0_0_18px_rgba(242,107,91,0.7)] float-kernel" />
      <div className="absolute left-[24%] bottom-[29%] h-2 w-2 rounded-full bg-violet-300 shadow-[0_0_18px_rgba(145,136,245,0.7)] float-kernel" />
      <div className="absolute right-[26%] bottom-[24%] h-3.5 w-3.5 rounded-full bg-brand-300 shadow-[0_0_18px_rgba(255,209,102,0.65)] float-kernel" />
      {!canUse3d || !nearViewport ? (
        <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
          <div className="relative flex h-[52%] w-[58%] items-center justify-center rounded-[42%_42%_50%_50%] border border-white/10 bg-gradient-to-b from-brand-300 to-coral-500 shadow-[0_28px_70px_-30px_rgba(242,107,91,0.65)]">
            <div className="absolute -top-[22%] flex flex-wrap justify-center gap-1 px-2">
              {Array.from({ length: 10 }, (_, index) => <span key={index} className="float-kernel h-9 w-9 rounded-[46%_54%_48%_52%] border border-white/60 bg-gradient-to-br from-[#fff8e6] to-brand-200 shadow-[0_4px_14px_rgba(255,209,102,0.3)]" />)}
            </div>
            <span className="mt-8 text-5xl" aria-hidden="true">⌘</span>
          </div>
        </div>
      ) : <PopcornCanvas />}
      <span className="sr-only">POPCORN: ideas pop into solutions when we keep practicing.</span>
    </div>
  );
}
