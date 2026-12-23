"use client";

import { AccountHome } from "../account/account-home";

/**
 * The map of the app. Account and Menu are one page now: you, your wallet,
 * every section from the shared nav map, settings (including the language
 * switch) and sign out. Both read the same component and the same nav map.
 */
export function MenuScreen() {
  return <AccountHome title="Account" />;
}
