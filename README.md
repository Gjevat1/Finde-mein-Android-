# Finde mein Android – V004

Eigenständiges Projekt zur Verwaltung mehrerer eigener Android-Geräte über PC und Smartphone.

## Neu in V004

**Web-Dashboard**
- Service Worker lädt zuerst aus dem Netz (Updates sind sofort sichtbar), Cache-Name pro Version (`v004`).
- App-Icons (192, 512, maskable) und vollständiges Manifest – die Seite lässt sich als App installieren.
- Beim Hinzufügen eines Geräts kann die Gerätekennung aus der Android-App eingetragen werden (UUID wird geprüft, doppelte Kennungen werden abgelehnt).
- Liste exportieren und importieren (JSON), damit Einträge nicht verloren gehen.
- Fehlermeldung, wenn der Browser-Speicher nicht beschrieben werden kann.
- Entwicklungsplan um Dashboard-Anmeldung und Klingeln/Sperren/Fernlöschen ergänzt.

**Android-App (Java, Android Studio)**
- Button „Gerätekennung kopieren".
- Eigenes App-Icon.
- `gradle/wrapper/gradle-wrapper.properties` (Gradle 8.9) ergänzt.

## Noch nicht enthalten
Keine Verbindung zwischen App und Dashboard, keine Standortübertragung, keine Hintergrund-Ortung, keine Kamera-/Mikrofon-/Sperr-/Löschfunktion. Geräte im Dashboard sind lokale Einträge.

## Android-App öffnen
1. Projektordner mit `settings.gradle` in Android Studio öffnen (JDK 17, SDK Platform 35).
2. Gradle-Sync abwarten, Gerät oder Emulator wählen, Run.
3. In der App „Gerätekennung kopieren" und im Dashboard beim Gerät einfügen.

## Sicherheit
Die Gerätekennung ist kein Geheimnis und kein Authentifizierungsschlüssel. Für die echte Kopplung (nächster Schritt) kommt ein geheimes Token mit Serverprüfung. Keine heimliche Überwachung: Standort nur mit sichtbarer Freigabe.
