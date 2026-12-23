/* Shared client-side state for the Echoryn archive. Not a security boundary. */
(() => {
  'use strict';

  // Keep the existing key and stage numbers so deployed saves continue to work.
  const key = 'echoryn.episode01.progress.v1';
  const stages = Object.freeze([0, 1, 2, 3, 4]);
  const [SEALED, RECORD, , SCOPE, RESTORED] = stages;
  const target = Object.freeze([64, 90, 70]);
  const limits = [[10, 100], [0, 360], [0, 100]];

  function match([frequency, phase, amplitude]) {
    const difference = Math.abs(phase - target[1]) % 360;
    const phaseDistance = Math.min(difference, 360 - difference);
    return Math.max(0, 100 - Math.abs(frequency - target[0]) * 1.1
      - phaseDistance * 0.3 - Math.abs(amplitude - target[2]) * 0.8);
  }
  function validTuning(values) {
    return Array.isArray(values) && values.length === 3 &&
      values.every((n, i) => Number.isInteger(n) && n >= limits[i][0] && n <= limits[i][1]);
  }
  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && Number.isInteger(saved.stage) && saved.stage >= RECORD && saved.stage <= RESTORED) {
        if (saved.stage !== RESTORED) return {stage: saved.stage};
        if (!validTuning(saved.tuning) || match(saved.tuning) < 98) return {stage: SCOPE};
        if (saved.referenceAuthenticated === true) {
          // Older releases stored the successful reference but no completion flag.
          return {...saved, transmissionOpened: true, completed: true};
        }
        return {...saved, completed: false};
      }
    } catch (_) { /* Deny access on an unreadable or unavailable save. */ }
    return {stage: SEALED};
  }
  function write(state) {
    try {
      if (state.stage === SEALED) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }
  function isComplete() {
    return read().completed === true;
  }
  function observe(onChange) {
    // Recheck on back/forward restoration and if another tab clears or advances the save.
    window.addEventListener('pageshow', onChange);
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) onChange();
    });
  }

  const episode02Key = 'echoryn.episode02.progress.v1';
  const episode02Stages = Object.freeze({INVESTIGATING: 0, TRANSMISSION_RECOVERED: 1, COMPLETED: 2});

  function readEpisode02() {
    try {
      const saved = JSON.parse(localStorage.getItem(episode02Key));
      if (Object.values(episode02Stages).includes(saved?.stage)) return {stage: saved.stage};
    } catch (_) { /* Missing or unreadable saves start at investigation. */ }
    return {stage: episode02Stages.INVESTIGATING};
  }

  function writeEpisode02(state) {
    if (!Object.values(episode02Stages).includes(state?.stage)) return false;
    try {
      localStorage.setItem(episode02Key, JSON.stringify({stage: state.stage}));
      return true;
    } catch (_) {
      return false;
    }
  }

  const episode02 = Object.freeze({
    stages: episode02Stages,
    read: readEpisode02,
    write: writeEpisode02,
    isComplete: () => readEpisode02().stage === episode02Stages.COMPLETED,
    observe(onChange) {
      window.addEventListener('storage', event => {
        if (event.key === episode02Key) onChange();
      });
    }
  });

  window.ArchiveProgress = Object.freeze({
    episode01: Object.freeze({stages, target, match, read, write, isComplete, observe}),
    episode02
  });
})();
