import { startStarfield } from '../../../shared/browser/starfield/starfieldRuntime';
import '../../../shared/browser/starfield/StarfieldBackground.css';

const canvas = document.querySelector('#account-starfield canvas');
let stop;
function mount() {
 if (canvas && !stop) stop = startStarfield(canvas, 'subtle');
}
function unmount() {
 stop?.();
 stop = undefined;
}
mount();
// The session request uses top-level await. Start the background first so slow
// authentication responses cannot leave the account surface without its stars.
void import('./workspace.js');
window.addEventListener('pagehide', unmount);
window.addEventListener('pageshow', mount);
