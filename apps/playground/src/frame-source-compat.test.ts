import type { FrameRequest, FrameSource } from '@moviemaker/engine';
import type { MediaFrame, MediaFrameRequest, MediaFrameSource } from '@moviemaker/media';
import { describe, expectTypeOf, it } from 'vitest';

// `tsc -b` fails this file when `media`'s and `engine`'s shapes diverge: a method's parameter is
// checked bivariantly, so the source alone proves nothing and the requests are checked each way.
describe('media and engine frame source shapes', () => {
  it('lets a media frame source stand in for the engine’s frame source', () => {
    expectTypeOf<MediaFrameSource>().toExtend<FrameSource>();
  });

  it('has requests that are each assignable to the other', () => {
    expectTypeOf<FrameRequest>().toExtend<MediaFrameRequest>();
    expectTypeOf<MediaFrameRequest>().toExtend<FrameRequest>();
    expectTypeOf<MediaFrameRequest>().toEqualTypeOf<FrameRequest>();
  });

  it('answers with the same frame types', () => {
    expectTypeOf<Awaited<ReturnType<FrameSource['frame']>>>().toEqualTypeOf<
      MediaFrame | undefined
    >();
  });
});
