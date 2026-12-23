// Notices when a repeating job is slow enough to hurt the page, and says so once.
/** onSlow(ms) is called once, after `times` runs in a row took longer than limitMs. reset() lets it speak again. */
export function createSlowWatch({ limitMs = 150, times = 5, onSlow }) {
  let run = 0, said = false;
  return {
    note(ms) {
      run = ms > limitMs ? run + 1 : 0;
      if (!said && run >= times) { said = true; onSlow(Math.round(ms)); }
    },
    reset() { run = 0; said = false; },
  };
}
