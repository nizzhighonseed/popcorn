"use client";

import { motion, useReducedMotion } from "framer-motion";

const KERNELS = [
  { x: -55, y: -64, rotate: -35, color: "bg-brand-300" },
  { x: -25, y: -92, rotate: 28, color: "bg-coral-300" },
  { x: 8, y: -74, rotate: 55, color: "bg-ice-300" },
  { x: 42, y: -102, rotate: -25, color: "bg-violet-300" },
  { x: 64, y: -58, rotate: 34, color: "bg-brand-200" },
];

export function KernelPopCelebration({ label = "Accepted! Nice work." }: { label?: string }) {
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none absolute right-4 top-4 z-20" role="status" aria-live="polite">
      <div className="relative h-24 w-44 [perspective:500px]">
        {KERNELS.map((kernel, index) => (
          <motion.span
            key={`${kernel.x}-${index}`}
            aria-hidden="true"
            className={`absolute left-1/2 top-14 h-5 w-6 rounded-[45%_55%_48%_52%] border border-white/60 ${kernel.color} shadow-[0_3px_8px_rgba(0,0,0,0.2)]`}
            initial={reduce ? false : { opacity: 0, scale: 0.3, x: -12, y: 0, rotateX: 0, rotateZ: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: [0, 1, 1, 0], scale: [0.3, 1, 0.9], x: kernel.x, y: kernel.y, rotateX: 360, rotateZ: kernel.rotate }}
            transition={{ duration: reduce ? 0 : 0.75, delay: reduce ? 0 : index * 0.035, ease: "easeOut" }}
            style={{ transformStyle: "preserve-3d" }}
          />
        ))}
        <motion.span className="absolute right-0 top-0 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-bold text-emerald-200 shadow-lg backdrop-blur" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: reduce ? 0 : 0.12 }}>
          {label}
        </motion.span>
      </div>
    </div>
  );
}
