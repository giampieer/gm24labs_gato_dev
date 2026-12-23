#!/bin/sh
# gato_dev: saves the 5 h and 7 d limits that Claude Code hands to its status line.
# Only percentages and reset times are saved, in one file per account. The folder name is already on people's Macs.
D="$HOME/Library/Application Support/Panorama/limites"
IN=$(/bin/cat)
C=$(/usr/bin/basename "${CLAUDE_CONFIG_DIR:-claude}"); [ "$C" = .claude ] && C=claude
R=$(printf '%s' "$IN" | /usr/bin/jq -c '.rate_limits // empty | {five_hour, seven_day} | select(.five_hour or .seven_day)' 2>/dev/null)
if [ -n "$R" ] && [ "$R" != "$(/bin/cat "$D/$C.json" 2>/dev/null)" ]; then
  /bin/mkdir -p "$D"; printf '%s\n' "$R" > "$D/.$C.$$" && /bin/mv -f "$D/.$C.$$" "$D/$C.json"
fi
printf '%s' "$IN" | /usr/bin/jq -r '[(.rate_limits.five_hour.used_percentage | select(. != null) | "5h \(floor)%"), (.rate_limits.seven_day.used_percentage | select(. != null) | "7d \(floor)%")] | join(" · ") | select(. != "")' 2>/dev/null
exit 0
