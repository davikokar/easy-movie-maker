import { runBenchJob } from './decode-benchmark-shared';
import type { BenchJob, BenchReply } from './decode-benchmark-shared';

// The worker makes its own frame sources and MediaAccess, as the engine's worker does.
self.addEventListener('message', (event: MessageEvent<BenchJob>) => {
  const reply = (message: BenchReply) => self.postMessage(message);
  runBenchJob(event.data).then(
    (result) => reply({ result }),
    (error: unknown) => reply({ error: String(error) }),
  );
});
