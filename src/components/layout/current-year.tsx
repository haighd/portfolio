"use client";

import * as React from "react";

const subscribe = () => () => {};
const thisYear = () => new Date().getFullYear();

/**
 * The visitor's current year. Pages are built once per deploy, so the built
 * year shows until JavaScript runs.
 */
export function CurrentYear({ builtYear }: { builtYear: number }) {
  return React.useSyncExternalStore(subscribe, thisYear, () => builtYear);
}
