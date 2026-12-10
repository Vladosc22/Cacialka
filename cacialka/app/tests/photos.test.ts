import { describe, expect, it } from 'vitest';
import { photosFor } from '../src/data/photos';
import { SEED_EXERCISES } from '../src/data/exercises';

// Every bundled photo, as paths relative to public/.
const onDisk = new Set(Object.keys(import.meta.glob('../public/exercises/*/*.jpg')).map((p) => p.replace('../public/', './')));

describe('exercise photos', () => {
  it('every listed photo exists on disk, every file is used, and custom ids get none', () => {
    const listed = SEED_EXERCISES.flatMap((e) => photosFor(e.id));
    for (const p of listed) expect(onDisk.has(p), p).toBe(true);
    expect(listed.length).toBe(onDisk.size);
    expect(photosFor('some-custom-uuid')).toEqual([]);
  });
});
