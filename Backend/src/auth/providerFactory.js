import { env } from "../config/env.js";
import { DemoAuthProvider } from "./providers/demoAuthProvider.js";
import { PlaceProAuthProvider } from "./providers/placeProAuthProvider.js";

export function createAuthProvider() {
  if (env.AUTH_PROVIDER === "placepro") return new PlaceProAuthProvider();
  return new DemoAuthProvider();
}
