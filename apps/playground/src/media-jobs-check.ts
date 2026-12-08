import { createMediaJobClient } from '@moviemaker/media';
import type {
  JobHandle,
  JobInputs,
  JobKind,
  JobOutcome,
  JobPriority,
  MediaJobClient,
} from '@moviemaker/media';
import type { AppArea } from '@moviemaker/platform';
import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { STATS_REPLY, STATS_REQUEST } from './media-jobs-check-shared';
import type { JobsWorkerOptions, JobsWorkerStats } from './media-jobs-check-shared';

type Rgb = readonly [number, number, number];

/** What the Chrome specs read of a stored picture. */
export interface ImageReport {
  readonly size: number;
  /** The first three and the last two bytes. */
  readonly head: readonly number[];
  readonly tail: readonly number[];
  readonly decoded: boolean;
  readonly width: number;
  readonly height: number;
  /** The mean colour of the middle fifth of each quadrant: top-left, top-right, bottom-left, bottom-right. */
  readonly quadrants: readonly Rgb[];
  /** The mean colour of a strip inside the top of the ring. */
  readonly ring: Rgb;
}

export interface StoredFileInfo {
  readonly name: string;
  readonly size: number;
}

/** What the Chrome specs call on the page. */
export interface JobsHook {
  /** Starts a job worker and a client over it; resolves a session number once the worker answers. */
  start(options: JobsWorkerOptions): Promise<number>;
  /** Resolves the job's number in its session. */
  submit<K extends JobKind>(
    session: number,
    kind: K,
    input: JobInputs[K],
    options?: { readonly priority?: JobPriority },
  ): number;
  outcome(session: number, job: number): Promise<JobOutcome<JobKind>>;
  cancel(session: number, job: number): void;
  setPriority(session: number, job: number, priority: JobPriority): void;
  /** The progress fractions the client reported for the job so far. */
  progress(session: number, job: number): readonly number[];
  /** The jobs' numbers in the order their outcomes settled. */
  settledOrder(session: number): readonly number[];
  /** Cancels every job of the session's client. */
  dispose(session: number): void;
  /** Ends the session's worker. */
  stop(session: number): void;
  stats(session: number): Promise<JobsWorkerStats>;
  /** Errors the session's worker raised. */
  workerErrors(session: number): readonly string[];
  store: {
    list(area: AppArea): Promise<readonly StoredFileInfo[]>;
    /** Writes the file whole, replacing one of the name. */
    write(area: AppArea, name: string, base64: string): Promise<string>;
    read(area: AppArea, name: string): Promise<string>;
    /** Removes the whole folder of the area, as the browser or a user may. */
    removeArea(area: AppArea): Promise<void>;
    /** The files left in the browser's hidden staging folder. */
    staged(): Promise<readonly string[]>;
    location(area: AppArea, name: string): string;
  };
  inspectImage(location: string): Promise<ImageReport>;
}

interface Session {
  readonly worker: Worker;
  readonly client: MediaJobClient;
  readonly handles: Map<number, JobHandle<JobKind>>;
  readonly outcomes: Map<number, Promise<JobOutcome<JobKind>>>;
  readonly progress: Map<number, number[]>;
  readonly settled: number[];
  readonly errors: string[];
  readonly waiting: ((stats: JobsWorkerStats) => void)[];
  nextJob: number;
}

const sessions = new Map<number, Session>();
let nextSession = 0;

function sessionOf(number: number): Session {
  const session = sessions.get(number);
  if (session === undefined) throw new Error(`no job session ${number}`);
  return session;
}

function jobOf(session: Session, job: number): JobHandle<JobKind> {
  const handle = session.handles.get(job);
  if (handle === undefined) throw new Error(`no job ${job}`);
  return handle;
}

function stats(session: Session): Promise<JobsWorkerStats> {
  return new Promise((resolve) => {
    session.waiting.push(resolve);
    session.worker.postMessage({ type: STATS_REQUEST });
  });
}

async function start(options: JobsWorkerOptions): Promise<number> {
  const worker = new Worker(new URL('./media-jobs.worker.ts', import.meta.url), {
    type: 'module',
    name: JSON.stringify(options),
  });
  const session: Session = {
    worker,
    client: createMediaJobClient(worker),
    handles: new Map(),
    outcomes: new Map(),
    progress: new Map(),
    settled: [],
    errors: [],
    waiting: [],
    nextJob: 0,
  };
  worker.addEventListener('message', (event: MessageEvent<{ type?: unknown; stats?: unknown }>) => {
    if (event.data.type === STATS_REPLY)
      session.waiting.shift()?.(event.data.stats as JobsWorkerStats);
  });
  worker.addEventListener('error', (event) => session.errors.push(event.message));
  const number = nextSession;
  nextSession += 1;
  sessions.set(number, session);
  await stats(session);
  return number;
}

function submit<K extends JobKind>(
  number: number,
  kind: K,
  input: JobInputs[K],
  options: { readonly priority?: JobPriority } = {},
): number {
  const session = sessionOf(number);
  const job = session.nextJob;
  session.nextJob += 1;
  const progress: number[] = [];
  session.progress.set(job, progress);
  const handle = session.client.submit(kind, input, {
    ...(options.priority === undefined ? {} : { priority: options.priority }),
    onProgress: (fraction) => progress.push(fraction),
  });
  session.handles.set(job, handle as JobHandle<JobKind>);
  session.outcomes.set(
    job,
    handle.outcome.then((outcome) => {
      session.settled.push(job);
      return outcome as JobOutcome<JobKind>;
    }),
  );
  return job;
}

