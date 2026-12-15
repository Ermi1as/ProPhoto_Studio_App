#!/usr/bin/env bash
set -e
echo "=== ProPhoto Studio CS6 Launcher ==="
echo "1) Launch Web Studio (HTML/CSS/JS via Python HTTP Server)"
echo "2) Launch Python Desktop App (Tkinter + Pillow)"
echo "3) Compile & Launch Java Desktop App (Swing)"
read -p "Choose an option [1-3]: " choice

case "$choice" in
  1) python3 python/prophoto_desktop.py --serve ;;
  2) python3 python/prophoto_desktop.py ;;
  3)
    mkdir -p build/java
    javac -d build/java java/ProPhotoStudioCS6.java
    java -cp build/java com.prophoto.studio.ProPhotoStudioCS6
    ;;
  *) xdg-open web/index.html 2>/dev/null || open web/index.html ;;
esac
