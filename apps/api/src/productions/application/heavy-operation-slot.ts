// One Nest application coordinates local engines. The owner must match on release.
export class HeavyOperationSlot {
  private owner: string | null = null;

  acquire(id: string): boolean {
    if (this.owner !== null) return false;
    this.owner = id;
    return true;
  }

  release(id: string): void {
    if (this.owner === id) this.owner = null;
  }
}
