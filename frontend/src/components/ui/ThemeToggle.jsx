import { useId, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

const OPTIONS = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();
let transitionTimer;

const readPreference = () => {
  try {
    const stored = localStorage.getItem("theme");
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch (error) {
    console.error(error);
    return "system";
  }
};

let preference = readPreference();

const getPreference = () => preference;
const getSystemTheme = () => (media.matches ? "dark" : "light");

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const applyTheme = (theme) => {
  const root = document.documentElement;
  clearTimeout(transitionTimer);
  root.classList.add("theme-transition");
  root.dataset.theme = theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute("content", theme === "dark" ? "#100F0F" : "#F5F1EC");
    meta.removeAttribute("media");
  });
  transitionTimer = setTimeout(() => root.classList.remove("theme-transition"), 220);
};

const selectTheme = (next) => {
  preference = next;
  try {
    if (next === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", next);
  } catch (error) {
    console.error(error);
  }
  applyTheme(next === "system" ? getSystemTheme() : next);
  listeners.forEach((listener) => listener());
};

media.addEventListener("change", () => {
  if (preference === "system") applyTheme(getSystemTheme());
  listeners.forEach((listener) => listener());
});

const ThemeToggle = ({ className = "" }) => {
  const selected = useSyncExternalStore(subscribe, getPreference);
  const systemTheme = useSyncExternalStore(subscribe, getSystemTheme);
  const name = useId();
  const index = OPTIONS.findIndex((option) => option.value === selected);

  return (
    <div className={className}>
      <div role="radiogroup" aria-label="Theme" className="rounded-lg border border-line bg-bg p-1">
        <div className="relative grid grid-cols-3">
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/3 rounded-md bg-selected transition-transform duration-180 ease-enter"
            style={{ transform: `translateX(${index * 100}%)` }}
          />
          {OPTIONS.map(({ value, label, Icon }) => (
            <label
              key={value}
              className={`relative flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md text-label transition-colors duration-120 has-focus-visible:outline-2 has-focus-visible:outline-focus pointer-coarse:h-11 ${
                selected === value ? "text-fg" : "text-fg-muted hover:text-fg"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={value}
                checked={selected === value}
                onChange={() => selectTheme(value)}
                className="sr-only"
              />
              <Icon
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                className={selected === value ? "text-accent" : ""}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      {selected === "system" && (
        <p className="field-help px-2">Matches your device, currently {systemTheme}.</p>
      )}
    </div>
  );
};

export default ThemeToggle;