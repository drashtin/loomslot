type Loom = { name: string; status: string };
export type Mill = {
  factory: string;
  role: string;
  looms: Loom[];
  team: { email: string; name: string; role: string }[];
};
export type Booking = {
  slot: number;
  date: string;
  job: string;
  metres?: number;
};
export type Save = (path: string, body: object) => Promise<boolean>;
