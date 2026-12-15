"use client";

import { AccountHome } from "../account/account-home";

/**
 * Account: who you are, your wallet, every section of the app, settings and
 * the way out. The same page as the Menu (see account/account-home.tsx), so
 * the two can never drift apart.
 */
export function MoreScreen() {
  return <AccountHome title="Account" />;
}
