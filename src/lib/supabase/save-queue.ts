let pendingSave: Promise<void> = Promise.resolve();

export function queueFinanceSave(save: () => Promise<void>): void {
  pendingSave = pendingSave.then(save, save);
}
