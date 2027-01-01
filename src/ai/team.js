// Shares the look-ahead of extreme computers between background threads, so the page stays responsive.
const ComputerTeam = (() => {
  'use strict';
  const { rollout } = typeof module === 'undefined' ? ComputerSearch : require('./search.js');
  const { choose: policy, ponder } = typeof module === 'undefined' ? Computer : require('./computer.js');

  // The other end of a thread. It receives a game once and then one sample of it after the other.
  function serve(port) {
    let play;
    port.onmessage = ({ data: { g, index, job } }) => {
      if (g) play = rollout(g, policy);
      else port.postMessage({ index, result: play(job) });
    };
  }

  // Threads only change how long a decision takes, never the decision. If they are not available,
  // as in some embedded pages or without a server, the page calculates on its own.
  function create(spawn, size) {
    let workers;
    function stop() {
      for (const worker of workers || []) worker.terminate();
      workers = [];
    }
    function start() {
      workers = [];
      try {
        while (workers.length < size) workers.push(spawn());
      } catch {
        stop();
      }
    }
    function share(jobs) {
      return new Promise((resolve, reject) => {
        const results = [];
        let next = 0,
          open = jobs.length;
        for (const worker of workers) {
          const assign = () => {
            if (next < jobs.length) worker.postMessage({ index: next, job: jobs[next++] });
          };
          worker.onerror = (e) => {
            e.preventDefault?.();
            reject(e);
          };
          worker.onmessage = ({ data: { index, result } }) => {
            results[index] = result;
            if (--open) assign();
            else resolve(results);
          };
          assign();
        }
      });
    }
    async function choose(g, random) {
      const search = ponder(g, random);
      let sent, local;
      let step = search.next();
      while (!step.done) {
        const { g: position, jobs } = step.value;
        if (!workers) start();
        let results;
        if (workers.length) {
          try {
            if (!sent) for (const worker of workers) worker.postMessage({ g: position });
            sent = true;
            results = await share(jobs);
          } catch {
            stop();
          }
        }
        if (!results) {
          local ??= rollout(position, policy);
          results = jobs.map(local);
          await new Promise((resume) => setTimeout(resume));
        }
        step = search.next(results);
      }
      return step.value;
    }
    return { choose, stop };
  }

  // Threads run the same scripts as the page. The offline file carries them in its own element.
  function browser() {
    let address;
    function spawn() {
      if (!address) {
        const scripts = [...document.scripts]
          .map(({ src }) => src)
          .filter((src) => /\/src\/(game|ai)\//.test(src));
        const engine =
          document.querySelector('#engine')?.textContent ?? `importScripts(...${JSON.stringify(scripts)});`;
        const code = engine + '\nComputerTeam.serve(self);';
        address = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      }
      return new Worker(address);
    }
    // Leave one core for the page. A step has at most 16 samples, so more threads hardly help.
    return create(spawn, Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1)));
  }
  return { create, serve, browser };
})();
if (typeof module !== 'undefined') module.exports = ComputerTeam;
