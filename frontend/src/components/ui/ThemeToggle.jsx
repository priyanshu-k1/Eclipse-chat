import { useState } from "react";
import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";

const getTheme = () =>
  document.documentElement.dataset.theme ||
  localStorage.getItem("theme") ||
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const ThemeToggle = ({ className = "" }) => {
  const [theme, setTheme] = useState(getTheme);
  const isDark = theme === "dark";
  const Icon = isDark ? Moon : Sun;

  const toggle = () => {
    const next = isDark ? "light" : "dark";
    const root = document.documentElement;
    root.classList.add("theme-transition");
    root.dataset.theme = next;
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute("content", next === "dark" ? "#100F0F" : "#F5F1EC");
      meta.removeAttribute("media");
    });
    try {
      localStorage.setItem("theme", next);
    } catch (error) {
      console.error(error);
    }
    setTheme(next);
    setTimeout(() => root.classList.remove("theme-transition"), 220);
  };

  return (
    <button type="button" onClick={toggle} aria-label={`Switch to ${isDark ? "light" : "dark"} theme`} className={`btn btn-sm border-line bg-elevated text-fg ${className} rounded-2xl`}>
      <motion.span key={theme} initial={{ rotate: -60, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}>
        <Icon size={16} strokeWidth={1.5} />
      </motion.span>
      {isDark ? "Dark" : "Light"}
    </button>
  );
};

export default ThemeToggle;
