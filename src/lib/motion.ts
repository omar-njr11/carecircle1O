// src/lib/motion.ts
// Spring presets — the physical, weighted feel of native iOS/Material motion,
// replacing flat CSS ease() transitions everywhere they're used for interaction.

export const springs = {
  // Buttons, taps, small interactive elements — quick, slight settle
  snappy: { type: 'spring', stiffness: 500, damping: 30, mass: 0.7 } as const,

  // Verdict card entrance, screen content appearing — confident, no bounce
  gentle: { type: 'spring', stiffness: 260, damping: 28, mass: 1 } as const,

  // Sheets, drawers, modals sliding in
  sheet: { type: 'spring', stiffness: 380, damping: 34, mass: 1 } as const,
};

// For non-spring cases (color/opacity fades) — Apple's ease-out-expo curve,
// not the default linear `ease` Tailwind/CSS ships with.
export const easings = {
  standard: [0.16, 1, 0.3, 1] as const,
  decelerate: [0, 0, 0.2, 1] as const,
};

// Staggered list reveals for CareLog and DailyCareChecklist
export const listContainer = {
  animate: { transition: { staggerChildren: 0.06 } },
};

export const listItem = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: springs.gentle,
};
