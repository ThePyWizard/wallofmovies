export type Paint = { bg: string; ink: string; alt: string };
export const PAINTS = {
  yellow: { bg: '#ffd21f', ink: '#17130a', alt: '#f5bd00' },
  tomato: { bg: '#ff6242', ink: '#1c0803', alt: '#f04a29' },
  sky: { bg: '#8ccbff', ink: '#06192b', alt: '#6bb8f7' },
  mint: { bg: '#7fe0b0', ink: '#04231a', alt: '#5fce99' },
  lilac: { bg: '#cbb2ff', ink: '#170a33', alt: '#b697fa' },
  white: { bg: '#ffffff', ink: '#141414', alt: '#e9e9ec' },
  black: { bg: '#141216', ink: '#ffffff', alt: '#29252e' },
} satisfies Record<string, Paint>;
export type PaintName = keyof typeof PAINTS;
