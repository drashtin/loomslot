export type Owner = {
  role?: string;
  name?: string;
  looms?: { name: string; status: string }[];
  email: string;
  factory: string;
  tenant: string;
  salt: string;
  hash: string;
};
export type Shift = {
  metres?: number;
  tenant: string;
  date: string;
  job: string;
  slot: number;
};
