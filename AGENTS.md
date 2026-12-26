# GymLog — průvodce projektem

## Spolupráce s majitelem

- Komunikuj česky, jednoduše a bez zbytečného žargonu. Majitel není programátor.
- Bez výslovného souhlasu nic nenahrávej na GitHub ani nezveřejňuj na webu.
- Než označíš práci za hotovou, spusť `npm run build` a `npm test`. Uveď skutečný výsledek; pokud něco nelze ověřit, řekni to.
- Chraň existující data uživatelů. Změny ukládání musí zachovat kompatibilitu se starými daty.
- Při změnách vzhledu dbej především na iPhone, včetně výřezu displeje a spodní systémové lišty (safe area).
- Zástupný text typu „SEM NAPIŠ, CO CHCEŠ UDĚLAT“ není zadání nové funkce. Konkrétní změnu si nech upřesnit.

## Účel a technologie

GymLog je česká webová aplikace pro zapisování tréninků v posilovně, primárně na mobilu. Lze ji přidat na plochu iPhonu. Nemá backend ani databázi na serveru a nesynchronizuje data mezi zařízeními.

- React 19, TypeScript, Vite 8.
- `react-router-dom` 7: stránky přes `BrowserRouter`.
- Recharts 3: grafy pokroku.
- Vitest 4: testy; prostředí `node` v `vite.config.ts`.
- ESLint: `eslint.config.js`.
- Dle majitele: GitHub `DickObraz1/gymlog`, hlavní větev `main`, hosting Netlify.
- `README.md` zatím obsahuje obecnou šablonu Vite; konkrétní chování ověřuj v kódu.

## Spuštění a kontrola

- `npm run dev`: lokální vývojový server.
- `npm run build`: kontrola TypeScriptu (`tsc -b`) a sestavení do `dist/`.
- `npm test`: jednorázové spuštění testů (`vitest run`).
- `npm run lint`: kontrola pravidel kódu; používej při změnách zdrojového kódu.
- `npm run preview`: lokální náhled sestavené aplikace.

Při změnách logiky ověř relevantní scénáře; pro změny ukládání zejména načtení starých dat, zachování vlastních cviků a plánů, rozpracovaných i dokončených tréninků. Testy exportu samy neověřují vzhled ani celé uživatelské prostředí.

## Mapa kódu a stránek

- `src/main.tsx`: vstup aplikace, `StrictMode`, obalení v `UserProvider`.
- `src/App.tsx`: adresy stránek a kontroly vybraného uživatele/admina.
- `src/pages/LoginPage.tsx` (`/login`): výběr nebo vytvoření místního uživatele, bez hesla. Pět klepnutí na 💪 odhalí účet Admin; mezi klepnutími je časový limit 1,5 sekundy. Po výběru Admina se zpřístupní Správa.
- `src/pages/HomePage.tsx` (`/`): týdenní přehled odcvičených dní, vlastní trénink, obnovení rozpracovaných vlastních tréninků, nabídka plánů a poslední dokončení každého plánu.
- `src/pages/CustomWorkoutPage.tsx` (`/workout/new`): vlastní trénink s výběrem data (dnes i zpětně), výběr existujících i vytvoření nových cviků bez admina, nastavitelné cíle a místní návrh cviků. Režim „Jen zaznamenat den“ uloží dokončený záznam bez sérií. Datum má zkratky Dnes/Včera a kalendář; budoucí a neplatné dny odmítá formulář i tvorba záznamu. Odkaz na doplnění je také v historii.
- `src/components/ExerciseChooser.tsx`: vyhledávání a vytváření cviků.
- `src/pages/ActiveWorkoutPage.tsx` (`/workout/:workoutId` a `/workout/custom/:sessionId`): vytvoření nebo obnovení rozpracovaného tréninku, výběr cviků, zápis sérií, návod ke cviku, předchozí váhy, oslava osobního rekordu, dokončení nebo zahození tréninku.
- `src/pages/SessionSummaryPage.tsx` (`/session/:sessionId`): souhrn cviků, sérií, délky a objemu tréninku.
- `src/pages/HistoryPage.tsx` (`/history`): dokončené tréninky aktuálního uživatele podle data, rozbalení sérií, mazání s potvrzením a graf maximální váhy cviku od dvou záznamů.
- `src/pages/ProfilePage.tsx` (`/profile`): statistiky, CSV export, JSON záloha, přepnutí uživatele.
- `src/pages/AdminPage.tsx` (`/admin`): správa společného seznamu cviků a tréninkových plánů v tomto prohlížeči.
- `src/components/BottomNav.tsx`: spodní navigace; skrytá na přihlášení a shrnutí. Správa je viditelná jen adminovi.
- `src/components/Celebration.tsx`: oznámení osobního rekordu.
- `src/types/index.ts`: datové typy uživatelů, cviků, plánů, sérií a záznamů tréninku.
- `src/data/seed.ts`: výchozí admin, 20 cviků a tři plány A/B/C; aktuálně `DATA_VERSION = '2'`.
- `src/index.css`: hlavní styly a mobilní rozložení; `src/App.css` obsahuje jen odkazující komentář.

