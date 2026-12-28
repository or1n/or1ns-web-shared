// The default port of every suite (the same numbers as shared/apps.json; hub-origin.test.mjs checks it). When the owner picks
// another port (tray menu), the suite server answers this file with the ports in use (node/suites.mjs sharedPortFile).
export const SUITE_PORTS = { msclassic: 8770, personal: 8780, monoframe: 8790, mono: 8791 };
