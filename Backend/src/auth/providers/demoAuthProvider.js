import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/errors.js";
import { AuthenticationProvider } from "./authProvider.js";

function secureEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export class DemoAuthProvider extends AuthenticationProvider {
  async authenticate({ email, password }) {
    if (!env.DEMO_STUDENT_EMAIL || !env.DEMO_STUDENT_PASSWORD || !env.DEMO_STUDENT_EXTERNAL_ID) {
      throw new AppError("Demo authentication is not configured.", 503, "DEMO_AUTH_NOT_CONFIGURED");
    }

    const emailMatches = secureEqual(email.trim().toLowerCase(), env.DEMO_STUDENT_EMAIL.trim().toLowerCase());
    const passwordMatches = secureEqual(password, env.DEMO_STUDENT_PASSWORD);
    if (!emailMatches || !passwordMatches) {
      throw new AppError("Email or password is incorrect.", 401, "INVALID_CREDENTIALS");
    }

    return {
      provider: "demo",
      externalStudentId: env.DEMO_STUDENT_EXTERNAL_ID,
      verifiedEmail: env.DEMO_STUDENT_EMAIL.trim().toLowerCase(),
      displayName: env.DEMO_STUDENT_NAME || "Demo Student",
      accountStatus: "ACTIVE",
    };
  }
}
