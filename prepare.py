#!/usr/bin/env python3
"""
Bereitet das iOS-Projekt vor: baut die Oberfläche (über ../t7-nav-iphone/build.py), kopiert sie nach T7Nav/Web,
hängt die iOS-Brücke an und erzeugt das App-Symbol. Danach: bash publish.sh (lädt zu GitHub, dort wird gebaut).
"""
import os, sys, shutil, json, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); IPH = os.path.join(HERE, "..", "t7-nav-iphone")
sys.path.insert(0, IPH); import build as webbuild   # nutzt Bündeln + PNG-Erzeugung der iPhone-Web-Fassung
webbuild.build()
WEB = os.path.join(HERE, "T7Nav", "Web")
if os.path.isdir(WEB): shutil.rmtree(WEB)
shutil.copytree(webbuild.DIST, WEB, ignore=shutil.ignore_patterns("sw.js", "manifest.webmanifest", "icon-*.png"))
shutil.copy(os.path.join(IPH, "src", "ios-bridge.js"), WEB)
p = os.path.join(WEB, "index.html"); html = open(p).read()
html = html.replace('<script src="app.js"></script>', '<script src="app.js"></script>\n<script src="ios-bridge.js"></script>', 1)
html = html.replace('<link rel="manifest" href="manifest.webmanifest">\n', "")
assert "ios-bridge.js" in html; open(p, "w").write(html)
# T7 Simple: eine Datei (simple.html) als SimpleWeb/index.html
SW = os.path.join(HERE, "T7Nav", "SimpleWeb")
if os.path.isdir(SW): shutil.rmtree(SW)
os.makedirs(SW); shutil.copy(os.path.join(webbuild.DIST, "simple.html"), os.path.join(SW, "index.html"))
# App-Symbol (1024 px, eine Größe reicht ab Xcode 14)
icon = os.path.join(HERE, "T7Nav", "Assets.xcassets", "AppIcon.appiconset"); os.makedirs(icon, exist_ok=True)
webbuild.png(os.path.join(icon, "icon-1024.png"), 1024)
json.dump({"images": [{"filename": "icon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}], "info": {"author": "xcode", "version": 1}}, open(os.path.join(icon, "Contents.json"), "w"), indent=2)
json.dump({"info": {"author": "xcode", "version": 1}}, open(os.path.join(HERE, "T7Nav", "Assets.xcassets", "Contents.json"), "w"), indent=2)
print("iOS-Projekt vorbereitet:", WEB)
