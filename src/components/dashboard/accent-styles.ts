export type Accent =
  | "emerald"
  | "teal"
  | "lime"
  | "sky"
  | "slate"
  | "amber";

export type AccentStyle = {
  tile: string;
  border: string;
  icon: string;
  chip: string;
};

export const ACCENT_STYLES: Record<Accent, AccentStyle> = {
  emerald: {
    tile: "bg-gradient-to-br from-emerald-600 to-emerald-500 text-white",
    border: "border-emerald-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  teal: {
    tile: "bg-gradient-to-br from-teal-600 to-teal-500 text-white",
    border: "border-teal-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  lime: {
    tile: "bg-gradient-to-br from-lime-600 to-lime-500 text-white",
    border: "border-lime-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  sky: {
    tile: "bg-gradient-to-br from-sky-600 to-sky-500 text-white",
    border: "border-sky-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  slate: {
    tile: "bg-gradient-to-br from-slate-900 to-slate-700 text-white",
    border: "border-slate-700/60",
    icon: "bg-white/10 text-white ring-1 ring-white/15",
    chip: "bg-white/15 text-white",
  },
  amber: {
    tile: "bg-gradient-to-br from-amber-500 to-orange-500 text-white",
    border: "border-amber-300/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
};
