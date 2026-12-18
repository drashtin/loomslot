export const cash = (p: number) =>
  (p / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
