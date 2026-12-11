# Build with pe-builder v0.8.0 (a53cdcb3a1725d715dfcee70ad08d25c37b14450).
# Set source.path to Windows XP Professional SP3 x86 installation media.
source {
  path = "/path/to/windows-xp-sp3.iso"
}
output {
  target = "iso"
  path = "./out/xp-luna.iso"
  volume_label = "XPLUNA"
}
build {
  allow_plugin_builds = true
}
plugin "luna" {
  enabled = true
  options {
    color = "NormalColor"
    size = "NormalSize"
    logon_type = 1
  }
}
plugin "explorer-shell" {
  options {
    width = 800
    height = 600
    bpp = 32
  }
}
plugin "wallpaper" {
  enabled = true
}
