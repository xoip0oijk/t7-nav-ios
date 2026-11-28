# T7 Nav – iPhone/iPad-App (nativ)

Native Hülle um dieselbe Oberfläche wie die Android-App und die Web-App.
Nativ: GPS auch im Hintergrund, Kartenkachel-Speicher, OBD über Bluetooth LE, Sprachansagen (Musik wird leiser),
Sturzerkennung (CoreMotion), Abbiegeansagen bei gesperrtem Bildschirm, Teilen.

## Bauen
Wird bei jedem Hochladen automatisch von GitHub Actions gebaut (kostenlose Mac-Rechner).
Ergebnis: **Releases → `T7Nav.ipa`** (unsigniert) und Simulator-Bildschirmfotos unter **Actions → Artifacts**.

Lokal vorbereiten und hochladen:

    python3 prepare.py   # Oberfläche bündeln, iOS-Brücke + App-Symbol
    bash publish.sh      # nach GitHub, dort wird gebaut

## Kostenlos aufs eigene iPhone/iPad (AltStore oder SideStore)
Mit kostenloser Apple-ID läuft eine selbst gebaute App 7 Tage – AltStore/SideStore verlängert automatisch.

**AltStore (mit Mac im selben WLAN):**
1. Auf dem Mac AltServer installieren: https://altstore.io → „AltServer für macOS“.
2. iPhone per Kabel anschließen, im Menü von AltServer „Install AltStore → (dein iPhone)“, mit deiner Apple-ID anmelden.
3. Auf dem iPhone: Einstellungen → Allgemein → VPN & Geräteverwaltung → deiner Apple-ID vertrauen.
   Ab iOS 16 zusätzlich: Einstellungen → Datenschutz & Sicherheit → Entwicklermodus einschalten.
4. `T7Nav.ipa` aus den GitHub-Releases auf dem iPhone laden (Safari) → Teilen → AltStore, oder in AltStore „+“.
5. Verlängern: passiert automatisch, wenn iPhone und Mac (AltServer läuft) im selben WLAN sind.

**SideStore (verlängert ohne Mac, nach einmaliger Einrichtung):** Anleitung auf https://sidestore.io

Grenzen der kostenlosen Apple-ID: höchstens 3 selbst signierte Apps je Gerät, Verlängerung alle 7 Tage.
