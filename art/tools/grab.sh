#!/usr/bin/env bash
# שומר את ההורדה החדשה ביותר מגמיני בתיקיית החומר הגולמי. שימוש: grab.sh <שם> (אחרי ורק אחרי ההורדה)
set -e
cd "$(dirname "$0")/../.."
new=$(comm -13 <(sort .before.txt) <(ls /c/Users/TC/Downloads/Gemini_Generated_Image_*.jpeg | sort) | head -1)
[ -n "$new" ] || { echo "לא נמצאה הורדה חדשה"; exit 1; }
cp "$new" "art/pieces-raw/$1.jpeg" && echo "saved art/pieces-raw/$1.jpeg"
