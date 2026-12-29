declare const __VERSION__: string;

// the day and the commit this was built from
export const VERSION = __VERSION__;
const EVERY = 60_000;
const RELOADED = 'reloaded';

async function check(stopped: () => boolean): Promise<void> {
  // an address nobody has asked for before, so that no cache has an answer
  const answer = await fetch(`version.txt?${Date.now()}`, { cache: 'no-store' });
  if (!answer.ok || (await answer.text()).trim() === VERSION || stopped()) return;
  // the page itself may lag behind, so not over and over
  if (Date.now() - Number(sessionStorage.getItem(RELOADED)) < EVERY) return;
  sessionStorage.setItem(RELOADED, String(Date.now()));
  window.location.reload();
}

// Reloads the page once there is a newer version of it, until the function it returns is called
export function keepUpToDate(): () => void {
  // nothing to compare with on the dev server
  if (!import.meta.env.PROD) return () => undefined;
  let over = false;
  // without a network he plays what he has
  const look = (): void => void check(() => over).catch(() => undefined), timer = window.setInterval(look, EVERY);
  look();
  return () => {
    over = true;
    window.clearInterval(timer);
  };
}
