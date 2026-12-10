#!/bin/zsh -l
# Double-click to start Claude Code in this folder with the kickoff prompt.
cd "$(dirname "$0")"
if ! command -v claude >/dev/null 2>&1; then
  echo "Claude Code CLI ('claude') was not found in your PATH."
  echo "Install it, or open this folder from the Code tab in the Claude app and paste START_PROMPT.txt."
  read -k1 "?Press any key to close..."
  exit 1
fi
claude "$(cat START_PROMPT.txt)"
