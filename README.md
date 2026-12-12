# Finde mein Android – V003

Eigenständiges Projekt zur sicheren Verwaltung mehrerer eigener Android-Geräte über PC und Smartphone.

## Versionsstand

- **V001:** Responsive Web-Dashboard als Grundlage.
- **V002:** Erste native Android-Begleit-App mit lokal gespeicherter Gerätekennung und bewusst ausgelöster Standortberechtigungsabfrage.
- **V003:** Technische Pflegeversion mit aktualisiertem Service-Worker-Cache, PWA-Symbol, Android-App-Symbol, korrigierten Versionsangaben und Gradle-Startskripten.

V001 und V002 bleiben als getrennte Git-Branches erhalten. V003 baut auf dem Branch `v002-android-app` auf.

## Was V003 enthält

- Cache-Version `finde-mein-android-v003`.
- Netzwerk-vor-Cache-Strategie, damit neue Dateien bei bestehender Internetverbindung nicht dauerhaft von einem alten Cache verdeckt werden.
- PWA-Symbol unter `icons/app-icon.svg`.
- Android-Vektorsymbol unter `app/src/main/res/drawable/ic_launcher.xml`.
- Android-App-Version `0.3.0` (versionCode 3).
- Gradle-Version 8.9 als festgelegte Build-Basis sowie Startskripte für Windows und Unix.

## Gradle-Hinweis

Die Dateien `gradlew` und `gradlew.bat` sind leichte Startskripte: Sie laden Gradle 8.9 bei Bedarf in den lokalen Gradle-Benutzerordner und starten es anschließend. Sie ersetzen nicht das offizielle Wrapper-JAR. Android Studio kann das Projekt über die Gradle-Projektdateien öffnen; falls Android Studio ausdrücklich ein offizielles Wrapper-JAR verlangt, muss der offizielle Wrapper lokal mit Gradle 8.9 erzeugt werden.

Voraussetzungen: JDK 17 und Android SDK Platform 35. Android Gradle Plugin 8.7.3 ist auf Gradle 8.9 ausgelegt.

## Noch nicht enthalten

- Keine Verbindung zwischen Web-Dashboard und Android-App.
- Keine echte Standortmessung oder Standortübertragung.
- Keine Hintergrund-Ortung.
- Keine Kamera- oder Mikrofonsteuerung.
- Keine Fernsperre oder Fernlöschung.
- Keine Server-Anmeldung oder Geräte-Token.

Die Geräte im Dashboard sind weiterhin lokale Browser-Einträge. Die Gerätekennung in der Android-App ist **kein Geheimnis** und kein Authentifizierungsnachweis.

## Sicherheit und Datenschutz

Keine heimliche Überwachung. Standortzugriff wird nur nach einer bewussten Aktion in der App angefragt. Spätere Fernfunktionen müssen sichtbar, widerrufbar und durch sichere Geräte-Authentifizierung geschützt sein. Zugangsdaten und private Schlüssel gehören niemals in das öffentliche Frontend oder ins Git-Repository.

## Teststatus

V003 ist vorbereitet und in GitHub abgelegt. Ein erfolgreicher Android-Build oder ein APK-Test wird erst nach dem Öffnen und Bauen in Android Studio bestätigt.
