import { asAssetId, asClipId } from '@moviemaker/core';
import type { AudioSegment } from '@moviemaker/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { chooseMixTransport, createAudioMixer, createMixPreviewHost } from './index';
import type {
  MixPlan,
  MixPreviewHost,
  MixPreviewHostOptions,
  MixPreviewResult,
  MixPreviewStats,
  MixSource,
  MixProcessor,
  MixTransport,
  PreparedAudio,
  PreparedAudioResult,
} from './index';
import { startMixFeederWith } from './mix-feeder';
import { defineMixProcessorWith } from './mix-processor';
import {
  MIX_HOST_MAX_READ_AHEAD,
  MIX_HOST_MIN_READ_AHEAD,
  MIX_HOST_RESUME_TIMEOUT_MS,
  createMixPreviewHostWith,
} from './mix-preview-host';
import type {
  MixHostChannel,
  MixHostNode,
  MixHostNodeOptions,
  MixPreviewHostInternals,
} from './mix-preview-host';
import { mixRingLayout } from './mix-ring';
import type { MixPreviewAnchor } from './mix-protocol';

// The host runs against a fake audio context, node, ports, worker, and timer that record what they
// are given and answer by hand. The end-to-end tests put the real feeder and the real processor
// behind them, over ports that deliver by hand, and compare the processor's samples with the
// mixer's over samples computed in the test.

// ---------------------------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------------------------

interface Sent {
  readonly message: Record<string, unknown>;
  readonly transfer: readonly unknown[];
}

class FakePort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  closeCalls = 0;
  throwOnPost = false;
  readonly sent: Sent[] = [];

  postMessage(message: unknown, options?: { readonly transfer?: readonly unknown[] }): void {
    if (this.throwOnPost) throw new Error('DataCloneError');
    this.sent.push({
      message: message as Record<string, unknown>,
      transfer: options?.transfer ?? [],
    });
  }

  close(): void {
    this.closeCalls += 1;
  }

  receive(data: unknown): void {
    this.onmessage?.({ data });
  }

  ofType(type: string): Record<string, unknown>[] {
    return this.sent.filter(({ message }) => message.type === type).map(({ message }) => message);
  }

  types(): unknown[] {
    return this.sent.map(({ message }) => message.type);
  }
}

function asPort(port: FakePort): MessagePort {
  return port as unknown as MessagePort;
}

class FakeNode implements MixHostNode {
  readonly fake = new FakePort();
  readonly port = asPort(this.fake);
  readonly connected: unknown[] = [];
  disconnects = 0;
  throwOnConnect = false;
  readonly listeners = new Set<(event: Event) => void>();

  connect(destination: AudioNode): unknown {
    if (this.throwOnConnect) throw new Error('InvalidAccessError');
    this.connected.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnects += 1;
  }

  addEventListener(type: 'processorerror', listener: (event: Event) => void): void {
    expect(type).toBe('processorerror');
    this.listeners.add(listener);
  }

  removeEventListener(type: 'processorerror', listener: (event: Event) => void): void {
    expect(type).toBe('processorerror');
    this.listeners.delete(listener);
  }

  raiseProcessorError(): void {
    for (const listener of [...this.listeners]) listener({ type: 'processorerror' } as Event);
  }
}

type ResumeMode = 'run' | 'stay' | 'reject' | 'hang' | 'throw' | 'manual';

class FakeContext {
  sampleRate = 48_000;
  state: 'running' | 'suspended' | 'closed' = 'running';
  readonly destination = { label: 'destination' };
  resumeMode: ResumeMode = 'run';
  resumes = 0;
  finishResume: () => void = () => undefined;
  closeCalls = 0;
  readonly modules: unknown[] = [];
  moduleFailure: 'none' | 'reject' | 'throw' = 'none';
  audioWorklet: { addModule(url: unknown): Promise<void> } | undefined = {
    addModule: (url) => {
      this.modules.push(url);
      if (this.moduleFailure === 'throw') throw new Error('sync failure');
      if (this.moduleFailure === 'reject') return Promise.reject(new Error('404'));
      return Promise.resolve();
    },
  };

  resume(): Promise<void> {
    this.resumes += 1;
    switch (this.resumeMode) {
      case 'run':
        this.state = 'running';
        return Promise.resolve();
      case 'stay':
        return Promise.resolve();
      case 'reject':
        return Promise.reject(new Error('blocked'));
      case 'hang':
        return new Promise(() => undefined);
      case 'manual':
        return new Promise((resolve) => {
          this.finishResume = () => {
            this.state = 'running';
            resolve();
          };
        });
      case 'throw':
        throw new Error('resume failed synchronously');
    }
  }

  close(): Promise<void> {
    this.closeCalls += 1;
    return Promise.resolve();
  }
}

class FakeFeeder {
  readonly sentPort = new FakePort();
  readonly errorListeners = new Set<(event: ErrorEvent) => void>();
  terminateCalls = 0;

  postMessage(message: unknown, options?: { readonly transfer?: readonly unknown[] }): void {
    this.sentPort.postMessage(message, options);
  }

  addEventListener(type: 'error', listener: (event: ErrorEvent) => void): void {
    expect(type).toBe('error');
    this.errorListeners.add(listener);
  }

  removeEventListener(type: 'error', listener: (event: ErrorEvent) => void): void {
    expect(type).toBe('error');
    this.errorListeners.delete(listener);
  }

  terminate(): void {
    this.terminateCalls += 1;
  }

  raiseError(message: string): void {
    for (const listener of [...this.errorListeners]) listener({ message } as ErrorEvent);
  }

  ofType(type: string): Record<string, unknown>[] {
    return this.sentPort.ofType(type);
  }
}

interface FakeWait {
  readonly ms: number;
  readonly run: () => void;
  cancelled: boolean;
}

interface FakeChannel extends MixHostChannel {
  readonly first: FakePort;
  readonly second: FakePort;
}

interface RigOptions {
  readonly isolated?: boolean;
  readonly transport?: MixTransport;
  readonly readAhead?: number;
  readonly lanes?: number;
  readonly state?: 'running' | 'suspended' | 'closed';
  readonly resume?: ResumeMode;
  readonly sampleRate?: number;
  readonly noWorklet?: boolean;
  readonly moduleFailure?: 'none' | 'reject' | 'throw';
  readonly nodeThrows?: boolean;
  readonly connectThrows?: boolean;
  readonly processorPostThrows?: boolean;
  readonly feederPostThrows?: boolean;
  readonly workletUrl?: string | URL;
}

interface Rig {
  readonly context: FakeContext;
  readonly node: FakeNode;
  readonly feeder: FakeFeeder;
  readonly channels: FakeChannel[];
  readonly waits: FakeWait[];
  readonly nodeCalls: { readonly name: unknown; readonly options: MixHostNodeOptions }[];
  readonly result: MixPreviewResult<MixPreviewHost>;
  readonly host: MixPreviewHost;
}

function makeChannel(): FakeChannel {
  const first = new FakePort();
  const second = new FakePort();
  return { first, second, port1: asPort(first), port2: asPort(second) };
}

async function makeRig(over: RigOptions = {}): Promise<Rig> {
  const context = new FakeContext();
  context.sampleRate = over.sampleRate ?? 48_000;
  context.state = over.state ?? 'running';
  context.resumeMode = over.resume ?? 'run';
  context.moduleFailure = over.moduleFailure ?? 'none';
  if (over.noWorklet === true) context.audioWorklet = undefined;
  const node = new FakeNode();
  node.throwOnConnect = over.connectThrows ?? false;
  const feeder = new FakeFeeder();
  const channels: FakeChannel[] = [];
  const waits: FakeWait[] = [];
  const nodeCalls: Rig['nodeCalls'][number][] = [];
  const internals: MixPreviewHostInternals = {
    scope: { crossOriginIsolated: over.isolated ?? false },
    createNode: (_context: AudioContext, options: MixHostNodeOptions) => {
      nodeCalls.push({ name: 'moviemaker-mix', options });
      if (over.nodeThrows === true) throw new Error('InvalidStateError: not registered');
      if (over.processorPostThrows === true) node.fake.throwOnPost = true;
      return node;
    },
    createChannel: () => {
      const channel = makeChannel();
      channels.push(channel);
      return channel;
    },
    wait: (ms, run) => {
      const entry: FakeWait = { ms, run, cancelled: false };
      waits.push(entry);
      return () => {
        entry.cancelled = true;
      };
    },
  };
  feeder.sentPort.throwOnPost = over.feederPostThrows ?? false;
  const options: MixPreviewHostOptions = {
    context: context as unknown as AudioContext,
    workletUrl: over.workletUrl ?? 'mix.worklet.js',
    feeder: feeder as unknown as MixPreviewHostOptions['feeder'],
    ...(over.transport === undefined ? {} : { transport: over.transport }),
    ...(over.readAhead === undefined ? {} : { readAhead: over.readAhead }),
    ...(over.lanes === undefined ? {} : { lanes: over.lanes }),
  };
  const result = await createMixPreviewHostWith(options, internals);
  const host = result.ok ? result.value : (undefined as unknown as MixPreviewHost);
  return { context, node, feeder, channels, waits, nodeCalls, result, host };
}

