# RAM Client 0.1

Launcher Minecraft Java dla Windows 11. Wersje: 1.8.9, 1.12.2 (Legacy Fabric), 1.17.1 i od 1.18 w górę (Fabric). Wczesna wersja, nieprzetestowana z prawdziwą grą.

## Instalator i strona
1. Publiczne repozytorium `siurak-client` na GitHub, wgraj całą zawartość tego folderu (także `.github`).
2. Actions -> build -> Run workflow. Instalator pojawi się w Releases.
3. Settings -> Pages -> Deploy from a branch -> `main`, folder `/docs`.
4. Strona: `https://TWOJ-LOGIN.github.io/siurak-client/`

Lokalnie (Node 22+): `npm install`, `npm start`, `npm run dist`.

## Logowanie Microsoft (wymagane do gry)
1. https://portal.azure.com -> App registrations -> New registration,
   typ kont: "Personal Microsoft accounts only".
2. Authentication -> włącz "Allow public client flows".
3. Skopiuj "Application (client) ID" do `msClientId` w `config.json`.
4. Poproś o dostęp do Minecraft API: https://aka.ms/mce-reviewappid
   Bez akceptacji logowanie zakończy się błędem 403.

Nie używaj cudzego client ID.

## Mody
Lista w `mods.json` (nazwy z Modrinth). Nie była sprawdzona pod 26.3: launcher przy starcie
pomija mody bez wersji na 26.3 lub z zadeklarowanym konfliktem i pokazuje które.
Niezadeklarowane konflikty nadal mogą się zdarzyć.
Freelook bywa zabroniony na serwerach - sprawdź regulamin.

Na 1.8.9 i 1.12.2 lista to tylko podstawy (`mods-legacy.json`, niesprawdzone). Własne pliki .jar
można wrzucać do `%APPDATA%\.ramclient\instances\<wersja>\mods`.

## Mod w grze (tylko 26.3, NIESKOMPILOWANY)
Kod w `mod/`. Buduje go GitHub Actions i dołącza do instalatora. Jeśli krok "Mod Siurak" w logu ma błąd,
instalator powstanie BEZ moda.
Klawisze (zmienisz w Sterowaniu): prawy Shift - opcje clienta, C - zoom, lewy Alt (trzymaj) - freelook.
ESC otwiera menu RAM Client. Freelook ma niesprawdzone punkty zaczepienia i może nie działać.
Brak: saturacji kolorów, znaczników waypointów w świecie (są na HUD).
Custom Tab pokazuje nicki i ping; nie pokazuje głów, rang ani wyników ze scoreboardu.

## Import
Zakładka Import kopiuje do wybranej wersji mody Fabric (pasujące wg `fabric.mod.json`), paczki, shadery,
konfiguracje, ustawienia, serwery i zrzuty. Źródła nie są zmieniane. Lokalizacje innych clientów są
typowe i nietestowane; zawsze można wskazać folder ręcznie. Kont i haseł launcher nie kopiuje.

## Gra bez logowania + konto w grze
W lewym dolnym rogu wpisz nick i kliknij "Graj bez logowania", potem GRAJ. Gra startuje offline,
a na konto logujesz się w grze modem In-Game Account Switcher (lista "Konto w grze"; logowanie
przez jego własną, zatwierdzoną aplikację). Offline nie wejdziesz na serwery z weryfikacją konta,
dopóki się w grze nie zalogujesz. Mod musi mieć wersję na wybraną wersję gry.

## Menu na prawym Shifcie na starszych wersjach
Katalog `menu-mods/` zawiera osobny, maly mod dla kazdej rodziny wersji 1.17.1-1.21.11 (FPS, ping, koordynaty, Armor status, przelaczniki).
GitHub Actions buduje je w zadaniu `menu` (kazda wersja osobno) i dolacza do instalatora jako `bundled/ram-menu-<wersja>.jar`.
Jesli ktoras wersja sie nie zbuduje, launcher po prostu nie doda jej menu. Pelne menu (freelook, widok reki, waypointy, Custom Tab) jest tylko na 26.3.

## Edytor HUD (prawy Shift)
Prawy Shift otwiera edytor w stylu starego Feathera: przeciagnij element myszka, uchwyt w prawym dolnym rogu zmienia rozmiar,
klawisze + i - skaluja element pod kursorem. Na dole: przelaczniki elementow, "Resetuj uklad" i "Gotowe".
Na 26.3 dodatkowo przyciski "Opcje clienta" i "Waypointy". Polozenie i skala zapisuja sie w pliku konfiguracji.
