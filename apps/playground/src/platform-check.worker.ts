import { runStorageChecks } from './platform-check-shared';
import type { CheckReply, CheckRequest } from './platform-check-shared';

// The worker creates its own MediaAccess and AppPaths: adapters never cross a message.
self.addEventListener('message', (event: MessageEvent<CheckRequest>) => {
  const reply = (message: CheckReply) => self.postMessage(message);
  runStorageChecks('worker', event.data).then(
    (results) => reply({ results }),
    (error: unknown) => reply({ error: String(error) }),
  );
});
