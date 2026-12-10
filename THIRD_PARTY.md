# XP emulator and image

The browser uses the matching v86 engine, BIOS files, and XP runtime snapshot
from [va3jfl/v86-XP](https://github.com/va3jfl/v86-XP), engine revision
`d15d9fa2f2d0782e953d4cdbcdddf0d123fe8b08`.
The XP snapshot is hosted by that project's author at
`http://typeright.social/VirtualXP/XPBase.bin.gz`.
`scripts/download-xp.ts` verifies every asset against pinned SHA-256 hashes.

Assets are downloaded into ignored `public/v86/` and `public/xp/` directories.
They are not included in this repository. Windows remains Microsoft's software;
the upstream project describes this image as a demonstration runtime state.
The image is a RAM-based XP environment, not a freshly installed full hard disk.
Guest networking and audio are disabled in this app.

v86 is licensed under BSD-2-Clause. SeaBIOS and VGA BIOS retain their respective
upstream licenses. See [v86 BIOS notices](https://github.com/copy/v86/tree/master/bios).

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
