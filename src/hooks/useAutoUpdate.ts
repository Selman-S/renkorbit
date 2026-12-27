import { useEffect } from 'react';

const RELOADED_KEY = 'renkorbit_reloaded_for';
const CHECK_GAP_MS = 60_000;
/** Lets score uploads from the finished board go out before a reload */
const MENU_DELAY_MS = 3000;
const ENTRY_PATTERN = /\/assets\/index-[\w-]+\.js/;

// A page that just loaded is already current
let lastCheck = Date.now();

function runningEntry(): string | null {
  const scripts = [...document.querySelectorAll<HTMLScriptElement>('script[src]')];
  return scripts.map((s) => s.src.match(ENTRY_PATTERN)?.[0]).find(Boolean) ?? null;
}

/** Entry file of the deployed build when it differs from the running one */
async function findNewEntry(): Promise<string | null> {
  try {
    const response = await fetch('/', { cache: 'no-store' });
    if (!response.ok) return null;
    const deployed = (await response.text()).match(ENTRY_PATTERN)?.[0] ?? null;
    const running = runningEntry();
    return deployed && running && deployed !== running ? deployed : null;
  } catch {
    return null;
  }
}

/** Reload at most once per build, so a stale cache can't cause a loop */
function reloadFor(entry: string): void {
  try {
    if (sessionStorage.getItem(RELOADED_KEY) === entry) return;
    sessionStorage.setItem(RELOADED_KEY, entry);
  } catch {
    return;
  }
  window.location.reload();
}

/**
 * Installed apps stay in memory for days and keep running an old build.
 * While idle (menu, nothing open), reload once a newer build is deployed.
 */
export function useAutoUpdate(idle: boolean): void {
  useEffect(() => {
    if (!idle || !import.meta.env.PROD) return;
    let active = true;

    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastCheck < CHECK_GAP_MS) return;
      lastCheck = Date.now();
      const entry = await findNewEntry();
      if (!entry) return;
      if (active) reloadFor(entry);
      else lastCheck = 0; // Left the menu meanwhile — try again next time
    };

    const onVisible = () => void check();
    const timer = window.setTimeout(onVisible, MENU_DELAY_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [idle]);
}