## Ukládání dat

`src/hooks/useStorage.ts` poskytuje `useLocalStorage`: při načtení čte JSON, při aktualizaci ukládá JSON. Každé použití má vlastní React stav; změny se automaticky nesynchronizují mezi instancemi hooku ani záložkami prohlížeče.

| Úložiště | Klíč | Obsah |
| --- | --- | --- |
| localStorage | `gymlog_users` | Uživatelé (`User[]`) |
| localStorage | `gymlog_exercises` | Katalog cviků (`Exercise[]`) |
| localStorage | `gymlog_workouts` | Tréninkové plány (`Workout[]`) |
| localStorage | `gymlog_sessions` | Rozpracované i dokončené tréninky všech uživatelů (`WorkoutSession[]`) |
| localStorage | `gymlog_data_version` | Verze výchozích dat jako text |
| sessionStorage | `gymlog_current_user` | Aktuálně vybraný uživatel |

- `src/context/UserContext.tsx` spravuje aktuálního uživatele; `src/context/user.ts` obsahuje kontext a `useCurrentUser.ts` ho zpřístupňuje. Přepnutí uživatele nemaže historii.
- `useUsers.ts` spravuje profily a zajišťuje přítomnost admina.
- `useWorkouts.ts` spravuje cviky a plány. Smazání cviku jej odebere i z plánů, ale nemaže jeho staré záznamy v historii.
- `useSessionHistory.ts` vytváří, aktualizuje, dokončuje a maže záznamy; počítá historii, rekordy a podklady grafů.
- `Workout` je plán. `WorkoutSession` je konkrétní trénink s `userId`, `workoutId`, datem, časy, příznakem `completed` a sériemi seskupenými podle `exerciseId`.
- Série obsahuje `reps` a `weight`. Objem je součet `reps × weight`; osobní rekord je nejvyšší váha z dokončených tréninků daného uživatele.
- Potvrzení cviku uloží jeho série do rozpracovaného tréninku. Rozepsané hodnoty před potvrzením jsou jen ve stavu komponenty. Obnovení tréninku vrací uložené cviky.
- Nové datum tréninku je vybraný místní kalendářní den (výchozí `localDate`); staré uložené datum se nemění. Časy začátku a konce zůstávají ISO řetězce.
- Vlastní trénink přidává volitelné `WorkoutSession.customWorkout` (kopie definice plánu), takže nepřepisuje A/B/C. `attendanceOnly: true` označuje dokončený den bez sérií a bez vymyšlené délky. Staré záznamy tato pole mít nemusí. Zpětný zápis má navíc volitelné `isRetrospective: true`; čas zápisu se pak nezobrazuje jako délka cvičení. U zpětného zápisu se nepředvyplňují dnešní váhy ani nezobrazují návrhy na zlepšení a oslavy rekordů. Návrhy cviků řadí historii podle dne cvičení, potom podle času zápisu.
- `src/lib/training.ts` obsahuje tvorbu záznamu, datum, rozlišení vlastního/původního plánu, validaci vah a sérií, návrhy cviků a postupného zvyšování výkonu. Používej `sessionWorkout` pro názvy vlastních tréninků v historii, shrnutí a exportu.
- Váhy se zadávají textovým polem s `inputMode="decimal"`, přijímají čárku i tečku a ukládají se jako čísla. Série bez opakování se nepovažuje za odcvičenou. Neplatné vyplněné série blokují potvrzení a zobrazí chybu.
- Návrhy běží místně, bez API nebo odesílání dat. Uživatel výslovně odložil Claude API. Návrh pro celé tělo preferuje známé cviky z dokončené historie aktuálního uživatele a lze ho upravit. Obecné zásady vycházejí z ACSM 2026: https://acsm.org/resistance-training-guidelines-update-2026/.

