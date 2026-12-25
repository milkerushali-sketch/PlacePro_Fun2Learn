import { env } from "../../config/env.js";
import { AppError } from "../../utils/errors.js";
import { AuthenticationProvider } from "./authProvider.js";

export class PlaceProAuthProvider extends AuthenticationProvider {
  async authenticate() {
    if (!env.PLACEPRO_AUTH_URL) {
      throw new AppError("PlacePro authentication is not configured.", 503, "PLACEPRO_NOT_CONFIGURED");
    }
    throw new AppError("PlacePro authentication provider is not connected.", 503, "PLACEPRO_PROVIDER_PENDING");
  }

  async validateSession() {
    throw new AppError("PlacePro session validation is not connected.", 503, "PLACEPRO_PROVIDER_PENDING");
  }

  async logout() {
    throw new AppError("PlacePro logout is not connected.", 503, "PLACEPRO_PROVIDER_PENDING");
  }
}
