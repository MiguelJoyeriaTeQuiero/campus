// A reader can turn the page before its last mark has been committed.
// Keep only in-flight promises, never marks or identities from past requests.
const writes=new Set();

export function trackGuideWrite(promise) {
  writes.add(promise);
  const remove=()=>writes.delete(promise);
  promise.then(remove,remove);
  return promise;
}

export function waitForGuideWrites() {
  return Promise.allSettled([...writes]);
}