### Pravidla pro zachování dat

- Neměň názvy klíčů, existující ID ani strukturu uložených dat bez zpětně kompatibilního převodu. Neřeš aktualizaci plošným vymazáním úložiště nebo nahrazením dat výchozími hodnotami.
- Zachovej vazby mezi uživateli, plány, cviky a historií. Historie odkazuje na katalog podle ID, neukládá kopie názvů a návodů.
- `initData` v `useWorkouts.ts` není obecná migrace: volá se jako náhradní inicializace při chybějících/nečitelných datech. Při rozdílné verzi zapisuje výchozí data daného klíče a společný klíč verze. Pouhé zvýšení `DATA_VERSION` tedy nezajišťuje bezpečnou aktualizaci obou kolekcí.
- `useLocalStorage` při chybě čtení vrací výchozí hodnotu a chyby zápisu nyní potlačuje. Při práci na ukládání nesmí oprava přepsat uživatelská data bez možnosti obnovy.
- Místní výběr uživatele a skrytý admin nejsou serverové zabezpečení.

## Export

`src/lib/export.ts` sestavuje a stahuje soubory; `src/lib/export.test.ts` obsahuje testy CSV. `src/lib/training.test.ts` pokrývá desetinné váhy, validaci, starý formát dat, vlastní tréninky, export záznamu dne a návrhy.

- CSV z profilu obsahuje všechny záznamy aktuálního uživatele, včetně rozpracovaných. Každá série je jeden řádek, data jsou řazena vzestupně podle dne. Záznam samotného dne má vlastní řádek „Odcvičený den (bez sérií)“ s prázdnými sloupci sérií, opakování a vah. Vlastní plány jsou součástí záznamů v JSON záloze.
- Hlavička: `date,workout_name,exercise_name,set_number,reps,weight_kg`. Váhy mají desetinnou čárku, pole se podle potřeby uzavírají do uvozovek, stažený CSV soubor má UTF-8 BOM.
- JSON záloha obsahuje `users`, `workouts`, `exercises`, `sessions` všech místních uživatelů. Neobsahuje aktuální přihlášení ani klíč verze výchozích dat.
- Obnova/import zálohy zatím nemá uživatelské rozhraní.

## iPhone a nasazení

- Zachovej `viewport-fit=cover` a Apple metadata v `index.html`.
- `.app-shell` má maximální šířku 430 px a výšku `100dvh`; obsah se posouvá uvnitř `.page-content`.
- Safe area je řešena přes `env(safe-area-inset-top)` a `env(safe-area-inset-bottom)` ve stylech i přímo ve stránkách. Kontroluj spodní navigaci, pevná tlačítka a dialogy i v režimu spuštění z plochy.
- Některé stránky nyní přepisují horní odsazení pevnou hodnotou přes inline `paddingTop`. Nepředpokládej, že samotná úprava `.page-content` vyřeší všechny obrazovky.
- `public/manifest.json` nastavuje režim `standalone`. Odkazuje na `icon-192.png` a `icon-512.png`, které při převzetí nejsou v `public/`. V kódu není service worker; negarantuj plné spuštění offline.
- `public/_redirects` musí zachovat pravidlo `/* /index.html 200`, aby na Netlify fungovalo přímé otevření podstránek.
- Odkaz „Trénink“ ve spodní navigaci vede na `/workout`, pro který není samostatná stránka; nyní se přes záchytnou cestu přesměruje domů.

Tyto poznámky zachycují stav při převzetí. Při změně chování aktualizuj také tento soubor.
