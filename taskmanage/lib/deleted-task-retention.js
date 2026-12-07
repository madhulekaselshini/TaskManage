export const DELETED_TASK_RETENTION_MS = 24 * 60 * 60 * 1000;

export function getDeletedTaskExpiresAt(deletedAt) {
  return new Date(
    new Date(deletedAt).getTime() + DELETED_TASK_RETENTION_MS,
  );
}

export function getDeletedTaskCutoff(now = new Date()) {
  return new Date(now.getTime() - DELETED_TASK_RETENTION_MS);
}

export function isDeletedTaskExpired(deletedAt, now = new Date()) {
  return getDeletedTaskExpiresAt(deletedAt).getTime() <= now.getTime();
}
