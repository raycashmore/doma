#!/usr/bin/env bash
# Shell functions for checking the local build (scripts/local-gradle.sh) by hand on an emulator with
# agent-device. Source it in bash or zsh, from the folder where agent-device's session was opened:
#   agent_device=<the agent-device executable's path>
#   . <repository>/apps/android/scripts/emulator-helpers.sh
#   open_app && tap 'Lists' && see 'after Lists' && "$agent_device" screenshot <file>
# Join steps with && so a missed tap stops the run instead of printing the wrong screen.
: "${agent_device:?Set agent_device to the agent-device command first}"
app_id=com.doma.app.local

# Opens the app. agent-device needs this before anything else.
open_app() { "$agent_device" open "$app_id" >/dev/null; }

# Prints what is on screen under a heading.
see() {
  echo "--- $1"
  "$agent_device" snapshot -i | grep -vE '^(Page|App|Snapshot|Collapsed)[: ]'
}

# Taps the first control whose snapshot line contains the text. Put the label in double quotes for a
# whole match: tap '"Save"'.
tap() {
  local ref
  ref="$("$agent_device" snapshot -i | grep -F -- "$1" | grep -oE '@e[0-9]+' | head -1)"
  if [[ -z "$ref" ]]; then
    echo "Not on screen: $1" >&2
    return 1
  fi
  "$agent_device" press "$ref" --settle >/dev/null
}

# Scrolls down until a control's snapshot line contains the text, then taps it. For long lists.
scroll_tap() {
  local screens=0
  until "$agent_device" snapshot -i | grep -F -- "$1" >/dev/null; do
    if (( ++screens > 12 )); then
      echo "Not found by scrolling down: $1" >&2
      return 1
    fi
    "$agent_device" scroll down >/dev/null
    sleep 1
  done
  tap "$1"
}

# Goes to the launcher, leaving the app in the background.
go_home() { "$agent_device" home >/dev/null; }

# Ends the app's process as Android would, for checking a start from closed. Go home first.
# Uses emulator-5554; set ANDROID_SERIAL to match agent-device on any other.
kill_app() {
  local adb="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb" pid
  pid="$("$adb" -s "${ANDROID_SERIAL:-emulator-5554}" shell pidof "$app_id")"
  if [[ -z "$pid" ]]; then
    echo "$app_id is not running." >&2
    return 1
  fi
  "$adb" -s "${ANDROID_SERIAL:-emulator-5554}" shell run-as "$app_id" kill -9 "$pid"
}
