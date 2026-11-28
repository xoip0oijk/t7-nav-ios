#!/bin/bash
# Lädt das iOS-Projekt ins (öffentliche) Repository "t7-nav-ios" – GitHub baut dort die App (kostenlose Mac-Rechner).
set -e
export PATH="/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
GH=/opt/homebrew/bin/gh; REPO=t7-nav-ios
cd "$(dirname "$0")"
[ -f T7Nav/Web/index.html ] || { echo "erst 'python3 prepare.py' ausführen"; exit 1; }
OWNER="$($GH api user --jq .login)"
if [ ! -d .git ]; then git init -q -b main; fi
printf "build/\nsimbuild/\nPayload/\n*.ipa\nT7Nav.xcodeproj/\n__pycache__/\nci-*.txt\nci-out/\n" > .gitignore
git add -A
git -c user.name="T7 Nav" -c user.email="t7nav@users.noreply.github.com" commit -q -m "T7 Nav iOS ($(date '+%Y-%m-%d %H:%M'))" || echo "(keine Änderungen)"
if ! $GH repo view "$OWNER/$REPO" >/dev/null 2>&1; then $GH repo create "$REPO" --public --description "T7 Nav – native iPhone/iPad-App (Build über GitHub Actions)"; fi
git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$OWNER/$REPO.git"
git -c credential.helper= -c "credential.helper=!$GH auth git-credential" push -q -u origin main
echo "Hochgeladen. Build läuft: https://github.com/$OWNER/$REPO/actions"
