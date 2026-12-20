#!/bin/sh
set -eu
xvfb-run -a -s '-screen 0 1280x900x24 -nolisten tcp' env -u WAYLAND_DISPLAY -u SESSION_MANAGER XDG_CURRENT_DESKTOP=Xvfb XDG_SESSION_TYPE=x11 DBUS_SESSION_BUS_ADDRESS=unix:path=/dev/null "$@"
