# CappyDiagram

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [CappyDiagram na CappySoft.pl](https://cappysoft.pl/2026/12/18/cappydiagram/)

Projektant diagramów z kapibarą: **bazy danych (E/R)**, **UML**, **schematy blokowe** i **sieci komputerowe** w jednym programie. Działa w przeglądarce, bez instalacji i bez internetu, po polsku i po angielsku. Ma tryb jasny i ciemny.

Jeden projekt (plik **`.CappyDiagram`**) może mieć wiele stron, a każda strona może korzystać z innego modułu. Na przykład w jednym pliku mogą być model bazy, diagram klas i algorytm.

## Moduły

### 🗃️ Diagram E/R
- Tabele z kolumnami: klucz główny 🔑, klucz obcy 🔗, NOT NULL, UNIQUE, AUTO_INCREMENT. Kolumny można przestawiać.
- **Związek tworzysz, przeciągając niebieską strzałkę z tabeli na tabelę.** Klucz obcy dodaje się sam po stronie „wiele”. Pasek przy linii pozwala od razu wybrać 1 : 1, 1 : N albo N : M.
- Liczebności (kurza stopka) widać przy końcach linii po najechaniu, albo zawsze, jeśli włączysz tę opcję. Dymek opisuje związek słowami, np. „jeden autor ↔ zero lub wiele książek”.
- Linie dochodzą do konkretnych kolumn (PK ↔ FK), a kilka związków między tymi samymi tabelami się rozsuwa.
- Notacja Chena jako podgląd.
- **SQL** w czterech dialektach: MySQL / MariaDB, PostgreSQL, SQLite, SQL Server. Przy związku N:M powstaje tabela pośrednicząca, można też ustawić ON DELETE.
- Import z `CREATE TABLE` (także `ALTER TABLE … FOREIGN KEY`) oraz z **DBML**. Eksport do DBML.

### 🧩 UML
- **Klasy i obiekty:** klasa, klasa abstrakcyjna, interfejs, wyliczenie, obiekt, pakiet. Atrybuty i metody piszesz zwykłymi liniami, np. `- wiek: int`, `+ suma(a: int, b: int): int`. Działają `{static}` i `{abstract}`.
- **Przypadki użycia:** aktor, przypadek użycia, granica systemu, «include» i «extend».
- **Sekwencja:**
  - linie życia (także aktor);
  - aktywacje;
  - fragmenty alt, opt, loop i par;
  - komunikaty synchroniczne, asynchroniczne, odpowiedzi i «create». Komunikat przesuwasz myszą w górę i w dół.
- **Aktywność i stany:**
  - początek i koniec;
  - akcja, decyzja, rozwidlenie i złączenie;
  - sygnały i tory (swimlane);
  - stany: zwykły, złożony i wybór.
- **Komponenty i wdrożenie:** komponent, interfejs („lizak”), węzeł, artefakt, baza danych.
- **Relacje:** asocjacja (także skierowana) z krotnościami, dziedziczenie, realizacja, zależność, agregacja, kompozycja. Po połączeniu dwóch klas pojawia się pasek wyboru rodzaju relacji.
- **Kod klas** w 6 językach: C#, Java, Python, C++, TypeScript, PHP.
- **Wymiana z innymi programami:** XMI 2.5 (StarUML, Enterprise Architect, Papyrus), PlantUML i Mermaid.

### 🔀 Schemat blokowy
- **Klocki:** START/STOP, operacja, decyzja, wejście/wyjście, podprogram, przygotowanie (pętla „dla”), łącznik, komentarz.
- **Szybkie dodawanie:** kliknięcie strzałki przy bloku dodaje następny blok, od razu połączony. Wyjścia decyzji podpisują się same: TAK / NIE.
- **✅ Sprawdź:** wykrywa brak STOP, decyzję bez dwóch wyjść, nieosiągalne bloki i błędy w wyrażeniach.
- **▶️ Uruchom:** wykonuje algorytm krok po kroku, podświetla bieżący blok, pokazuje zmienne i ekran wyjścia oraz pyta o dane.
  - Przypisania: `s ← s + i`, `x := 5`, `i++`.
  - Warunki: `x mod 2 = 0`, `a ≠ b`, `i ≤ n i s < 100`.
  - Tablice: `t[i] ← 0`.
  - Wejście i wyjście: `Wczytaj a, b`, `Wypisz "Suma:", s`.
- **⌨️ Kod:** pseudokod (styl CKE), Python, C++, C#, Java, JavaScript. Decyzje stają się if/else, a pętle while lub do…while. Test sprawdza, że wygenerowane programy naprawdę działają.

### 🌐 Sieci komputerowe
- **Urządzenia:** router, przełącznik, punkt dostępowy, zapora, modem/ONT, koncentrator, Internet, komputer, laptop, serwer, drukarka, smartfon.
- **Połączenia:** kabel miedziany, światłowód, Wi-Fi, łącze szeregowe/WAN, kabel krosowany. Porty przydzielają się automatycznie, np. Gi0/1 ↔ Fa0/3.
- **Opis urządzeń:** interfejsy z adresami IP i prefiksem, brama, DNS, VLAN. Pod każdym urządzeniem (albo obok niego) jest **rozwijana ramka z adresami**.
- **📋 Adresacja:** wykrywa konflikty adresów, adres sieci lub rozgłoszeniowy przypisany hostowi, bramę spoza sieci, różne sieci w jednym segmencie i brak bramy. Tworzy tabelę adresacji (CSV dla Excela, Markdown).
- **🧮 Kalkulator podsieci:** adres sieci, maska, adres rozgłoszeniowy, zakres hostów, klasa, zapis binarny.

## Wspólne możliwości
- Paleta z wyszukiwarką. Kształt dodajesz przeciągnięciem albo kliknięciem. Jest też zestaw kształtów ogólnych: tekst, figury, chmura, dokument, notatka, ramka/grupa, obraz.
- Łączenie przez niebieskie strzałki przy kształcie:
  - przeciągnięcie na inny kształt łączy oba;
  - upuszczenie w pustym miejscu otwiera menu nowego kształtu;
  - kliknięcie dodaje następny kształt.
- **Linie:** łamane z automatycznym omijaniem, proste albo łuki, etykiety, napisy przy końcach. Zakończenia (strzałki, romby, trójkąty, kurza stopka) możesz zmienić.
- **Edycja:** tekst edytujesz w miejscu (dwuklik albo F2). Do tego cofnij/ponów, kopiuj/wklej/duplikuj, zaznaczanie obszarem i wielu elementów, blokowanie położenia, kolejność warstw.
- **Układanie:** przyciąganie do siatki i prowadnice wyrównania, wyrównywanie i rozkładanie, automatyczne układanie (z góry na dół lub od lewej).
- **Widok:** powiększanie, przewijanie, minimapa, strony (karty u dołu), szablony na start.
- **Wklejanie (Ctrl+V):** obrazu ze schowka albo tekstu Mermaid / PlantUML / `CREATE TABLE` / DBML / DOT / XML draw.io. Wklejony tekst od razu staje się diagramem.
- **Autozapis** w przeglądarce i lista ostatnich projektów.

## Zapis, eksport, import i druk

| | Formaty |
|---|---|
| Projekt | **`.CappyDiagram`** (JSON, wszystkie strony) |
| Obrazy | PNG (1×–4×, przezroczyste tło), JPG, WebP, BMP, SVG |
| Dokumenty | PDF (A4/A3/Letter, orientacja, wiele stron, opcjonalnie czarno-biały do druku), Word **DOCX**, PowerPoint **PPTX**, interaktywna strona **HTML**, Markdown z blokami Mermaid |
| Inne programy | **draw.io / diagrams.net**, **Visio VSDX** (podstawowy), GraphML (yEd), DOT (Graphviz), Mermaid, PlantUML |
| Moduły | SQL ×4, DBML · kod klas ×6, XMI · program ×6 · tabela adresacji CSV/Markdown |
| **Import** | `.CappyDiagram`, draw.io (także skompresowany), VSDX, Mermaid (flowchart, classDiagram, sequenceDiagram, erDiagram, również z plików `.md`), PlantUML, SQL, DBML, XMI, GraphML, DOT, obrazy |
| **Druk** | przycisk 🖨️ / Ctrl+P: bieżąca strona lub wszystkie, A4/A3/Letter, orientacja, dopasowanie, tytuł; tryb **🖤 oszczędzanie tuszu** (czarne linie i teksty, białe wypełnienia, nagłówki w białych ramkach, bez cieni – widoczny od razu w podglądzie) |

## Uruchomienie

Wystarczy otworzyć `index.html` albo jednoplikową wersję `dist/CappyDiagram.html`. Można też uruchomić dowolny serwer HTTP:

```bash
python3 -m http.server 8000   # http://localhost:8000
node tools/bundle.js          # dist/CappyDiagram.html + dist/kapidiagram-embed.js
python3 tools/test.py         # testy w Chromium (Playwright); opcjonalnie LibreOffice
node tools/safe-test.js       # spreparowane pliki, importy, pamięć i adres niczego nie uruchamiają (bez bibliotek, Chrome lub Edge)
```

## Osadzanie w innych programach

`dist/kapidiagram-embed.js` zawiera całą aplikację jako tekst (`window.KAPIDIAGRAM_HTML`). Program osadzający podaje parametry w `window.KD_PARAMS`, np. `{ embed: '1', module: 'er', lang: 'pl', spec }`. Z tego korzysta projektant E/R w **CappyPasta - Bazy Danych**.

## Skróty

| Skrót | Działanie |
|---|---|
| Ctrl+S / Ctrl+O / Ctrl+E / Ctrl+P | zapisz / otwórz / eksportuj / drukuj |
| Ctrl+Z / Ctrl+Y | cofnij / ponów |
| Ctrl+C / X / V / D | kopiuj / wytnij / wklej / duplikuj |
| Del, F2 / Enter | usuń, edytuj tekst |
| strzałki (Shift) | przesuń o 1 px (10 px) |
| Ctrl + kółko, Spacja + przeciągnij | powiększenie, przesuwanie widoku |
| Ctrl+0, G, M, H | dopasuj widok, siatka, minimapa, rączka |
| Alt / Shift przy przeciąganiu | bez przyciągania / zachowaj proporcje |

## Struktura

- `js/kapi-office.js`: wspólny moduł CappyOffice (DOCX, PDF, PPTX, XLSX, ZIP, BMP, druk); nie zmieniać w aplikacji
- `js/util.js`: tekst, geometria
- `js/model.js`: projekt, strony, historia zmian
- `js/render.js`: rysowanie kształtów, prowadzenie linii, zakończenia, SVG strony
- `js/editor.js`: płótno, myszka, klawiatura, schowek
- `js/ui.js`: menu, paleta, inspektor, okna
- `js/io.js`: wszystkie eksporty i importy (Word, PDF, PowerPoint przez CappyOffice), druk
- `js/app.js`: start, zapis i odczyt, autozapis
- `js/layout.js`: automatyczne układanie
- `js/expr.js`: język wyrażeń schematów (interpreter i tłumaczenie na języki programowania)
- `js/shapes-gen.js`, `js/mod-er.js`, `js/mod-uml.js`, `js/mod-flow.js`, `js/mod-net.js`: moduły

## Program na Windows, macOS i Linux

Gotowe wersje, które działają bez internetu i przeglądarki, są w [wydaniach](https://github.com/thecappiestsoft/CappyDiagram/releases/latest). Nie mają płatnego podpisu, więc przy pierwszym uruchomieniu system pokaże ostrzeżenie.

Buduje je GitHub Actions z folderu [`desktop/`](desktop): podnieś wersję w `desktop/package.json`, scal zmianę i dodaj tag z tym samym numerem, np. `v1.0.1`. Paczki trafią do szkicu wydania.

## Licencja

MIT – zobacz [LICENSE](LICENSE). © 2026 CappySoft.pl

## Dostępność

Stan dostępności (WCAG 2.2 AA) opisuje [DOSTEPNOSC.md](DOSTEPNOSC.md).
