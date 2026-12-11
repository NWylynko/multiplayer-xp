# Native Windows XP Luna startup image

This is an XP SP3 live environment with the native blue Luna visual style,
green Start button, Bliss wallpaper, Themes service, console-session services,
and a writable RAM drive. It uses Microsoft's actual theme engine inside the
emulated OS. It is not a full hard-disk installation.

The old image omitted the Themes service, its DLL and style files, and the
session infrastructure that visual styles require. This image rebuilds those
components from matching XP SP3 media with
[pe-builder v0.8.0](https://github.com/nradchenko/pe-builder/tree/a53cdcb3a1725d715dfcee70ad08d25c37b14450).
That tool and its helper binaries are Apache-2.0 licensed.

## Provenance

- Windows source: `en_windows_xp_professional_with_service_pack_3_x86_cd_vl_x14-73974.iso`.
- Source SHA-1: `66ac289ae27724c5ae17139227cbe78c01eefe40`.
- Built ISO: 68,354,048 bytes, using the manifest in this directory.
- v86 and BIOS revision: `d15d9fa2f2d0782e953d4cdbcdddf0d123fe8b08` from va3jfl/v86-XP.
- VM: 512 MiB RAM, 32 MiB VGA RAM, ACPI disabled, no network relay or speaker.
- Compressed snapshot: 54,244,022 bytes.
- Snapshot SHA-256: `a84935e63e9681edff9c76fe39da42528942003c69c2bf7553ee07c7a13c3ebf`.
- Hosted asset: https://public.wylynko.dev/multiplayer-xp/xp-luna-v1-a84935e6.gzip

## Rebuild

Install pe-builder v0.8.0 and its MinGW-w64 build prerequisites, then supply the
matching XP SP3 media in `luna.hcl`. The upstream project documents these tools.

```sh
pebuild build assets/xp-luna/luna.hcl
node scripts/capture-xp-luna.ts out/xp-luna.iso public/xp/XP-Luna.gzip
```

The capture script uses the existing local dev server and real Chrome. It boots
the ISO in v86, waits for the actual green Start button and blue taskbar, pauses
the guest, and saves a gzip-compressed snapshot. OS clock and machine state mean
a regenerated snapshot has a different hash; verify and update the pinned hash
and hosted object when publishing a new one.

The system CD's contents are embedded in the snapshot. Restores need an empty
CD-ROM buffer in the emulator configuration so v86 can restore its buffer type;
no separate ISO download is needed at runtime. The new checkpoint profile is
`va3jfl-v86-XP-d15d9fa2-luna-v1`. Older Classic checkpoints remain stored but are
incompatible with this virtual hardware.
