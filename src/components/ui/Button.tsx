// src/components/ui/Button.tsx
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { springs } from "../../lib/motion";

type Variant = "filled" | "tonal" | "outlined";

interface ButtonProps {
  variant?: Variant;
  children: ReactNode;
  onClick?: () => void;
  icon?: ReactNode;
  fullWidth?: boolean;
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  title?: string;
}

const variantClass: Record<Variant, string> = {
  filled: "cc-btn-primary cc-light-wash cc-grain",
  tonal: "cc-btn-tonal",
  outlined: "cc-btn-outlined",
};

export function Button({
  variant = "filled",
  children,
  onClick,
  icon,
  fullWidth = false,
  className = "",
  disabled = false,
  type = "button",
  title
}: ButtonProps) {
  return (
    <motion.button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      whileTap={{ scale: disabled ? 1 : 0.96 }}
      transition={springs.snappy}
      className={`min-h-[56px] gap-2 ${fullWidth ? "w-full" : ""} ${variantClass[variant]} ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}
    >
      {icon}
      {children}
    </motion.button>
  );
}
