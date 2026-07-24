import type { LucideIcon } from "lucide-react";

interface IconChipProps {
  icon: LucideIcon;
  tone?: "sage" | "amber" | "harbor";
  size?: "sm" | "md";
  className?: string;
}

const toneStyles = {
  sage: "bg-light-sage/35 text-primary dark:bg-light-sage/20 dark:text-on-surface",
  amber: "bg-secondary/20 text-alert-amber-dark dark:bg-secondary/30 dark:text-alert-amber",
  harbor: "bg-primary/8 text-primary dark:bg-primary/20 dark:text-on-surface",
};

const sizeStyles = {
  sm: { chip: "w-8 h-8", icon: 16 },
  md: { chip: "w-11 h-11", icon: 20 },
};

export function IconChip({ icon: Icon, tone = "harbor", size = "md", className = "" }: IconChipProps) {
  const s = sizeStyles[size];
  return (
    <div className={`${s.chip} ${toneStyles[tone]} rounded-xl flex items-center justify-center flex-shrink-0 ${className}`}>
      <Icon size={s.icon} strokeWidth={1.75} />
    </div>
  );
}
