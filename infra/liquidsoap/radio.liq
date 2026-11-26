# Liquidsoap v2.1+ (Debian Bookworm) AutoDJ + Live Harbor Demo Stream
settings.log.stdout.set(true)
settings.harbor.bind_addrs.set(["0.0.0.0"])

# AutoDJ folder playlist (plays uploaded tracks when available)
autodj = playlist(
  id="demo_autodj",
  mode="randomize",
  reload=30,
  "/var/lib/webradio/audio"
)

# Gentle synthesized ambient chord fallback when AutoDJ folder is empty
ambient_bed = amplify(0.18, add([
  sine(220.0),
  sine(277.18),
  sine(329.63)
]))

# Harbor live input for external tools (Mixxx / BUTT / OBS) or Web Studio bridge
live = input.harbor(
  id="demo_live",
  port=8005,
  password="webradio_source_dev_pass",
  "/demo-fm-live"
)

radio = fallback(
  track_sensitive=false,
  [
    live,
    autodj,
    ambient_bed
  ]
)

radio = mksafe(radio)

output.icecast(
  %mp3(bitrate=128),
  host="icecast",
  port=8000,
  password="webradio_source_dev_pass",
  mount="/radio/demo-fm",
  name="Radio Horizon FM (Démo)",
  description="Flux continu 24/7 Webradio Phase 1",
  genre="Talk & Musique",
  radio
)
