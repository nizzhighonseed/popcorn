import { cn } from "@/lib/utils";

export function PopcornMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className={cn("h-8 w-8", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M11.5 21.3c-3.1-1.6-3.3-6.2-.3-8.2 2-1.3 4.7-.5 5.7 1.5.2-3.7 4.3-6.1 7.5-4.1 1.8-3 6.4-3 8.1.1 3.9-1.1 7.5 2.4 6.3 6.3 2.8 1.9 2.6 6.1-.3 7.8l-1.2 1.1H13l-1.5-1.4Z" fill="#FFD166" stroke="#FFF6E6" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="m14.1 24.7 3.1 15h13.7l3.1-15" fill="#F26B5B" stroke="#FFF6E6" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="m17.2 39.7 1.4-1.9h11.1l1.2 1.9" stroke="#FFF6E6" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M20.2 27.1v7.4m7.6-7.4v7.4" stroke="#FFE0D9" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M8.2 8.8 6.8 7m34.1 5.2 2.2-1.1M7.9 27l-2 .3" stroke="#FFD166" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
