import { useState, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Workspace } from "./layouts/Workspace.tsx";
import { AuthForm } from "./features/auth/AuthForm.tsx";
import { ThemeSwitch } from "./components/ui/ThemeSwitch.tsx";
import { authPaths, pages } from "./routes/paths.ts";
export function App() {
  const [factory, set] = useState<string | null>(null);
  const location = useLocation();
  useEffect(() => {
    fetch("/api/me")
      .then(async (r) => set(r.ok ? (await r.json()).factory : ""))
      .catch(() => set(""));
    document.body.classList.toggle("night", localStorage.theme === "night");
  }, []);
  const from = location.state?.from;
  const destination =
    typeof from === "string" && pages.some((p) => p.path === from.split("?")[0])
      ? from
      : "/dashboard";
  return (
    <>
      <ThemeSwitch />
      {factory === null ? (
        <main>
          <p role="status">Loading your workspace…</p>
        </main>
      ) : (
        <Routes>
          <Route
            path="/"
            element={
              <Navigate to={factory ? "/dashboard" : "/login"} replace />
            }
          />
          {Object.values(authPaths).map((path) => (
            <Route
              key={path}
              path={path}
              element={
                factory ? (
                  <Navigate to={destination} replace />
                ) : (
                  <AuthForm set={set} />
                )
              }
            />
          ))}
          <Route
            path="/*"
            element={
              factory ? (
                <Workspace factory={factory} />
              ) : pages.some((p) => p.path === location.pathname) ? (
                <Navigate
                  to="/login"
                  state={{ from: location.pathname + location.search }}
                  replace
                />
              ) : (
                <main className="auth">
                  <h1>Page not found</h1>
                  <a href="/login">Go to sign in</a>
                </main>
              )
            }
          />
        </Routes>
      )}
    </>
  );
}
