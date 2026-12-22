import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  confirmProcessTermination,
  ProcessTerminationError
} from '../../../src/shared/infrastructure/process/process-termination-error.js';

describe('confirmProcessTermination', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('confirms successful termination and process closure', async () => {
    const terminate = vi.fn().mockResolvedValue(undefined);

    await expect(
      confirmProcessTermination(123, terminate, Promise.resolve())
    ).resolves.toBeUndefined();

    expect(terminate).toHaveBeenCalledOnce();
  });

  it('waits for process closure after termination succeeds', async () => {
    let close!: () => void;

    const closed = new Promise<void>((resolve) => {
      close = resolve;
    });

    const completed = vi.fn();

    const operation = confirmProcessTermination(
      123,
      async () => undefined,
      closed
    ).then(completed);

    await Promise.resolve();
    await Promise.resolve();

    expect(completed).not.toHaveBeenCalled();

    close();

    await operation;

    expect(completed).toHaveBeenCalledOnce();
  });

  it('waits for tree termination even after process closure', async () => {
    let finish!: () => void;

    const termination = new Promise<void>((resolve) => {
      finish = resolve;
    });

    const completed = vi.fn();

    const operation = confirmProcessTermination(
      123,
      () => termination,
      Promise.resolve()
    ).then(completed);

    await Promise.resolve();
    await Promise.resolve();

    expect(completed).not.toHaveBeenCalled();

    finish();

    await operation;

    expect(completed).toHaveBeenCalledOnce();
  });

  it('preserves the original termination failure', async () => {
    const cause = new Error('Termination failed');

    await expect(
      confirmProcessTermination(
        123,
        async () => {
          throw cause;
        },
        Promise.resolve()
      )
    ).rejects.toMatchObject({
      name: 'ProcessTerminationError',
      message: 'PROCESS_TERMINATION_UNCONFIRMED',
      pid: 123,
      cause
    });
  });

  it('rejects unconfirmed closure after 15 seconds', async () => {
    vi.useFakeTimers();

    const closed = new Promise<void>(() => {});

    const operation = confirmProcessTermination(
      123,
      async () => undefined,
      closed
    );

    const rejected = expect(operation).rejects.toMatchObject({
      name: 'ProcessTerminationError',
      pid: 123,
      cause: {
        message: 'TERMINATION_CONFIRMATION_TIMEOUT'
      }
    });

    await vi.advanceTimersByTimeAsync(15000);

    await rejected;

    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects an unfinished termination command', async () => {
    vi.useFakeTimers();

    const operation = confirmProcessTermination(
      456,
      () => new Promise<void>(() => {}),
      Promise.resolve()
    );

    const rejected = expect(operation).rejects.toBeInstanceOf(
      ProcessTerminationError
    );

    await vi.advanceTimersByTimeAsync(15000);

    await rejected;
  });

  it('clears the timeout after successful confirmation', async () => {
    vi.useFakeTimers();

    await confirmProcessTermination(
      123,
      async () => undefined,
      Promise.resolve()
    );

    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears the timeout after termination failure', async () => {
    vi.useFakeTimers();

    await expect(
      confirmProcessTermination(
        123,
        async () => {
          throw new Error('Failure');
        },
        Promise.resolve()
      )
    ).rejects.toBeInstanceOf(ProcessTerminationError);

    expect(vi.getTimerCount()).toBe(0);
  });
});
