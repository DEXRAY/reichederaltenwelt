// Share independent games between all processor cores. A worker file calls serve, its owner calls runAll.
'use strict';
const { availableParallelism } = require('node:os');
const { Worker, isMainThread, parentPort } = require('node:worker_threads');

// A worker takes the next game as soon as it is done. The results keep the order of the list.
function runAll(file, jobs, { threads = availableParallelism(), onResult = () => {} } = {}) {
  return new Promise((resolve, reject) => {
    const results = [];
    let next = 0,
      done = 0;
    if (!jobs.length) resolve(results);
    for (let i = 0; i < Math.min(threads, jobs.length); i++) {
      const worker = new Worker(file);
      const assign = () =>
        next < jobs.length ? worker.postMessage({ index: next, job: jobs[next++] }) : worker.terminate();
      worker.on('error', reject);
      worker.on('message', ({ index, result }) => {
        results[index] = result;
        onResult(result, index);
        if (++done === jobs.length) resolve(results);
        assign();
      });
      assign();
    }
  });
}
function serve(run) {
  parentPort.on('message', ({ index, job }) => parentPort.postMessage({ index, result: run(job) }));
}
module.exports = { runAll, serve, isMainThread };
