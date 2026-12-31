/*
 * Something opened once and shared by everyone who asks (door.ts: a city). An opening that fails isn't kept: whoever
 * was waiting on it is turned away, and the next to ask opens it again (tests/opening.test.ts).
 */
export function opening<T>(open: () => Promise<T>) {
  let now: Promise<T> | null = null;
  return {
    get(): Promise<T> {
      if (!now) {
        const mine = (now = open());
        mine.catch(() => {
          if (now === mine) now = null;
        });
      }
      return now;
    },
    /** What's open or opening, if anybody has asked */
    get now() {
      return now;
    },
  };
}
