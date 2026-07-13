#!/bin/bash
cd /home/z/my-project
rm -rf .next
while true; do
  echo "[$(date)] Starting Next.js..."
  /home/z/my-project/node_modules/.bin/next dev -p 3000 &>/tmp/next-dev.log &
  NPID=$!
  echo "[$(date)] Next.js PID: $NPID"
  # Keep alive by monitoring
  while kill -0 $NPID 2>/dev/null; do
    sleep 5
  done
  echo "[$(date)] Next.js died, restarting in 3s..."
  sleep 3
done