# Android-Begleit-App – Startanleitung

Diese Anleitung gilt ab V003. Das Android-Projekt liegt im Ordner `app`.

## Voraussetzungen

- Android Studio
- JDK 17
- Android SDK Platform 35
- Gradle 8.9

## Projekt öffnen

1. Den Branch `v003-technische-verbesserungen` herunterladen.
2. ZIP-Datei entpacken.
3. In Android Studio **Open** wählen.
4. Den entpackten Projektordner auswählen, in dem `settings.gradle` liegt.
5. Die Gradle-Synchronisierung abwarten.

Unter Windows kann ein Build im Projektordner über `gradlew.bat assembleDebug` gestartet werden. Das Startskript lädt Gradle 8.9 bei Bedarf herunter. Unter macOS/Linux: `sh gradlew assembleDebug`.

Wenn Android Studio ein offizielles Gradle-Wrapper-JAR verlangt, im Terminal des Projektordners mit einer installierten Gradle-Version 8.9 den Befehl `gradle wrapper --gradle-version 8.9` ausführen und die erzeugten Wrapper-Dateien übernehmen.

## V003-Funktionsumfang

- Dauerhaft lokal gespeicherte Gerätekennung.
- Standortberechtigung wird erst nach Tastendruck angefragt.
- Anzeige, ob genauer oder ungefährer Standort freigegeben wurde.
- Eigenes App-Symbol.

Noch keine Geräteverbindung, Standortmessung, Standortübertragung oder Fernsteuerung.
