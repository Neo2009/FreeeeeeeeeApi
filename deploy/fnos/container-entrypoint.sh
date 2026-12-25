#!/bin/sh
set -eu

# The image runs the Node service as the unprivileged `node` user. The short
# root prefix only prepares the persistent data directory, so a bind-mounted
# fnOS data volume created by the daemon can still be written to.
if [ "$(id -u)" = "0" ]; then
  data_dir="${OFM_HOME:-/data}"
  mkdir -p "$data_dir"
  chown -R node:node "$data_dir"
  exec gosu node "$@"
fi

exec "$@"