async function bootRig(over: RigOptions = {}): Promise<Rig> {
  const rig = await makeRig(over);
  if (!rig.result.ok) throw new Error(`the host was refused: ${rig.result.failure.message}`);
  return rig;
}

function macrotask(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

interface Wiring {
  readonly toProcessor: Record<string, unknown>;
  readonly toFeeder: Record<string, unknown>;
  readonly link: FakeChannel;
  readonly reports: FakeChannel;
}

function wiring(rig: Rig): Wiring {
  const toProcessor = rig.node.fake.ofType('connect')[0]!;
  const toFeeder = rig.feeder.ofType('connect')[0]!;
  const link = rig.channels.find((channel) => channel.port1 === toProcessor.port)!;
  const reports = rig.channels.find((channel) => channel.port1 === toFeeder.host)!;
  return { toProcessor, toFeeder, link, reports };
}

function processorStats(over: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    transport: 'port',
    playing: false,
    primed: false,
    epoch: 1,
    position: 0,
    anchor: null,
    quantaMixed: 0,
    framesMissing: 0,
    anchorJumps: 0,
    ...over,
  };
}

async function statsAfter(rig: Rig, reply: Record<string, unknown>): Promise<MixPreviewStats> {
  const before = rig.node.fake.ofType('stats').length;
  const pending = rig.host.stats();
  const request = rig.node.fake.ofType('stats')[before]!;
  rig.node.fake.receive({ type: 'stats', id: request.id, stats: reply });
  return pending;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------------------------
// TR1: the transport choice
// ---------------------------------------------------------------------------------------------

describe('TR1: chooseMixTransport', () => {
  it.each([
    ['isolated, with SharedArrayBuffer', { crossOriginIsolated: true }, true, 'shared'],
    ['isolated, without SharedArrayBuffer', { crossOriginIsolated: true }, false, 'port'],
    ['not isolated, with SharedArrayBuffer', { crossOriginIsolated: false }, true, 'port'],
    ['not isolated, without SharedArrayBuffer', { crossOriginIsolated: false }, false, 'port'],
    ['isolation unknown, with SharedArrayBuffer', {}, true, 'port'],
    ['isolation unknown, without SharedArrayBuffer', {}, false, 'port'],
  ] as const)('%s gives %s', (_label, scope, hasShared, expected) => {
    if (!hasShared) vi.stubGlobal('SharedArrayBuffer', undefined);

    const transport = chooseMixTransport(scope);

    expect(transport).toBe(expected);
  });

  it('asks for SharedArrayBuffer to be a function, not merely present', () => {
    vi.stubGlobal('SharedArrayBuffer', {});

    const transport = chooseMixTransport({ crossOriginIsolated: true });

    expect(transport).toBe('port');
  });

  it('is made at runtime from the scope the host is given: the same options choose either transport', async () => {
    const isolated = await bootRig({ isolated: true });
    const plain = await bootRig({ isolated: false });

    expect([isolated.host.transport, plain.host.transport]).toEqual(['shared', 'port']);
    expect(isolated.nodeCalls[0]!.options.processorOptions.transport).toBe('shared');
    expect(plain.nodeCalls[0]!.options.processorOptions.transport).toBe('port');
  });

  it('is made from globalThis when no scope is injected', async () => {
    class GlobalNode extends FakeNode {
      constructor(
        readonly context: unknown,
        readonly name: string,
        readonly options: unknown,
      ) {
        super();
      }
    }
    const created: GlobalNode[] = [];
    vi.stubGlobal(
      'AudioWorkletNode',
      class extends GlobalNode {
        constructor(context: unknown, name: string, options: unknown) {
          super(context, name, options);
          created.push(this);
        }
      },
    );
    const context = new FakeContext();
    const feeder = new FakeFeeder();
    const options: MixPreviewHostOptions = {
      context: context as unknown as AudioContext,
      workletUrl: 'mix.worklet.js',
      feeder: feeder as unknown as MixPreviewHostOptions['feeder'],
    };
    const hosts: MixPreviewHost[] = [];

    vi.stubGlobal('crossOriginIsolated', true);
    const shared = await createMixPreviewHost(options);
    vi.stubGlobal('crossOriginIsolated', false);
    const plain = await createMixPreviewHost(options);
    for (const result of [shared, plain]) if (result.ok) hosts.push(result.value);

    expect(hosts.map((host) => host.transport)).toEqual(['shared', 'port']);
    expect(created.map((node) => node.name)).toEqual(['moviemaker-mix', 'moviemaker-mix']);
    expect(created[0]!.context).toBe(context);
    for (const host of hosts) host.close();
  });
});

// ---------------------------------------------------------------------------------------------
// HO1: what the host refuses and what fails
// ---------------------------------------------------------------------------------------------

describe('HO1: createMixPreviewHost refuses, and never rejects', () => {
  it.each([
    ['a context without an audioWorklet', { noWorklet: true }],
    ['a context at 44 100 Hz', { sampleRate: 44_100 }],
    ['a context at 48 001 Hz', { sampleRate: 48_001 }],
    [
      'the shared transport on a page that is not isolated',
      { transport: 'shared', isolated: false },
    ],
    ['a transport that is neither', { transport: 'carrier-pigeon' as MixTransport }],
    ['readAhead 9 599', { readAhead: 9_599 }],
    ['readAhead 480 001', { readAhead: 480_001 }],
    ['readAhead 9 600.5', { readAhead: 9_600.5 }],
    ['readAhead NaN', { readAhead: Number.NaN }],
    ['lanes 0', { lanes: 0 }],
    ['lanes 33', { lanes: 33 }],
    ['lanes 1.5', { lanes: 1.5 }],
  ] as const)(
    'refuses %s as unsupported, before it loads or creates anything',
    async (_label, over) => {
      const rig = await makeRig(over as RigOptions);

      expect(rig.result.ok).toBe(false);
      expect(!rig.result.ok && rig.result.failure.code).toBe('unsupported');
      expect(rig.context.modules).toEqual([]);
      expect(rig.nodeCalls).toEqual([]);
      expect(rig.channels).toEqual([]);
      expect(rig.feeder.sentPort.sent).toEqual([]);
    },
  );

  it('refuses the shared transport when SharedArrayBuffer is missing even on an isolated page', async () => {
    vi.stubGlobal('SharedArrayBuffer', undefined);

    const rig = await makeRig({ transport: 'shared', isolated: true });

    expect(!rig.result.ok && rig.result.failure.code).toBe('unsupported');
    expect(rig.context.modules).toEqual([]);
  });

  it('gives the reason in the message', async () => {
    const rig = await makeRig({ sampleRate: 44_100 });

    expect(!rig.result.ok && rig.result.failure.message).toContain('44100');
  });

  it.each([
    ['readAhead 9 600', { readAhead: MIX_HOST_MIN_READ_AHEAD }],
    ['readAhead 480 000', { readAhead: MIX_HOST_MAX_READ_AHEAD }],
    ['lanes 1', { lanes: 1 }],
    ['lanes 32', { lanes: 32 }],
    ['the shared transport on an isolated page', { transport: 'shared', isolated: true }],
    ['the port transport on an isolated page', { transport: 'port', isolated: true }],
  ] as const)('accepts %s', async (_label, over) => {
    const rig = await makeRig(over as RigOptions);

    expect(rig.result.ok).toBe(true);
  });

  it('answers module-failed when the worklet module does not load', async () => {
    const rig = await makeRig({ moduleFailure: 'reject' });

    expect(!rig.result.ok && rig.result.failure.code).toBe('module-failed');
    expect(!rig.result.ok && rig.result.failure.message).toContain('404');
    expect(rig.nodeCalls).toEqual([]);
  });

  it('answers module-failed, not a rejection, when addModule throws at once', async () => {
    const rig = await makeRig({ moduleFailure: 'throw' });

    expect(!rig.result.ok && rig.result.failure.code).toBe('module-failed');
  });

  it('answers module-failed when the node cannot be created with the processor name', async () => {
    const rig = await makeRig({ nodeThrows: true });

    expect(!rig.result.ok && rig.result.failure.code).toBe('module-failed');
    expect(rig.context.modules).toEqual(['mix.worklet.js']);
    expect(rig.channels).toEqual([]);
  });

  it('loads the module at the URL it is given, a string or a URL', async () => {
    const url = new URL('https://example.test/mix.worklet.js');

    const rig = await bootRig({ workletUrl: url });

    expect(rig.context.modules).toEqual([url]);
  });

  it('answers processor-failed and cleans up when the node cannot be connected to the destination', async () => {
    const rig = await makeRig({ connectThrows: true });

    expect(!rig.result.ok && rig.result.failure.code).toBe('processor-failed');
    expect(rig.node.disconnects).toBe(1);
    expect(rig.node.listeners.size).toBe(0);
    expect(rig.feeder.errorListeners.size).toBe(0);
    expect(rig.feeder.sentPort.sent).toEqual([]);
  });

  it('answers processor-failed when the node port refuses the connect message', async () => {
    const rig = await makeRig({ processorPostThrows: true });

    expect(!rig.result.ok && rig.result.failure.code).toBe('processor-failed');
    expect(rig.node.listeners.size).toBe(0);
    expect(rig.feeder.sentPort.sent).toEqual([]);
  });

  it('answers feeder-failed, and tells the processor to close, when the feeder refuses the connect message', async () => {
    const rig = await makeRig({ feederPostThrows: true });

    expect(!rig.result.ok && rig.result.failure.code).toBe('feeder-failed');
    expect(rig.node.fake.types()).toEqual(['connect', 'close']);
    expect(rig.node.disconnects).toBe(1);
    expect(rig.node.listeners.size).toBe(0);
    expect(rig.feeder.errorListeners.size).toBe(0);
  });
});

// ---------------------------------------------------------------------------------------------
// HO2: what the host sends when it connects
// ---------------------------------------------------------------------------------------------

describe('HO2: the node, the channels, and the connect messages', () => {
  it('creates the node with no inputs, one stereo output, and the transport and ring as processor options', async () => {
    const rig = await bootRig({ isolated: true });

    expect(rig.nodeCalls).toEqual([
      {
        name: 'moviemaker-mix',
        options: {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [2],
          processorOptions: { transport: 'shared', ring: { readAhead: 48_000, lanes: 8 } },
        },
      },
    ]);
  });

  it('passes the ring options it is given to the node and the feeder', async () => {
    const rig = await bootRig({ readAhead: 12_000, lanes: 3 });

    const { toFeeder } = wiring(rig);

    expect(rig.nodeCalls[0]!.options.processorOptions.ring).toEqual({
      readAhead: 12_000,
      lanes: 3,
    });
    expect(toFeeder.ring).toEqual({ readAhead: 12_000, lanes: 3 });
  });

  it('connects the node to the context destination, after it has created it', async () => {
    const rig = await bootRig();

    expect(rig.node.connected).toEqual([rig.context.destination]);
  });

  it('sends the processor a connect message with one end of a channel, transferred, then the first seek', async () => {
    const rig = await bootRig({ isolated: true });

    const { toProcessor, link } = wiring(rig);

    expect(rig.node.fake.types()).toEqual(['connect', 'seek']);
    expect(rig.node.fake.sent[0]!.transfer).toEqual([link.port1]);
    expect(Object.keys(toProcessor).sort()).toEqual(['buffer', 'port', 'type']);
  });

  it('sends the feeder a connect message with the other end, the end that reports to the host, the transport, and the ring, transferred', async () => {
    const rig = await bootRig({ isolated: true });

    const { toFeeder, link, reports } = wiring(rig);

    expect(rig.feeder.sentPort.types()).toEqual(['connect']);
    expect(toFeeder.port).toBe(link.port2);
    expect(toFeeder.host).toBe(reports.port1);
    expect(toFeeder.transport).toBe('shared');
    expect(rig.feeder.sentPort.sent[0]!.transfer).toEqual([link.port2, reports.port1]);
    expect(rig.channels).toHaveLength(2);
  });

  it('listens on the end of the reports channel it kept, and on the node port', async () => {
    const rig = await bootRig();

    const { reports } = wiring(rig);

    expect(reports.second.onmessage).not.toBeNull();
    expect(rig.node.fake.onmessage).not.toBeNull();
    expect(rig.feeder.errorListeners.size).toBe(1);
    expect(rig.node.listeners.size).toBe(1);
  });

  it('sends both sides the one SharedArrayBuffer of the ring layout with the shared transport', async () => {
    const rig = await bootRig({ isolated: true, readAhead: 12_000, lanes: 3 });

    const { toProcessor, toFeeder } = wiring(rig);

    expect(toProcessor.buffer).toBeInstanceOf(SharedArrayBuffer);
    expect(toFeeder.buffer).toBe(toProcessor.buffer);
    expect((toProcessor.buffer as SharedArrayBuffer).byteLength).toBe(
      mixRingLayout({ readAhead: 12_000, lanes: 3 }).byteLength,
    );
  });

  it('sends no buffer at all with the port transport', async () => {
    const rig = await bootRig({ isolated: false });

    const { toProcessor, toFeeder } = wiring(rig);

    expect(Object.keys(toProcessor).sort()).toEqual(['port', 'type']);
    expect(Object.keys(toFeeder).sort()).toEqual(['host', 'port', 'ring', 'transport', 'type']);
    expect(toFeeder.transport).toBe('port');
  });

  it('starts the first epoch at frame 0, so a plan can play without a seek', async () => {
    const rig = await bootRig();

    expect(rig.node.fake.ofType('seek')).toEqual([{ type: 'seek', epoch: 1, frame: 0 }]);
    expect(rig.feeder.sentPort.types()).toEqual(['connect']);
  });
});

// ---------------------------------------------------------------------------------------------
// The calls that become messages
// ---------------------------------------------------------------------------------------------

function planWith(level: number): MixPlan {
  const segment: AudioSegment = {
    kind: 'music',
    clipId: asClipId('clip'),
    assetId: asAssetId('asset'),
    fingerprint: 'fp-a',
    start: 0,
    end: 1_000,
    mapping: { in: 0, out: 1_000, speed: 1 },
    pitch: 'preserve',
    gain: { level, ramps: [] },
  };
  return { audio: [segment] };
}

describe('PL1, SK1: setPlan, seek, pause, and reopen', () => {
  it('posts one plan message to the processor and one to the feeder per setPlan, each with the plan itself', async () => {
    const rig = await bootRig();
    const first = planWith(1);
    const second = planWith(0.5);

    rig.host.setPlan(first);
    rig.host.setPlan(second);

    expect(rig.node.fake.ofType('plan')).toEqual([
      { type: 'plan', plan: first },
      { type: 'plan', plan: second },
    ]);
    expect(rig.feeder.ofType('plan')).toEqual([
      { type: 'plan', plan: first },
      { type: 'plan', plan: second },
    ]);
    expect(rig.node.fake.ofType('plan')[0]!.plan).toBe(first);
    expect(rig.feeder.ofType('plan')[1]!.plan).toBe(second);
  });

  it('posts a seek to the processor alone, with a new epoch each time', async () => {
    const rig = await bootRig();

    rig.host.seek(576_000);
    rig.host.seek(0);
    rig.host.seek(7);

    expect(rig.node.fake.ofType('seek')).toEqual([
      { type: 'seek', epoch: 1, frame: 0 },
      { type: 'seek', epoch: 2, frame: 576_000 },
      { type: 'seek', epoch: 3, frame: 0 },
      { type: 'seek', epoch: 4, frame: 7 },
    ]);
    expect(rig.feeder.sentPort.types()).toEqual(['connect']);
  });

  it.each([
    ['negative', -1],
    ['fractional', 1.5],
    ['NaN', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['past the safe integers', 2 ** 53],
  ])(
    'throws a RangeError for a %s frame and posts nothing, not even an epoch',
    async (_label, frame) => {
      const rig = await bootRig();

      expect(() => rig.host.seek(frame)).toThrow(RangeError);
      rig.host.seek(5);

      expect(rig.node.fake.ofType('seek').map((message) => message.epoch)).toEqual([1, 2]);
    },
  );

  it('posts a pause to the processor alone', async () => {
    const rig = await bootRig();

    rig.host.pause();

    expect(rig.node.fake.ofType('pause')).toEqual([{ type: 'pause' }]);
    expect(rig.feeder.sentPort.types()).toEqual(['connect']);
  });

  it("posts a reopen to the feeder alone, and forgets that fingerprint's issues, not the others", async () => {
    const rig = await bootRig();
    const { reports } = wiring(rig);
    reports.second.receive({
      type: 'issues',
      issues: [
        { code: 'not-prepared', fingerprint: 'fp-a', message: 'a' },
        { code: 'io-error', fingerprint: 'fp-b', message: 'b' },
      ],
    });

    rig.host.reopen('fp-a');
    const stats = await statsAfter(rig, processorStats());

    expect(rig.feeder.ofType('reopen')).toEqual([{ type: 'reopen', fingerprint: 'fp-a' }]);
    expect(rig.node.fake.ofType('reopen')).toEqual([]);
    expect(stats.issues).toEqual([{ code: 'io-error', fingerprint: 'fp-b', message: 'b' }]);
  });
});

// ---------------------------------------------------------------------------------------------
// HO3: play
// ---------------------------------------------------------------------------------------------

describe('HO3: play', () => {
  it('posts play at once and resolves ok when the context is running, without resuming it', async () => {
    const rig = await bootRig({ state: 'running' });

    const result = await rig.host.play();

    expect(result).toEqual({ ok: true, value: undefined });
    expect(rig.node.fake.ofType('play')).toEqual([{ type: 'play' }]);
    expect(rig.context.resumes).toBe(0);
    expect(rig.waits).toEqual([]);
  });

  it('resumes a suspended context once, posts play after it runs, and cancels its timer', async () => {
    const rig = await bootRig({ state: 'suspended', resume: 'run' });

    const result = await rig.host.play();

    expect(result).toEqual({ ok: true, value: undefined });
    expect(rig.context.resumes).toBe(1);
    expect(rig.node.fake.ofType('play')).toHaveLength(1);
    expect(rig.waits.map((wait) => [wait.ms, wait.cancelled])).toEqual([
      [MIX_HOST_RESUME_TIMEOUT_MS, true],
    ]);
    expect(MIX_HOST_RESUME_TIMEOUT_MS).toBe(1_000);
  });

  it('does not post play before the context runs', async () => {
    const rig = await bootRig({ state: 'suspended', resume: 'hang' });

    const pending = rig.host.play();
    await macrotask();

    expect(rig.node.fake.ofType('play')).toEqual([]);
    rig.waits[0]!.run();
    await pending;
  });

  it('resolves unsupported, with the reason, and posts no play when the context is not running 1 s after resume', async () => {
    const rig = await bootRig({ state: 'suspended', resume: 'hang' });

    const pending = rig.host.play();
    await macrotask();
    rig.waits[0]!.run();
    const result = await pending;

    expect(!result.ok && result.failure.code).toBe('unsupported');
    expect(!result.ok && result.failure.message).toContain('1000 ms');
    expect(rig.node.fake.ofType('play')).toEqual([]);
  });

  it.each([
    ['resume() rejects', 'reject'],
    ['resume() throws', 'throw'],
    ['resume() resolves with the context still suspended', 'stay'],
  ] as const)('resolves unsupported when %s', async (_label, resume) => {
    const rig = await bootRig({ state: 'suspended', resume });

    const result = await rig.host.play();

    expect(!result.ok && result.failure.code).toBe('unsupported');
    expect(rig.node.fake.ofType('play')).toEqual([]);
    expect(rig.waits.every((wait) => wait.cancelled)).toBe(true);
  });

  it('uses a real timer by default: it gives up after 1 000 ms and clears the timer when resume wins', async () => {
    vi.useFakeTimers();
    const context = new FakeContext();
    context.state = 'suspended';
    context.resumeMode = 'hang';
    const node = new FakeNode();
    const result = await createMixPreviewHostWith(
      {
        context: context as unknown as AudioContext,
        workletUrl: 'm.js',
        feeder: new FakeFeeder() as unknown as MixPreviewHostOptions['feeder'],
      },
      { scope: {}, createNode: () => node, createChannel: makeChannel },
    );
    if (!result.ok) throw new Error('refused');

    const hung = result.value.play();
    await vi.advanceTimersByTimeAsync(999);
    const early = node.fake.ofType('play').length;
    await vi.advanceTimersByTimeAsync(1);
    const settled = await hung;
    context.resumeMode = 'run';
    const resumed = await result.value.play();

    expect([early, !settled.ok && settled.failure.code]).toEqual([0, 'unsupported']);
    expect(resumed.ok).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('resolves unsupported when the host is closed', async () => {
    const rig = await bootRig();
    rig.host.close();

    const result = await rig.host.play();

    expect(!result.ok && result.failure.code).toBe('unsupported');
    expect(rig.node.fake.ofType('play')).toEqual([]);
  });

  it('resolves unsupported, and posts no play, when the host is closed while the context resumes', async () => {
    const rig = await bootRig({ state: 'suspended', resume: 'manual' });

    const pending = rig.host.play();
    await macrotask();
    rig.host.close();
    rig.context.finishResume();
    const result = await pending;

    expect(!result.ok && result.failure.code).toBe('unsupported');
    expect(!result.ok && result.failure.message).toContain('closed');
    expect(rig.node.fake.ofType('play')).toEqual([]);
  });

  it('posts play once a manually resumed context runs', async () => {
    const rig = await bootRig({ state: 'suspended', resume: 'manual' });

    const pending = rig.host.play();
    await macrotask();
    const before = rig.node.fake.ofType('play').length;
    rig.context.finishResume();
    const result = await pending;

    expect([before, result.ok, rig.node.fake.ofType('play').length]).toEqual([0, true, 1]);
  });

  it('resolves with the processor failure, and posts no play, once the processor has failed', async () => {
    const rig = await bootRig();
    rig.node.fake.receive({ type: 'failed', message: 'the mix threw' });

    const result = await rig.host.play();

    expect(result).toEqual({
      ok: false,
      failure: { code: 'processor-failed', message: 'the mix threw' },
    });
    expect(rig.node.fake.ofType('play')).toEqual([]);
  });

  it('still plays after the feeder has failed: the processor plays what the ring holds', async () => {
    const rig = await bootRig();
    wiring(rig).reports.second.receive({ type: 'failed', message: 'the worker stopped' });

    const result = await rig.host.play();

    expect(result.ok).toBe(true);
    expect(rig.node.fake.ofType('play')).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------------------------
// HO4: stats and failures
// ---------------------------------------------------------------------------------------------

describe('HO4: stats', () => {
  it("asks the processor with a fresh id and resolves its counters with the feeder's reports", async () => {
    const rig = await bootRig({ isolated: true });
    const { reports } = wiring(rig);
    const issue = { code: 'not-prepared', fingerprint: 'fp-a', message: 'no file' };
    reports.second.receive({ type: 'issues', issues: [issue] });
    reports.second.receive({ type: 'lanes', exhausted: 2 });
    const anchor = { position: 576_000, contextFrame: 9_000 };

    const stats = await statsAfter(
      rig,
      processorStats({
        transport: 'shared',
        playing: true,
        primed: true,
        epoch: 3,
        position: 580_000,
        anchor,
        quantaMixed: 31,
        framesMissing: 5,
      }),
    );

    expect(stats).toEqual({
      transport: 'shared',
      playing: true,
      primed: true,
      position: 580_000,
      anchor,
      quantaMixed: 31,
      framesMissing: 5,
      anchorJumps: 0,
      issues: [issue],
      lanesExhausted: 2,
      failure: null,
    });
  });

  it('numbers its requests 1, 2, 3 and resolves each only by the reply with its id', async () => {
    const rig = await bootRig();
    const first = rig.host.stats();
    const second = rig.host.stats();
    const order: string[] = [];
    void first.then(() => order.push('first'));
    void second.then(() => order.push('second'));

    expect(rig.node.fake.ofType('stats')).toEqual([
      { type: 'stats', id: 1 },
      { type: 'stats', id: 2 },
    ]);
    rig.node.fake.receive({ type: 'stats', id: 7, stats: processorStats({ position: 7 }) });
    await macrotask();
    expect(order).toEqual([]);
    rig.node.fake.receive({ type: 'stats', id: 2, stats: processorStats({ position: 20 }) });
    await macrotask();
    expect(order).toEqual(['second']);
    rig.node.fake.receive({ type: 'stats', id: 1, stats: processorStats({ position: 10 }) });
    const [a, b] = await Promise.all([first, second]);

    expect([a.position, b.position]).toEqual([10, 20]);
  });

  it('reports each reply as it is, not the one before', async () => {
    const rig = await bootRig();

    const first = await statsAfter(rig, processorStats({ position: 128, quantaMixed: 1 }));
    const second = await statsAfter(rig, processorStats({ position: 256, quantaMixed: 2 }));

    expect([first.position, second.position, second.quantaMixed]).toEqual([128, 256, 2]);
  });

  it('reports the lanes count as the feeder last said and each issue once, in the order they came', async () => {
    const rig = await bootRig();
    const { reports } = wiring(rig);
    reports.second.receive({ type: 'lanes', exhausted: 1 });
    reports.second.receive({
      type: 'issues',
      issues: [{ code: 'invalid', fingerprint: 'fp-a', message: 'a' }],
    });
    reports.second.receive({
      type: 'issues',
      issues: [{ code: 'io-error', fingerprint: 'fp-b', message: 'b' }],
    });
    reports.second.receive({ type: 'lanes', exhausted: 3 });

    const stats = await statsAfter(rig, processorStats());

    expect(stats.lanesExhausted).toBe(3);
    expect(stats.issues.map((issue) => issue.fingerprint)).toEqual(['fp-a', 'fp-b']);
  });

  it('is not changed afterwards by what the host reports later: a stats value is a snapshot', async () => {
    const rig = await bootRig();
    const { reports } = wiring(rig);
    const stats = await statsAfter(rig, processorStats());

    reports.second.receive({
      type: 'issues',
      issues: [{ code: 'invalid', fingerprint: 'fp-a', message: 'a' }],
    });

    expect(stats.issues).toEqual([]);
  });

  it("sets failure to processor-failed from the processor's failed message, and keeps the first failure", async () => {
    const rig = await bootRig();
    const { reports } = wiring(rig);

    rig.node.fake.receive({ type: 'failed', message: 'the mix threw' });
    reports.second.receive({ type: 'failed', message: 'the worker stopped' });
    const stats = await statsAfter(rig, processorStats());

    expect(stats.failure).toEqual({ code: 'processor-failed', message: 'the mix threw' });
  });

  it("sets failure to feeder-failed from the feeder's failed message", async () => {
    const rig = await bootRig();

    wiring(rig).reports.second.receive({ type: 'failed', message: 'the worker stopped' });
    const stats = await statsAfter(rig, processorStats());

    expect(stats.failure).toEqual({ code: 'feeder-failed', message: 'the worker stopped' });
  });

  it("sets failure to feeder-failed from the worker's error event, and says so when the event has no text", async () => {
    const rig = await bootRig();

    rig.feeder.raiseError('Uncaught RangeError');
    const first = await statsAfter(rig, processorStats());
    const other = await bootRig();
    other.feeder.raiseError('');
    const second = await statsAfter(other, processorStats());

    expect(first.failure).toEqual({ code: 'feeder-failed', message: 'Uncaught RangeError' });
    expect(second.failure?.code).toBe('feeder-failed');
    expect(second.failure?.message).not.toBe('');
  });

  it('has no failure while nothing has failed', async () => {
    const rig = await bootRig();

    const stats = await statsAfter(rig, processorStats());

    expect(stats.failure).toBeNull();
  });

  it("on the processor's processorerror event: reports processor-failed, answers a waiting request, and does not ask a dead processor again", async () => {
    const rig = await bootRig();
    const first = await statsAfter(rig, processorStats({ playing: true, position: 640 }));
    const waiting = rig.host.stats();

    rig.node.raiseProcessorError();
    const answered = await waiting;
    const later = await rig.host.stats();

    expect(first.playing).toBe(true);
    expect(answered.failure?.code).toBe('processor-failed');
    expect(answered.playing).toBe(false);
    expect(answered.position).toBe(640);
    expect(later).toEqual(answered);
    expect(rig.node.fake.ofType('stats')).toHaveLength(2);
  });

  it('gives zeros and a null anchor when the processor has never answered and the host is closed', async () => {
    const rig = await bootRig({ isolated: true });

    rig.host.close();
    const stats = await rig.host.stats();

    expect(stats).toEqual({
      transport: 'shared',
      playing: false,
      primed: false,
      position: 0,
      anchor: null,
      quantaMixed: 0,
      framesMissing: 0,
      anchorJumps: 0,
      issues: [],
      lanesExhausted: 0,
      failure: null,
    });
    expect(rig.node.fake.ofType('stats')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// The anchors
// ---------------------------------------------------------------------------------------------

function anchorOf(
  epoch: number,
  position: number,
  reason: MixPreviewAnchor['reason'] = 'jump',
): MixPreviewAnchor {
  return { epoch, position, contextFrame: position + 1_000, reason };
}

function postAnchor(rig: Rig, anchor: MixPreviewAnchor): void {
  rig.node.fake.receive({ type: 'anchor', anchor });
}

describe('the anchors (AN4)', () => {
  it('is empty until the processor posts one, and the array is frozen', async () => {
    const rig = await bootRig();

    const anchors = rig.host.anchors();

    expect(anchors).toEqual([]);
    expect(Object.isFrozen(anchors)).toBe(true);
  });

  it('keeps the current epoch’s anchors in the order taken, the start anchor first', async () => {
    const rig = await bootRig();
    const start = anchorOf(1, 0, 'start');
    const jump = anchorOf(1, 640);
    const later = anchorOf(1, 1_920);

    for (const anchor of [start, jump, later]) postAnchor(rig, anchor);

    expect(rig.host.anchors()).toEqual([start, jump, later]);
  });

  it('returns the same array until the list changes, and a new frozen one then', async () => {
    const rig = await bootRig();
    postAnchor(rig, anchorOf(1, 0, 'start'));
    const first = rig.host.anchors();

    const again = rig.host.anchors();
    postAnchor(rig, anchorOf(1, 640));
    const changed = rig.host.anchors();

    expect(again).toBe(first);
    expect(changed).not.toBe(first);
    expect(first).toEqual([anchorOf(1, 0, 'start')]);
    expect(Object.isFrozen(changed)).toBe(true);
    expect(rig.host.anchors()).toBe(changed);
  });

  it('empties the list at a seek, which also starts the next epoch', async () => {
    const rig = await bootRig();
    postAnchor(rig, anchorOf(1, 0, 'start'));
    postAnchor(rig, anchorOf(1, 640));

    rig.host.seek(5_000);

    expect(rig.host.anchors()).toEqual([]);
    expect(rig.node.fake.ofType('seek').at(-1)).toMatchObject({ epoch: 2, frame: 5_000 });
  });

  it('leaves the list as it is when a seek is refused', async () => {
    const rig = await bootRig();
    postAnchor(rig, anchorOf(1, 0, 'start'));

    expect(() => rig.host.seek(-1)).toThrow(RangeError);

    expect(rig.host.anchors()).toEqual([anchorOf(1, 0, 'start')]);
  });

  it('drops an anchor of an earlier epoch, such as one in flight at a seek, and takes the new epoch’s', async () => {
    const rig = await bootRig();
    postAnchor(rig, anchorOf(1, 0, 'start'));
    rig.host.seek(5_000);

    postAnchor(rig, anchorOf(1, 640));
    const dropped = rig.host.anchors();
    postAnchor(rig, anchorOf(2, 5_000, 'start'));

    expect(dropped).toEqual([]);
    expect(rig.host.anchors()).toEqual([anchorOf(2, 5_000, 'start')]);
  });

  it('seeks on from an adopted epoch, such as the processor’s rollover: the next seek takes the epoch after it and empties the list', async () => {
    const rig = await bootRig();
    postAnchor(rig, anchorOf(1, 0, 'start'));
    postAnchor(rig, anchorOf(1, 640));

    postAnchor(rig, anchorOf(4, 1_000_000, 'start'));
    postAnchor(rig, anchorOf(3, 1_000_128));
    postAnchor(rig, anchorOf(4, 1_000_256));
    rig.host.seek(0);

    expect(rig.node.fake.ofType('seek').at(-1)).toMatchObject({ epoch: 5 });
    expect(rig.host.anchors()).toEqual([]);

    postAnchor(rig, anchorOf(5, 0, 'start'));
    expect(rig.host.anchors()).toEqual([anchorOf(5, 0, 'start')]);
  });

  it('starts a new list at an anchor of a later epoch, dropping the earlier epoch’s anchors (AN4)', async () => {
    const rig = await bootRig();
    postAnchor(rig, anchorOf(1, 0, 'start'));
    postAnchor(rig, anchorOf(1, 640));

    postAnchor(rig, anchorOf(4, 1_000_000, 'start'));

    expect(rig.host.anchors()).toEqual([anchorOf(4, 1_000_000, 'start')]);
  });

  it('keeps the list of an adopted epoch: its start anchor, then the later ones of that epoch', async () => {
    const rig = await bootRig();

    postAnchor(rig, anchorOf(4, 1_000_000, 'start'));
    postAnchor(rig, anchorOf(3, 1_000_128));
    postAnchor(rig, anchorOf(4, 1_000_256));

    expect(rig.host.anchors()).toEqual([anchorOf(4, 1_000_000, 'start'), anchorOf(4, 1_000_256)]);
  });

  it('keeps at most 16 anchors: the first and the 15 latest', async () => {
    const rig = await bootRig();
    const start = anchorOf(1, 0, 'start');
    const jumps = Array.from({ length: 30 }, (_unused, k) => anchorOf(1, 128 * (k + 1)));
    postAnchor(rig, start);

    for (const jump of jumps.slice(0, 15)) postAnchor(rig, jump);
    const full = rig.host.anchors();
    postAnchor(rig, jumps[15]!);
    const afterOne = rig.host.anchors();
    for (const jump of jumps.slice(16)) postAnchor(rig, jump);

    expect(full).toEqual([start, ...jumps.slice(0, 15)]);
    expect(afterOne).toEqual([start, ...jumps.slice(1, 16)]);
    expect(rig.host.anchors()).toEqual([start, ...jumps.slice(15)]);
    expect(rig.host.anchors()).toHaveLength(16);
  });

  it('reports the processor’s count of jump anchors in the stats', async () => {
    const rig = await bootRig();

    const stats = await statsAfter(rig, processorStats({ anchorJumps: 3 }));

    expect(stats.anchorJumps).toBe(3);
  });
});

// ---------------------------------------------------------------------------------------------
// HO5: close
// ---------------------------------------------------------------------------------------------

describe('HO5: close', () => {
  it('posts close to the processor and the feeder, disconnects the node, and removes its listeners', async () => {
    const rig = await bootRig();
    const { reports } = wiring(rig);

    rig.host.close();

    expect(rig.node.fake.ofType('close')).toEqual([{ type: 'close' }]);
    expect(rig.feeder.ofType('close')).toEqual([{ type: 'close' }]);
    expect(rig.node.disconnects).toBe(1);
    expect(rig.node.listeners.size).toBe(0);
    expect(rig.feeder.errorListeners.size).toBe(0);
    expect(rig.node.fake.onmessage).toBeNull();
    expect(reports.second.onmessage).toBeNull();
    expect(reports.second.closeCalls).toBe(1);
  });

  it("leaves the context and the worker to the app, and the processor's own port open", async () => {
    const rig = await bootRig();
    const { link } = wiring(rig);

    rig.host.close();

    expect(rig.context.closeCalls).toBe(0);
    expect(rig.feeder.terminateCalls).toBe(0);
    expect(rig.node.fake.closeCalls).toBe(0);
    expect(link.first.closeCalls + link.second.closeCalls).toBe(0);
  });

  it('is idempotent: a second close posts and disconnects nothing more', async () => {
    const rig = await bootRig();

    rig.host.close();
    rig.host.close();

    expect(rig.node.fake.ofType('close')).toHaveLength(1);
    expect(rig.feeder.ofType('close')).toHaveLength(1);
    expect(rig.node.disconnects).toBe(1);
    expect(wiring(rig).reports.second.closeCalls).toBe(1);
  });

  it('turns every later call into nothing: no plan, pause, reopen, seek, or play is posted', async () => {
    const rig = await bootRig();
    rig.host.close();
    const nodeCount = rig.node.fake.sent.length;
    const feederCount = rig.feeder.sentPort.sent.length;

    rig.host.setPlan(planWith(1));
    rig.host.pause();
    rig.host.reopen('fp-a');
    rig.host.seek(10);
    await rig.host.play();
    await rig.host.stats();

    expect(rig.node.fake.sent).toHaveLength(nodeCount);
    expect(rig.feeder.sentPort.sent).toHaveLength(feederCount);
  });

  it('still throws a RangeError for an invalid frame after close', async () => {
    const rig = await bootRig();
    rig.host.close();

    expect(() => rig.host.seek(-1)).toThrow(RangeError);
  });

  it('answers a stats request that is waiting with the last known counters, playing false', async () => {
    const rig = await bootRig();
    await statsAfter(rig, processorStats({ playing: true, primed: true, position: 4_096 }));
    const waiting = rig.host.stats();

    rig.host.close();
    const stats = await waiting;

    expect([stats.playing, stats.primed, stats.position]).toEqual([false, true, 4_096]);
  });
});

// ---------------------------------------------------------------------------------------------
// End to end: the host, the real feeder, the real processor, over both transports
// ---------------------------------------------------------------------------------------------

const CHANNELS = 2;
const HUGE = 10_000_000;

function value(fingerprint: string, frame: number, channel: number): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < fingerprint.length; i++) {
    hash = Math.imul(hash ^ fingerprint.charCodeAt(i), 16_777_619);
  }
  hash = Math.imul(hash ^ frame, 2_246_822_519);
  hash ^= hash >>> 13;
  hash = Math.imul(hash ^ (channel + 1), 3_266_489_917);
  hash ^= hash >>> 16;
  return Math.fround((hash >>> 0) / 4_294_967_296 - 0.5);
}

// 125 µs is 6 frames, so segments are written in frames that are multiples of 6.
function us(frames: number): number {
  if (frames % 6 !== 0) throw new Error(`${frames} frames are not a whole number of µs`);
  return (frames / 6) * 125;
}

interface SegmentSpec {
  readonly fingerprint: string;
  readonly from: number;
  readonly to: number;
  readonly src: number;
  readonly level: number;
}

function planOf(...specs: SegmentSpec[]): MixPlan {
  return {
    audio: specs.map((spec): AudioSegment => {
      const sourceIn = us(spec.src);
      return {
        kind: 'music',
        clipId: asClipId('clip'),
        assetId: asAssetId('asset'),
        fingerprint: spec.fingerprint,
        start: us(spec.from),
        end: us(spec.to),
        mapping: { in: sourceIn, out: sourceIn + (us(spec.to) - us(spec.from)), speed: 1 },
        pitch: 'preserve',
        gain: { level: spec.level, ramps: [] },
      };
    }),
  };
}

const PLAN_A: SegmentSpec = { fingerprint: 'fp-a', from: 0, to: 18_000, src: 0, level: 0.5 };
const PLAN_B: SegmentSpec = {
  fingerprint: 'fp-b',
  from: 6_000,
  to: 30_000,
  src: 3_000,
  level: 0.4,
};
const PLAN_A2: SegmentSpec = {
  fingerprint: 'fp-a',
  from: 9_600,
  to: 30_000,
  src: 50_004,
  level: 0.3,
};
const E2E_PLAN = planOf(PLAN_A, PLAN_B, PLAN_A2);

// The mixer's answer to the plan over a source that computes the samples directly.
function directMix(plan: MixPlan, start: number, frames: number): Float32Array {
  const source: MixSource = {
    pull(fingerprint, from, count, into) {
      for (let n = 0; n < count; n++) {
        into[n * CHANNELS] = value(fingerprint, from + n, 0);
        into[n * CHANNELS + 1] = value(fingerprint, from + n, 1);
      }
      return count;
    },
  };
  const into = new Float32Array(frames * CHANNELS);
  createAudioMixer().mix(plan, start, frames, into, source);
  return into;
}

// A port end that hands a message to its peer by reference, when `deliver` is called.
class LinkPort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  peer: LinkPort | null = null;
  closeCalls = 0;
  readonly inbox: unknown[] = [];

  constructor(private readonly counter: { posted: number }) {}

  postMessage(message: unknown): void {
    this.counter.posted += 1;
    this.peer?.inbox.push(message);
  }

  close(): void {
    this.closeCalls += 1;
  }

  deliver(): boolean {
    if (this.inbox.length === 0) return false;
    const data = this.inbox.shift();
    this.onmessage?.({ data });
    return true;
  }
}

class FakeTimer {
  stops = 0;
  private readonly ticks: { readonly tick: () => void; live: boolean }[] = [];

  readonly every = (_ms: number, tick: () => void): (() => void) => {
    const entry = { tick, live: true };
    this.ticks.push(entry);
    return () => {
      this.stops += 1;
      entry.live = false;
    };
  };

  tick(): void {
    for (const entry of this.ticks) if (entry.live) entry.tick();
  }
}

class E2EAudio {
  reads = 0;
  readonly unprepared = new Set<string>();

  readonly source = {
    open: (fingerprint: string): Promise<PreparedAudioResult<PreparedAudio>> => {
      if (this.unprepared.has(fingerprint)) {
        return Promise.resolve({
          ok: false,
          failure: { code: 'not-prepared', message: `${fingerprint} is not prepared` },
        });
      }
      const reader: PreparedAudio = {
        sampleRate: 48_000,
        channels: 2,
        frames: HUGE,
        read: (start, into) => {
          this.reads += 1;
          for (let n = 0; n < into.length / 2; n++) {
            into[2 * n] = value(fingerprint, start + n, 0);
            into[2 * n + 1] = value(fingerprint, start + n, 1);
          }
          return Promise.resolve({ ok: true, value: into.length / 2 });
        },
        close: () => undefined,
      };
      return Promise.resolve({ ok: true, value: reader });
    },
  };
}

interface E2E {
  readonly host: MixPreviewHost;
  readonly transport: MixTransport;
  readonly context: FakeContext;
  readonly processor: MixProcessor;
  readonly timer: FakeTimer;
  readonly audio: E2EAudio;
  readonly scopeState: { currentFrame: number };
  readonly counter: { posted: number };
  readonly ports: LinkPort[];
  readonly nodeHostEnd: LinkPort;
  readonly nodeProcessorEnd: LinkPort;
  readonly feederMessages: Record<string, unknown>[];
}

async function makeE2E(transport: MixTransport, unprepared: string[] = []): Promise<E2E> {
  const counter = { posted: 0 };
  const ports: LinkPort[] = [];
  const pair = (): [LinkPort, LinkPort] => {
    const first = new LinkPort(counter);
    const second = new LinkPort(counter);
    first.peer = second;
    second.peer = first;
    ports.push(first, second);
    return [first, second];
  };
  const [nodeHostEnd, nodeProcessorEnd] = pair();
  const audio = new E2EAudio();
  for (const fingerprint of unprepared) audio.unprepared.add(fingerprint);
  const timer = new FakeTimer();
  const scopeState = { currentFrame: 0 };
  const scope = {
    get sampleRate() {
      return 48_000;
    },
    get currentFrame() {
      return scopeState.currentFrame;
    },
  };

  class Base {
    readonly port = nodeProcessorEnd as unknown as MessagePort;
  }
  const Processor = defineMixProcessorWith(Base, scope, {});
  const processors: MixProcessor[] = [];

  const listeners: ((event: MessageEvent<unknown>) => void)[] = [];
  startMixFeederWith(
    { addEventListener: (_type, listener) => listeners.push(listener) },
    { source: audio.source },
    { every: timer.every },
  );
  const feederMessages: Record<string, unknown>[] = [];
  const feeder = {
    postMessage(message: unknown): void {
      feederMessages.push(message as Record<string, unknown>);
      for (const listener of listeners) listener({ data: message } as MessageEvent<unknown>);
    },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };

  const context = new FakeContext();
  const node: MixHostNode = {
    port: nodeHostEnd as unknown as MessagePort,
    connect: () => undefined,
    disconnect: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  const result = await createMixPreviewHostWith(
    {
      context: context as unknown as AudioContext,
      workletUrl: 'mix.worklet.js',
      feeder: feeder as unknown as MixPreviewHostOptions['feeder'],
      readAhead: 9_600,
      lanes: 4,
    },
    {
      scope: { crossOriginIsolated: transport === 'shared' },
      createNode: (_context, options) => {
        processors.push(new Processor({ processorOptions: options.processorOptions }));
        return node;
      },
      createChannel: () => {
        const [first, second] = pair();
        return { port1: first as unknown as MessagePort, port2: second as unknown as MessagePort };
      },
    },
  );
  if (!result.ok) throw new Error(`refused: ${result.failure.message}`);
  return {
    host: result.value,
    transport,
    context,
    processor: processors[0]!,
    timer,
    audio,
    scopeState,
    counter,
    ports,
    nodeHostEnd,
    nodeProcessorEnd,
    feederMessages,
  };
}

function deliverAll(e2e: E2E): void {
  for (;;) {
    let moved = false;
    for (const port of e2e.ports) if (port.deliver()) moved = true;
    if (!moved) return;
  }
}

// Ticks the feeder's timer and delivers every message until nothing changes for three rounds.
async function settle(e2e: E2E): Promise<void> {
  let quiet = 0;
  while (quiet < 3) {
    const before = `${e2e.counter.posted}/${e2e.audio.reads}`;
    e2e.timer.tick();
    deliverAll(e2e);
    await macrotask();
    quiet = `${e2e.counter.posted}/${e2e.audio.reads}` === before ? quiet + 1 : 0;
  }
}

// Delivers only what the host and the processor say to each other, not the feeder's.
function deliverHostProcessor(e2e: E2E): void {
  while (e2e.nodeProcessorEnd.deliver() || e2e.nodeHostEnd.deliver()) {
    // Each delivery may post a reply.
  }
}

async function e2eStats(e2e: E2E): Promise<MixPreviewStats> {
  const pending = e2e.host.stats();
  deliverHostProcessor(e2e);
  return pending;
}

async function runQuanta(
  e2e: E2E,
  quanta: number,
): Promise<{ left: Float32Array; right: Float32Array }> {
  const left = new Float32Array(quanta * 128);
  const right = new Float32Array(quanta * 128);
  for (let q = 0; q < quanta; q++) {
    const outLeft = new Float32Array(128);
    const outRight = new Float32Array(128);
    expect(e2e.processor.process([], [[outLeft, outRight]])).toBe(true);
    left.set(outLeft, q * 128);
    right.set(outRight, q * 128);
    await settle(e2e);
  }
  return { left, right };
}

function mismatches(
  output: { left: Float32Array; right: Float32Array },
  expected: Float32Array,
  start: number,
): number[] {
  const wrong: number[] = [];
  for (let n = 0; n < output.left.length; n++) {
    if (
      !Object.is(output.left[n], expected[n * CHANNELS]) ||
      !Object.is(output.right[n], expected[n * CHANNELS + 1])
    ) {
      wrong.push(start + n);
    }
  }
  return wrong;
}

describe.each(['shared', 'port'] as const)(
  'end to end over the %s transport: host, feeder, ring, processor, mixer',
  (transport) => {
    it('chooses the transport from the scope, primes after setPlan, plays the plan bit-identical to the mixer, and reports the anchor', async () => {
      const e2e = await makeE2E(transport);
      e2e.host.setPlan(E2E_PLAN);
      await settle(e2e);

      const primed = await e2eStats(e2e);
      const played = await e2e.host.play();
      deliverHostProcessor(e2e);
      e2e.scopeState.currentFrame = 4_096;
      const output = await runQuanta(e2e, 160);
      const stats = await e2eStats(e2e);

      expect(e2e.host.transport).toBe(transport);
      expect([primed.transport, primed.primed, primed.playing, primed.position]).toEqual([
        transport,
        true,
        false,
        0,
      ]);
      expect(played.ok).toBe(true);
      expect(mismatches(output, directMix(E2E_PLAN, 0, 20_480), 0)).toEqual([]);
      expect(stats).toMatchObject({
        transport,
        playing: true,
        primed: true,
        position: 20_480,
        quantaMixed: 160,
        framesMissing: 0,
        anchor: { position: 0, contextFrame: 4_096 },
        issues: [],
        lanesExhausted: 0,
        failure: null,
      });
    });

    it('is not primed from a seek until the feeder has refilled the ring, then resumes at exactly the new frame', async () => {
      const e2e = await makeE2E(transport);
      e2e.host.setPlan(E2E_PLAN);
      await settle(e2e);
      await e2e.host.play();
      deliverHostProcessor(e2e);
      await runQuanta(e2e, 20);

      e2e.host.seek(15_000);
      deliverHostProcessor(e2e);
      const idle = new Float32Array(128);
      e2e.processor.process([], [[idle, new Float32Array(128)]]);
      const flushed = await e2eStats(e2e);
      await settle(e2e);
      const primed = await e2eStats(e2e);
      const output = await runQuanta(e2e, 100);
      const after = await e2eStats(e2e);

      expect([flushed.primed, flushed.position]).toEqual([false, 15_000]);
      expect(idle.every((sample) => sample === 0)).toBe(true);
      expect([primed.primed, primed.position]).toEqual([true, 15_000]);
      expect(mismatches(output, directMix(E2E_PLAN, 15_000, 12_800), 15_000)).toEqual([]);
      expect(after).toMatchObject({
        anchor: { position: 15_000 },
        position: 27_800,
        framesMissing: 0,
      });
    });

    it('mixes the new plan after an edit that changes gains and after one that moves a segment, during play', async () => {
      const e2e = await makeE2E(transport);
      e2e.host.setPlan(E2E_PLAN);
      await settle(e2e);
      await e2e.host.play();
      deliverHostProcessor(e2e);
      await runQuanta(e2e, 20);

      const louder = planOf({ ...PLAN_A, level: 0.9 }, { ...PLAN_B, level: 0.1 }, PLAN_A2);
      e2e.host.setPlan(louder);
      deliverHostProcessor(e2e);
      await settle(e2e);
      const gainOnly = await runQuanta(e2e, 40);

      const moved = planOf(
        { ...PLAN_A, level: 0.9 },
        { ...PLAN_B, level: 0.1, src: 9_000 },
        PLAN_A2,
      );
      e2e.host.setPlan(moved);
      deliverHostProcessor(e2e);
      await settle(e2e);
      const position = (await e2eStats(e2e)).position;
      const afterMove = await runQuanta(e2e, 40);

      expect(mismatches(gainOnly, directMix(louder, 2_560, 5_120), 2_560)).toEqual([]);
      expect(mismatches(afterMove, directMix(moved, position, 5_120), position)).toEqual([]);
      expect((await e2eStats(e2e)).framesMissing).toBe(0);
    });

    it('stays silent and does not advance while paused, and goes on from the same frame after play', async () => {
      const e2e = await makeE2E(transport);
      e2e.host.setPlan(E2E_PLAN);
      await settle(e2e);
      await e2e.host.play();
      deliverHostProcessor(e2e);
      await runQuanta(e2e, 10);

      e2e.host.pause();
      deliverHostProcessor(e2e);
      const paused = await runQuanta(e2e, 5);
      const stopped = await e2eStats(e2e);
      await e2e.host.play();
      deliverHostProcessor(e2e);
      const resumed = await runQuanta(e2e, 10);

      expect(paused.left.every((sample) => sample === 0)).toBe(true);
      expect([stopped.playing, stopped.position]).toEqual([false, 1_280]);
      expect(mismatches(resumed, directMix(E2E_PLAN, 1_280, 1_280), 1_280)).toEqual([]);
    });

    it('reports a fingerprint that is not prepared once, plays the rest, and mixes it after reopen', async () => {
      const e2e = await makeE2E(transport, ['fp-x']);
      const withX = planOf(PLAN_A, { ...PLAN_A, fingerprint: 'fp-x', level: 0.2 });
      const withoutX = planOf(PLAN_A);
      e2e.host.setPlan(withX);
      await settle(e2e);
      await e2e.host.play();
      deliverHostProcessor(e2e);
      const silentX = await runQuanta(e2e, 10);
      const reported = await e2eStats(e2e);

      e2e.audio.unprepared.delete('fp-x');
      e2e.host.reopen('fp-x');
      const forgotten = await e2eStats(e2e);
      await settle(e2e);
      const position = (await e2eStats(e2e)).position;
      const afterReopen = await runQuanta(e2e, 20);

      expect(mismatches(silentX, directMix(withoutX, 0, 1_280), 0)).toEqual([]);
      expect(reported.issues.map((issue) => [issue.code, issue.fingerprint])).toEqual([
        ['not-prepared', 'fp-x'],
      ]);
      expect(reported.framesMissing).toBe(0);
      expect(forgotten.issues).toEqual([]);
      expect(mismatches(afterReopen, directMix(withX, position, 2_560), position)).toEqual([]);
    });

    it('learns the processor’s anchors: the start anchor, a jump of 4 quanta, and a new list after a seek', async () => {
      const e2e = await makeE2E(transport);
      e2e.host.setPlan(E2E_PLAN);
      await settle(e2e);
      await e2e.host.play();
      deliverHostProcessor(e2e);

      for (const frame of [4_096, 4_224, 4_352, 4_992, 5_120, 5_248]) {
        e2e.scopeState.currentFrame = frame;
        e2e.processor.process([], [[new Float32Array(128), new Float32Array(128)]]);
        await settle(e2e);
      }
      const stats = await e2eStats(e2e);
      const learned = e2e.host.anchors();
      e2e.host.seek(15_000);
      deliverHostProcessor(e2e);
      const emptied = e2e.host.anchors();
      await settle(e2e);
      e2e.scopeState.currentFrame = 9_000;
      e2e.processor.process([], [[new Float32Array(128), new Float32Array(128)]]);
      await settle(e2e);
      const afterSeek = await e2eStats(e2e);

      expect(learned).toEqual([
        { epoch: 1, position: 0, contextFrame: 4_096, reason: 'start' },
        { epoch: 1, position: 384, contextFrame: 4_992, reason: 'jump' },
      ]);
      expect(stats).toMatchObject({ anchorJumps: 1, anchor: { position: 0, contextFrame: 4_096 } });
      expect(emptied).toEqual([]);
      expect(e2e.host.anchors()).toEqual([
        { epoch: 2, position: 15_000, contextFrame: 9_000, reason: 'start' },
      ]);
      expect(afterSeek).toMatchObject({ anchorJumps: 0, anchor: { position: 15_000 } });
    });

    it('closes both sides: the processor stops, the feeder stops checking, and the host reports its last counters', async () => {
      const e2e = await makeE2E(transport);
      e2e.host.setPlan(E2E_PLAN);
      await settle(e2e);
      await e2e.host.play();
      deliverHostProcessor(e2e);
      await runQuanta(e2e, 10);
      const before = await e2eStats(e2e);

      e2e.host.close();
      deliverAll(e2e);
      const processorAlive = e2e.processor.process(
        [],
        [[new Float32Array(128), new Float32Array(128)]],
      );
      const after = await e2e.host.stats();

      expect(processorAlive).toBe(false);
      expect(e2e.timer.stops).toBe(1);
      expect([after.position, after.playing]).toEqual([before.position, false]);
      expect(e2e.feederMessages.map((message) => message.type)).toEqual([
        'connect',
        'plan',
        'close',
      ]);
    });
  },
);
