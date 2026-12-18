import { useState, useEffect } from "react";
import { Workspace } from "./layouts/Workspace.tsx";
import { AuthForm } from "./features/auth/AuthForm.tsx";
import { ThemeSwitch } from "./components/ui/ThemeSwitch.tsx";
export function App() {
  const [factory, set] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/me")
      .then(async (r) => set(r.ok ? (await r.json()).factory : ""))
      .catch(() => set(""));
    document.body.classList.toggle("night", localStorage.theme === "night");
  }, []);
  return (
    <>
      <ThemeSwitch />{" "}
      {factory === null ? null : factory ? (
        <Workspace factory={factory} />
      ) : (
        <AuthForm set={set} />
      )}
    </>
  );
}
