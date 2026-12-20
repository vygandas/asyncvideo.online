#!/bin/sh
set -eu
lab=$(mktemp -d)
export lab
trap 'rm -rf "$lab"' EXIT
export XDG_RUNTIME_DIR="$lab"
export LINUX_RECORDER="${LINUX_RECORDER:-$PWD/apps/desktop/dist/linux-unpacked/asyncvideo}"
export XDG_STATE_HOME="$lab/state" XDG_CONFIG_HOME="$lab/config"
mkdir -p "$XDG_CONFIG_HOME/wireplumber/wireplumber.conf.d"
echo 'wireplumber.profiles = { main = { monitor.alsa = disabled monitor.bluez = disabled monitor.v4l2 = disabled monitor.libcamera = disabled } }' > "$XDG_CONFIG_HOME/wireplumber/wireplumber.conf.d/test.conf"
export PULSE_SERVER="unix:$lab/pulse/native"
export PIPEWIRE_RUNTIME_DIR="$lab"
cat > "$lab/lab.sh" <<'SH'
set -eu
pipewire >"$lab/pw" 2>&1 & core=$!
pipewire-pulse >"$lab/pulse-log" 2>&1 & pulse=$!
wireplumber >"$lab/wp" 2>&1 & wp=$!
trap 'kill "$wp" "$pulse" "$core" 2>/dev/null || true' EXIT
for n in $(seq 1 50); do if pactl info >/dev/null 2>&1; then break; fi; sleep 0.1; done
pactl load-module module-null-sink sink_name=asyncvideo_test
pactl load-module module-null-sink sink_name=quiet
pactl load-module module-remap-source master=quiet.monitor source_name=quiet_mic
pactl set-default-source quiet_mic
pactl set-default-sink asyncvideo_test
sleep 0.5
test "$(pactl get-default-source)" = quiet_mic
test "$(pactl get-default-sink)" = asyncvideo_test
ffmpeg -v error -f lavfi -i sine=frequency=880:duration=75:sample_rate=48000 -ac 2 "$lab/sound.wav"
pactl set-sink-mute asyncvideo_test 0
pactl set-sink-volume asyncvideo_test 100%
pactl set-source-mute asyncvideo_test.monitor 0
pactl set-source-volume asyncvideo_test.monitor 100%
paplay --latency-msec=50 --volume=65536 -d asyncvideo_test "$lab/sound.wav" & sound=$!
trap 'kill "$sound" "$wp" "$pulse" "$core" 2>/dev/null || true' EXIT
RUN_NATIVE=1 RUN_AUDIO="$(pactl get-default-sink)" pnpm test:integration
SH
sh scripts/virtual-display.sh dbus-run-session -- sh "$lab/lab.sh"
