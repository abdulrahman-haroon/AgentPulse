export type SchemeId = "jharoka" | "indigo" | "ocean" | "meadow" | "ember" | "rose" | "mono";
export type Mode = "system" | "light" | "dark";

export const SCHEMES: { id: SchemeId; label: string; swatch: string }[] = [
  { id: "jharoka", label: "Jharoka", swatch: "#2dd4bf" },
  { id: "indigo", label: "Indigo", swatch: "#8b93ff" },
  { id: "ocean", label: "Ocean", swatch: "#4cb4ff" },
  { id: "meadow", label: "Meadow", swatch: "#a3e635" },
  { id: "ember", label: "Ember", swatch: "#ff8a5c" },
  { id: "rose", label: "Rose", swatch: "#ff7aa8" },
  { id: "mono", label: "Mono", swatch: "#e8ecf2" },
];

const SCHEME_KEY = "agentpulse.scheme";
const MODE_KEY = "agentpulse.mode";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getScheme(): SchemeId {
  const v = read(SCHEME_KEY);
  return SCHEMES.some((s) => s.id === v) ? (v as SchemeId) : "jharoka";
}

export function getMode(): Mode {
  const v = read(MODE_KEY);
  return v === "light" || v === "dark" ? v : "system";
}

const dark = () => window.matchMedia("(prefers-color-scheme: dark)");

export function applyTheme() {
  const root = document.documentElement;
  const mode = getMode();
  root.dataset.scheme = getScheme();
  root.dataset.mode = mode === "system" ? (dark().matches ? "dark" : "light") : mode;
}

export function setScheme(id: SchemeId) {
  try {
    localStorage.setItem(SCHEME_KEY, id);
  } catch {
    return;
  } finally {
    applyTheme();
  }
}

export function setMode(mode: Mode) {
  try {
    if (mode === "system") localStorage.removeItem(MODE_KEY);
    else localStorage.setItem(MODE_KEY, mode);
  } catch {
    return;
  } finally {
    applyTheme();
  }
}

export function watchTheme() {
  applyTheme();
  dark().addEventListener("change", applyTheme);
  window.addEventListener("storage", (e) => {
    if (e.key === SCHEME_KEY || e.key === MODE_KEY) applyTheme();
  });
}
