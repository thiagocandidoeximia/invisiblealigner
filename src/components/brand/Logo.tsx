import { cn } from "@/lib/utils";

type Size = "sm" | "md" | "lg";

const sizes: Record<Size, { line: string; tag: string; divider: string }> = {
  sm: {
    line: "text-base sm:text-lg leading-none",
    tag: "text-[9px] tracking-tag mt-1",
    divider: "w-16 my-1",
  },
  md: {
    line: "text-2xl sm:text-3xl leading-[0.96]",
    tag: "text-[11px] tracking-tag mt-2",
    divider: "w-32 my-2",
  },
  lg: {
    line: "text-4xl sm:text-5xl leading-[0.96]",
    tag: "text-sm tracking-tag mt-3",
    divider: "w-48 my-3",
  },
};

export function Logo({
  size = "md",
  className,
}: {
  size?: Size;
  className?: string;
}) {
  const s = sizes[size];
  return (
    <div className={cn("inline-flex flex-col", className)}>
      <span className={cn("font-extrabold tracking-wide2", s.line)}>
        INVISIBLE
      </span>
      <span
        className={cn(
          "font-extrabold tracking-wide2 ia-wordmark-aligner",
          s.line,
        )}
      >
        ALIGNER
      </span>
      <div
        className={cn(
          "h-px bg-gradient-to-r from-white/85 to-white/15",
          s.divider,
        )}
      />
      <span className={cn("font-semibold uppercase text-white", s.tag)}>
        Performance para sorrir
      </span>
    </div>
  );
}
