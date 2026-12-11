# XP emulator and image

The browser uses v86 and BIOS files from
[va3jfl/v86-XP](https://github.com/va3jfl/v86-XP), revision
`d15d9fa2f2d0782e953d4cdbcdddf0d123fe8b08`.

The startup image is a native Windows XP SP3 live environment rebuilt with
[pe-builder v0.8.0](https://github.com/nradchenko/pe-builder/tree/a53cdcb3a1725d715dfcee70ad08d25c37b14450).
It includes Luna, Bliss, the Themes service, the console-session services needed
for visual styles, and a writable RAM drive. It is not a full hard-disk install.
Its system CD is embedded in the VM snapshot; the image runs entirely inside v86.

The snapshot is hosted at
https://public.wylynko.dev/multiplayer-xp/xp-luna-v1-a84935e6.gzip.
`scripts/download-xp.ts` verifies the engine, BIOS files, and snapshot against
pinned SHA-256 hashes. See [assets/xp-luna](assets/xp-luna/README.md) for the
manifest, Windows source identity, hashes, and rebuild/capture instructions.

Downloaded assets in `public/v86/` and `public/xp/` are ignored by git. Windows
components remain Microsoft's software. pe-builder's helper binaries are
Apache-2.0 licensed; their [license](assets/xp-luna/PE-BUILDER-LICENSE.txt) and
[notice](assets/xp-luna/PE-BUILDER-NOTICE.txt) are included with this recipe.
Guest networking and audio are disabled in the app.

v86 is BSD-2-Clause licensed. SeaBIOS and VGA BIOS retain their upstream licenses.
See [v86 BIOS notices](https://github.com/copy/v86/tree/master/bios).

## v86 license

Copyright (c) 2012, The v86 contributors
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
