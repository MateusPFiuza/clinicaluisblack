export function hexToRgb(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

const LIGHT_ONLY = ['bg', 'surface', 'ink'];

export function applyColors(colors: Record<string, string>, dark: boolean) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(colors)) {
    const rgb = hexToRgb(v);
    if (!rgb) continue;
    if (dark && (LIGHT_ONLY.includes(k) || ['healthy', 'patho', 'pending'].includes(k))) {
      root.style.removeProperty(`--${k}`);
      continue;
    }
    root.style.setProperty(`--${k}`, rgb);
  }
}

export function getTheme(): 'light' | 'dark' {
  const s = localStorage.getItem('lb-theme');
  if (s === 'dark' || s === 'light') return s;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function setTheme(t: 'light' | 'dark') {
  localStorage.setItem('lb-theme', t);
  document.documentElement.classList.toggle('dark', t === 'dark');
}
