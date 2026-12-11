import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// A fixed day outside every seasonal theme (the New Year one is all January): tests must not
// change with the month they run in. Only Date is faked; a test can still fake the timers.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 5, 15, 10));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
