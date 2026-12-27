// The key the Svelte app uses, so the last open list carries over when this app takes over /lists.
const LAST_LIST_STORAGE_KEY = 'doma.lists.lastPublicId';

export function readLastListPublicId() {
  return localStorage.getItem(LAST_LIST_STORAGE_KEY);
}

export function writeLastListPublicId(publicId: string) {
  localStorage.setItem(LAST_LIST_STORAGE_KEY, publicId);
}
