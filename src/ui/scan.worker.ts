// Web Worker: runs the event scan off the main thread so the page never freezes.

import { scanEvents, type AstroEvent, type ScanRequest } from "../astro/events";

export type ScanMessage = { progress: number } | { done: AstroEvent[] } | { error: string };

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<ScanRequest>) => void) | null;
  postMessage: (message: ScanMessage) => void;
};

ctx.onmessage = (event) => {
  try {
    const scan = scanEvents(event.data);
    let last = -1;
    let step = scan.next();
    while (!step.done) {
      if (step.value - last >= 0.01) {
        last = step.value;
        ctx.postMessage({ progress: step.value });
      }
      step = scan.next();
    }
    ctx.postMessage({ done: step.value });
  } catch (error) {
    ctx.postMessage({ error: String(error) });
  }
};
