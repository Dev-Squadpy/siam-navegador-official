import { fingerprint, recognize } from "./print.mjs";
self.onmessage = ({ data: { samples, tracks } }) => {
  const hashes = fingerprint(samples);
  self.postMessage(tracks ? recognize(hashes, tracks) : hashes);
};
