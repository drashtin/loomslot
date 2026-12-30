export const authPaths = {
  login: "/login",
  register: "/register",
  forgot: "/forgot-password",
  reset: "/reset-password",
  verify: "/verify-email",
} as const;
export const pages = [
  { path: "/dashboard", title: "Overview", page: "" },
  { path: "/shifts", title: "Shift planner", page: "" },
  { path: "/production", title: "Production", page: "Production" },
  {
    path: "/factory",
    title: "Factory",
    page: "Factory",
    roles: ["Owner", "Manager"],
  },
  { path: "/team", title: "Team", page: "Team", roles: ["Owner"] },
  ...[
    "Customers",
    "Orders",
    "Inventory",
    "Payroll",
    "Expenses",
    "Reports",
    "Activity history",
  ].map((page) => ({
    path: page === "Activity history" ? "/activity" : "/" + page.toLowerCase(),
    title: page,
    page,
    roles: ["Owner"],
  })),
];
export function allowed(path: string, role: string) {
  const route = pages.find((p) => p.path === path);
  return !!route && (!route.roles || route.roles.includes(role));
}
