"use client";

import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      // Keep the in-page theme when storage is blocked.
    }
  }
  return (
    <button className="icon" onClick={toggle} aria-label="Ganti tema" title="Ganti tema">
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </button>
  );
}
