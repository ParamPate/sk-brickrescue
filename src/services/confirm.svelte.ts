// In-app confirmation prompts. Native confirm()/alert() are suppressed in some
// embedded browsers (they return false at once), which silently blocked
// actions such as "Discard and start new", so the app asks with its own dialog.

export const confirmState = $state({
  open: false,
  message: "",
  confirmLabel: "OK",
  danger: false,
  notice: false // a message with only an OK button
});

let resolver: ((confirmed: boolean) => void) | null = null;

export function askConfirm(message: string, options: { confirmLabel?: string; danger?: boolean } = {}): Promise<boolean> {
  resolver?.(false);
  Object.assign(confirmState, {
    open: true,
    message,
    confirmLabel: options.confirmLabel ?? "OK",
    danger: options.danger ?? false,
    notice: false
  });
  return new Promise((resolve) => { resolver = resolve; });
}

export function showNotice(message: string): Promise<boolean> {
  resolver?.(false);
  Object.assign(confirmState, { open: true, message, confirmLabel: "OK", danger: false, notice: true });
  return new Promise((resolve) => { resolver = resolve; });
}

export function settleConfirm(confirmed: boolean) {
  if (!confirmState.open) return;
  confirmState.open = false;
  const resolve = resolver;
  resolver = null;
  resolve?.(confirmed);
}

// "No pop-ups" mode: adding or removing single pieces happens without a
// confirmation (and without animations). Big actions such as discarding a
// batch always ask. Remembered in this browser.
const QUICK_KEY = "sk-quick-edits";
function readQuick(): boolean {
  try {
    return localStorage.getItem(QUICK_KEY) === "1";
  } catch {
    return false;
  }
}
export const preferences = $state({ quickEdits: readQuick() });

export function setQuickEdits(enabled: boolean) {
  preferences.quickEdits = enabled;
  try {
    localStorage.setItem(QUICK_KEY, enabled ? "1" : "0");
  } catch {
    // Storage blocked: the choice lasts for this session.
  }
}

export function confirmPieceChange(message: string, options: { confirmLabel?: string; danger?: boolean } = {}): Promise<boolean> {
  return preferences.quickEdits ? Promise.resolve(true) : askConfirm(message, options);
}
