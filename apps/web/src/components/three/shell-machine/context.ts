import { createContext, useContext, type RefObject } from "react";

export const ShellTimeContext = createContext<RefObject<number> | null>(null);

export function useShellTime(): RefObject<number> {
  const ctx = useContext(ShellTimeContext);
  if (!ctx) {
    throw new Error("useShellTime must be used inside <ShellMachine />");
  }
  return ctx;
}
