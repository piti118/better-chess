import { handleJob } from './brain.js';

self.onmessage = ({ data }) => {
  try { self.postMessage({ result: handleJob(data) }); }
  catch (error) { self.postMessage({ error: String(error?.message ?? error) }); }
};
