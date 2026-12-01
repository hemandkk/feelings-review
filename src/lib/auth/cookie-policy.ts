export type CookieSecurityInput = {
  appUrl: string;
  vercel: boolean;
};

/**
 * Vercel deployments always mark the session cookie Secure.
 * Local HTTP Docker keeps it unset when APP_URL is http, so the browser stores it.
 * Self-hosted HTTPS should set APP_URL to the public https origin.
 */
export function shouldUseSecureCookie(input: CookieSecurityInput): boolean {
  if (input.vercel) {
    return true;
  }

  return input.appUrl.startsWith('https://');
}
