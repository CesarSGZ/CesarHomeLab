# Public graphics dependency

Three.js 0.185.1, copied unchanged from the project's existing licensed vendor
bundle. `three.module.min.js` imports `three.core.min.js` from this directory.
The upstream MIT license is in `THREE-LICENSE.txt`.

These copies draw the GitHub Galaxy map of Mission Control
(`control/galaxy-sculpture.js`) and render the film of the public CV
(`video/every-side`). The public page itself does not load them. No CDN, remote
textures, tracking or API calls.
