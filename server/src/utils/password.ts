import { scrypt } from "node:crypto";
import { promisify } from "node:util";
export const derive = promisify(scrypt);
