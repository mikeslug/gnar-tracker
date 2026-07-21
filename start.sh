#!/bin/bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
nvm use 16 > /dev/null 2>&1
export PORT=3002
exec node /home/molson/sites/gnar/server.js
