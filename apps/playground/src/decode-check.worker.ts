import { runDecodeJob } from './decode-check-shared';
import type { DecodeJob, DecodeReply } from './decode-check-shared';

// The worker makes its own frame source and MediaAccess: neither crosses a message.
self.addEventListener('message', (event: MessageEvent<DecodeJob>) => {
  const reply = (message: DecodeReply) => self.postMessage(message);
  runDecodeJob(event.data).then(
    (report) => reply({ report }),
    (error: unknown) => reply({ error: String(error) }),
  );
});