function stop(number: number): void {
  const session = sessionOf(number);
  session.worker.terminate();
  sessions.delete(number);
}

const appPaths = () => createBrowserAppPaths();

async function readAll(location: string): Promise<Uint8Array<ArrayBuffer>> {
  const opened = await createBrowserMediaAccess().open(location);
  if (!opened.ok) throw new Error(`open ${location}: ${opened.failure.code}`);
  try {
    const read = await opened.value.read(0, opened.value.size);
    if (!read.ok) throw new Error(`read ${location}: ${read.failure.code}`);
    return read.value;
  } finally {
    opened.value.close();
  }
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(text);
}

async function listStore(area: AppArea): Promise<readonly StoredFileInfo[]> {
  const listed = await appPaths().store(area).list();
  if (!listed.ok) {
    if (listed.failure.code === 'not-found') return [];
    throw new Error(`list ${area}: ${listed.failure.code}`);
  }
  return listed.value.map(({ name, size }) => ({ name, size }));
}

async function writeToStore(area: AppArea, name: string, base64: string): Promise<string> {
  const store = appPaths().store(area);
  const writer = await store.create(name);
  if (!writer.ok) throw new Error(`create ${name}: ${writer.failure.code}`);
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const written = await writer.value.write(0, bytes);
  if (!written.ok) throw new Error(`write ${name}: ${written.failure.code}`);
  const closed = await writer.value.close();
  if (!closed.ok) throw new Error(`close ${name}: ${closed.failure.code}`);
  return store.location(name);
}

async function readFromStore(area: AppArea, name: string): Promise<string> {
  return toBase64(await readAll(appPaths().store(area).location(name)));
}

async function removeArea(area: AppArea): Promise<void> {
  const root = await navigator.storage.getDirectory();
  try {
    await root.removeEntry(area, { recursive: true });
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
  }
}

async function stagedFiles(): Promise<readonly string[]> {
  const root = await navigator.storage.getDirectory();
  const names: string[] = [];
  try {
    const directory = await root.getDirectoryHandle('.tmp');
    for await (const name of directory.keys()) {
      // Chromium lists a swap file beside the file of an open writable.
      if (!name.endsWith('.crswap')) names.push(name);
    }
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
  }
  return names;
}

function meanColour(
  data: Uint8ClampedArray,
  width: number,
  region: { x: number; y: number; width: number; height: number },
): Rgb {
  const sums = [0, 0, 0];
  for (let y = region.y; y < region.y + region.height; y += 1) {
    for (let x = region.x; x < region.x + region.width; x += 1) {
      const at = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) sums[channel]! += data[at + channel]!;
    }
  }
  const count = region.width * region.height;
  return [sums[0]! / count, sums[1]! / count, sums[2]! / count];
}

async function inspectImage(location: string): Promise<ImageReport> {
  const bytes = await readAll(location);
  const base = {
    size: bytes.length,
    head: [...bytes.subarray(0, 3)],
    tail: [...bytes.subarray(Math.max(0, bytes.length - 2))],
  };
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes]));
  } catch {
    return { ...base, decoded: false, width: 0, height: 0, quadrants: [], ring: [0, 0, 0] };
  }
  const { width, height } = bitmap;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('no 2D context to read a picture with');
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = context.getImageData(0, 0, width, height);

  const regionWidth = Math.floor(width / 5);
  const regionHeight = Math.floor(height / 5);
  const quadrants = [1, 3].flatMap((row) =>
    [1, 3].map((column) =>
      meanColour(data, width, {
        x: Math.floor((width * column) / 4 - regionWidth / 2),
        y: Math.floor((height * row) / 4 - regionHeight / 2),
        width: regionWidth,
        height: regionHeight,
      }),
    ),
  );
  const edge = Math.round(0.1 * Math.min(width, height));
  const ring = meanColour(data, width, {
    x: 2 * edge,
    y: Math.floor(edge / 4),
    width: width - 4 * edge,
    height: Math.max(1, Math.floor(edge / 2)),
  });
  return { ...base, decoded: true, width, height, quadrants, ring };
}

export function installJobsHook(): void {
  const host = globalThis as { moviemakerPlayground?: object };
  const jobs: JobsHook = {
    start,
    submit,
    outcome: (number, job) => {
      const outcome = sessionOf(number).outcomes.get(job);
      if (outcome === undefined) throw new Error(`no job ${job}`);
      return outcome;
    },
    cancel: (number, job) => jobOf(sessionOf(number), job).cancel(),
    setPriority: (number, job, priority) => jobOf(sessionOf(number), job).setPriority(priority),
    progress: (number, job) => [...(sessionOf(number).progress.get(job) ?? [])],
    settledOrder: (number) => [...sessionOf(number).settled],
    dispose: (number) => sessionOf(number).client.dispose(),
    stop,
    stats: (number) => stats(sessionOf(number)),
    workerErrors: (number) => [...sessionOf(number).errors],
    store: {
      list: listStore,
      write: writeToStore,
      read: readFromStore,
      removeArea,
      staged: stagedFiles,
      location: (area, name) => appPaths().store(area).location(name),
    },
    inspectImage,
  };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, jobs };
}
