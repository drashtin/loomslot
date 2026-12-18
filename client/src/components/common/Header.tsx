import { Layers } from "lucide-react";
import { post } from "../../services/api.ts";
import type { Mill } from "../../types/mill.ts";
export function Header({
  mill,
  factory,
}: {
  mill: Mill | null;
  factory: string;
}) {
  return (
    <header>
      <strong>
        <Layers /> LoomSlot
      </strong>
      <span>
        {mill?.factory || factory} · {mill?.role}
      </span>
      <button
        onClick={async () => {
          await post("logout", {});
          location.reload();
        }}
      >
        Sign out
      </button>
    </header>
  );
}
