export const machines = [
  "Jacquard",
  "Rapier",
  "Air jet",
  "Dobby",
  "Water jet",
  "Shuttle",
];
export const shifts = ["06–14", "14–22", "22–06"];
export function day(n = 0) {
  return new Date(Date.now() + 19800000 + n * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function valid(date) {
  return (
    typeof date === "string" &&
    Array.from({ length: 31 }, (_, i) => day(i)).includes(date)
  );
}
export function validJob(b) {
  return (
    valid(b?.date) &&
    Number.isInteger(b.slot) &&
    b.slot >= 0 &&
    b.slot < 300 &&
    typeof b.job === "string" &&
    /^[\w .-]{2,32}$/.test(b.job.trim())
  );
}
