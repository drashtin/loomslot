import { Employees } from "../features/employees/Employees.tsx";
import { Machines } from "../features/machines/Machines.tsx";
import { Production } from "../features/production/Production.tsx";
import type { Mill, Booking, Save } from "../types/mill.ts";
export type OperationProps = {
  mill: Mill;
  rows: Booking[];
  date: string;
  save: Save;
};
export function Operations({
  page,
  ...props
}: OperationProps & { page: string }) {
  if (page === "Team") return <Employees {...props} />;
  if (page === "Factory") return <Machines {...props} />;
  return <Production {...props} />;
}
