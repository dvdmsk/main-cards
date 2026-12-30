export const THEME_COLOR_STORAGE_KEY = 'mindcards_last_theme_color_v1';
export const DEFAULT_WORKSPACE_COLOR = '#14a890';

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

const THEME_SHADES: ReadonlyArray<readonly [number, number, number]> = [
  [50, 95, 0],
  [100, 88, 0],
  [200, 75, 0],
  [300, 55, 0],
  [400, 30, 0],
  [500, 0, 0],
  [600, 0, 22],
  [700, 0, 35],
  [800, 0, 48],
  [900, 0, 62],
  [950, 0, 78],
];

export function isValidHexColor(value: string | null | undefined): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value);
}

export function applyWorkspaceThemeColor(color: string, root: HTMLElement = document.documentElement): void {
  if (!isValidHexColor(color)) return;
  root.style.setProperty('--workspace-color', color);
  root.style.setProperty('--ui-accent', color);
  for (const [shade, white, black] of THEME_SHADES) {
    const tone = white
      ? `color-mix(in srgb, ${color}, white ${white}%)`
      : black
        ? `color-mix(in srgb, ${color}, black ${black}%)`
        : color;
    root.style.setProperty(`--color-indigo-${shade}`, tone);
    root.style.setProperty(`--color-teal-${shade}`, tone);
  }
}

export function clearWorkspaceThemeColor(root: HTMLElement = document.documentElement): void {
  root.style.removeProperty('--workspace-color');
  root.style.removeProperty('--ui-accent');
  for (const [shade] of THEME_SHADES) {
    root.style.removeProperty(`--color-indigo-${shade}`);
    root.style.removeProperty(`--color-teal-${shade}`);
  }
}

export function readCachedThemeColor(): string | null {
  try {
    const stored = window.localStorage.getItem(THEME_COLOR_STORAGE_KEY);
    return isValidHexColor(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function writeCachedThemeColor(color: string): void {
  if (!isValidHexColor(color)) return;
  try {
    window.localStorage.setItem(THEME_COLOR_STORAGE_KEY, color);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}
