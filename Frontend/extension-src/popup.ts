type Tab = { title?: string; url?: string };
declare const chrome: {
  tabs: {
    query(query: { active: boolean; currentWindow: boolean }): Promise<Tab[]>;
    create(options: { url: string }): Promise<unknown>;
  };
  storage: {
    local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
};

const port = document.querySelector<HTMLInputElement>('#port')!;
const feedback = document.querySelector<HTMLParagraphElement>('#feedback')!;
async function openOrbit(capture: boolean) {
  feedback.textContent = '';
  try {
    const number = port.valueAsNumber;
    if (!port.checkValidity() || !Number.isInteger(number) || [3000, 8080, 9092].includes(number)) {
      feedback.textContent = 'Enter the port configured for Dot Pin.';
      return;
    }
    const destination = new URL('http://127.0.0.1:' + number + '/');
    if (capture) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.url || !/^https?:\/\//i.test(tab.url) || tab.url.length > 2048) {
        feedback.textContent = 'Open an HTTP or HTTPS page to capture it.';
        return;
      }
      destination.hash = new URLSearchParams({ capture: tab.url, title: (tab.title || tab.url).slice(0, 160) }).toString();
    }
    await chrome.storage.local.set({ port: number });
    await chrome.tabs.create({ url: destination.href });
  } catch {
    feedback.textContent = 'Could not open Dot Pin.';
  }
}

document.querySelector<HTMLButtonElement>('#capture')!.onclick = () => void openOrbit(true);
document.querySelector<HTMLButtonElement>('#open')!.onclick = () => void openOrbit(false);
void chrome.storage.local.get('port').then(settings => {
  if (typeof settings.port === 'number') port.value = String(settings.port);
}).catch(() => { feedback.textContent = 'Could not load the saved local port.'; });
export {};
