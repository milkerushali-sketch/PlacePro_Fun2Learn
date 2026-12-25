export class AuthenticationProvider {
  async authenticate() {
    throw new Error("Authentication provider must implement authenticate()");
  }
}
