import { formatDuration, formatRemaining } from "./duration";

/**
 * What happens to the display during a session:
 * - `auto`: the system decides, following the Energy settings (the display may sleep on its own);
 * - `off`: the display is put to sleep right away;
 * - `on`: the display is kept awake (`-d`).
 */
export type DisplayMode = "auto" | "off" | "on";

/**
 * Reads a display mode typed by the user or chosen in a dropdown. Empty means `auto`;
 * anything unknown is `null`, so that the caller can refuse it rather than guess.
 */
export function parseDisplayMode(text: string | undefined): DisplayMode | null {
  const value = (text ?? "").trim().toLowerCase();
  if (value === "") return "auto";
  return value === "auto" || value === "off" || value === "on" ? value : null;
}

/**
 * The caffeinate process this extension started. Persisted in LocalStorage so that the menu bar,
 * which runs in a fresh JavaScript context on every refresh, can find it again.
 */
export interface Session {
  pid: number;
  /** Epoch milliseconds. */
  startedAt: number;
  /** Epoch milliseconds, or null when the session has no time limit. */
  endsAt: number | null;
  /** What was asked of the display when the session started. */
  display: DisplayMode;
  /** The process caffeinate waits for (`-w`), when there is one. */
  watched?: { pid: number; name: string };
}

const isPid = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value > 0;
const isDisplayMode = (value: unknown): value is DisplayMode => value === "auto" || value === "off" || value === "on";
const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Reads the stored JSON back. Anything unexpected is treated as "no session", never as an error. */
export function parseSession(raw: string | undefined): Session | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { pid, startedAt, endsAt, display, displayOff, watched } = value as Record<string, unknown>;

  if (!isPid(pid) || !isTime(startedAt)) return null;
  if (endsAt !== null && !isTime(endsAt)) return null;

  // A session stored by an earlier version only knows `displayOff`: true meant off, false meant on.
  const mode = display !== undefined ? display : typeof displayOff === "boolean" ? (displayOff ? "off" : "on") : undefined;
  if (!isDisplayMode(mode)) return null;

  const session: Session = { pid, startedAt, endsAt, display: mode };
  if (watched !== undefined) {
    const w = watched as Record<string, unknown> | null;
    if (typeof w !== "object" || w === null || !isPid(w.pid) || typeof w.name !== "string") return null;
    session.watched = { pid: w.pid, name: w.name };
  }
  return session;
}

/** What the session does, e.g. "Keeping Mac awake, display auto". */
function sessionTitle(session: Session): string {
  let title = "Keeping Mac awake";
  if (session.watched) title += ` while "${session.watched.name}" runs`;
  title += `, display ${session.display}`;
  return title;
}

/** The confirmation shown right after a start. */
export function startMessage(session: Session): string {
  const title = sessionTitle(session);
  if (session.endsAt === null) return title;
  return `${title} for ${formatDuration((session.endsAt - session.startedAt) / 1000)}`;
}

/** The menu bar's second line; null when there is nothing to count down. */
export function remainingLine(session: Session, now: number): string | null {
  if (session.endsAt !== null) return `${formatRemaining((session.endsAt - now) / 1000)} left`;
  return session.watched ? null : "unlimited";
}

export { sessionTitle };
