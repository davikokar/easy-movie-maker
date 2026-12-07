import { runProbe } from './media-check-shared';
import type { ProbeReply, ProbeRequest } from './media-check-shared';

// The worker creates its own MediaAccess: adapters never cross a message.
self.addEventListener('message', (event: MessageEvent<ProbeRequest>) => {
  const reply = (message: ProbeReply) => self.postMessage(message);
  runProbe(event.data).then(
    (outcome) => reply({ outcome }),
    (error: unknown) => reply({ error: String(error) }),
  );
});
