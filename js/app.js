// Entry point: the shared frame (shell.js) around the 사주 screen.
import { ST } from './store.js';
import { sync } from './drive.js';
import { render, chipText, view } from './saju.js';
import { startShell } from './shell.js';

await startShell({ render, chip: chipText });

window.kolong = { ST, view, sync }; // for debugging in the browser console
