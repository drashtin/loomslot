import { Moon } from "lucide-react";
export function ThemeSwitch() {
  return (
    <button
      className="theme"
      aria-label="Switch theme"
      onClick={() =>
        (localStorage.theme = document.body.classList.toggle("night")
          ? "night"
          : "light")
      }
    >
      <Moon size={17} />
    </button>
  );
}
