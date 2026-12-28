export class ProcessTerminationError extends Error {
  constructor(
    public readonly pid: number,
    options?: ErrorOptions
  ) {
    super('PROCESS_TERMINATION_UNCONFIRMED', options);

    this.name = 'ProcessTerminationError';
  }
}

export async function confirmProcessTermination(
  pid: number,
  terminate: () => Promise<void>,
  closed: Promise<void>,
  timeoutMs = 15_000
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('TERMINATION_CONFIRMATION_TIMEOUT'));
    }, timeoutMs);
  });

  try {
    await Promise.race([Promise.all([terminate(), closed]), deadline]);
  } catch (error) {
    throw new ProcessTerminationError(pid, {
      cause: error
    });
  } finally {
    clearTimeout(timer);
  }
}
