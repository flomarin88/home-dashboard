import { HashRouter, Routes, Route } from "react-router-dom";
import { HakitProvider, isConfigured } from "./hakit";
import { TopBar } from "./ui/TopBar";
import { TopBarSlots } from "./ui/TopBarSlots";
import { UndoToast } from "./ui/UndoToast";
import { BinTile } from "./widgets/BinTile";
import { TopBarWeather } from "./widgets/TopBarWeather";
import { TurtleTile } from "./widgets/TurtleTile";
import { ElectricityTile } from "./widgets/ElectricityTile";
import { AgendaTile } from "./widgets/AgendaTile";
import { Skeleton } from "./ui/Skeleton";
import { Home } from "./pages/Home";
import { HOME_COLUMNS } from "./pages/home-columns";
import { RoomDetail } from "./pages/RoomDetail";
import { VacuumDetail } from "./pages/VacuumDetail";
import { WeatherDetail } from "./pages/WeatherDetail";
import { ClimateDetail } from "./pages/ClimateDetail";
import { CoursesDetail } from "./pages/CoursesDetail";
import { ElectricityDetail } from "./pages/ElectricityDetail";
import { AgendaDetail } from "./pages/AgendaDetail";
import { CamerasDetail } from "./pages/CamerasDetail";
import { TeslaDetail } from "./pages/TeslaDetail";

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/room/:roomId" element={<RoomDetail />} />
      <Route path="/aspirateur" element={<VacuumDetail />} />
      <Route path="/climatisation" element={<ClimateDetail />} />
      <Route path="/meteo" element={<WeatherDetail />} />
      <Route path="/courses" element={<CoursesDetail />} />
      <Route path="/electricite" element={<ElectricityDetail />} />
      <Route path="/agenda" element={<AgendaDetail />} />
      <Route path="/cameras" element={<CamerasDetail />} />
      <Route path="/tesla" element={<TeslaDetail />} />
    </Routes>
  );
}

/**
 * Shown by `HakitProvider` while HA is connecting (data zones only). It mirrors
 * the home's domain columns (`HomeByDomain`: Ambiance card with the A/C tile +
 * 4 room rows, Maison card with a 2×2 tile grid) with skeletons, so
 * connecting→connected has no layout jump. Heights are the real ones measured
 * in WebKit on 2026-11-27 (A/C 162, room row 64; vacuum/groceries row 143,
 * light 196, watering 56) — approximate by nature, the fonts differ on the iPad.
 * Being outside the provider, it uses no HA hooks. Never blank (NFR4/AD-6).
 */
function ConnectingZones() {
  return (
    <div
      className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-grid-gap ${HOME_COLUMNS[2]}`}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-tile-gap rounded-lg border border-card-border bg-card-fill p-4 shadow-card backdrop-blur-glass">
        <Skeleton className="mb-[2px] h-[18px] w-24" />
        <Skeleton className="h-[162px] w-full rounded-md" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-md" />
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-tile-gap rounded-lg border border-card-border bg-card-fill p-4 shadow-card backdrop-blur-glass">
        <Skeleton className="mb-[2px] h-[18px] w-24" />
        <div className="grid grid-cols-2 items-start gap-tile-gap">
          <Skeleton className="h-[143px] w-full rounded-md" />
          <Skeleton className="h-[143px] w-full rounded-md" />
          <Skeleton className="h-[196px] w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
        </div>
      </div>
    </div>
  );
}

/**
 * KioskShell — the persistent kiosk chrome. The ground + `TopBar` (which runs
 * the Clock interval) live ABOVE the HA connection gate; only the data zones
 * (`children`) sit inside `HakitProvider`.
 *
 * Why (TD-1 fix): `HassConnect` renders its `loading` fallback until
 * authenticated and swaps back to it on every disconnect, remounting its
 * children — which used to reset the Clock and any component state. Keeping the
 * chrome outside the gate means a (re)connect only remounts the data zones (they
 * already degrade gracefully via `useEntityValue`), never the shell or Clock.
 *
 * Not configured (no HA URL) → render the zones with NO provider (Home gates its
 * HA widgets off internally); the shell still shows, never blank (AD-6/NFR4).
 */
function KioskShell() {
  return (
    // Content shell — transparent; the ground gradient is on `html` (index.css)
    // so it also paints the ~20px bottom strip that page content can't reach on
    // the iPad's 1024×748 PWA viewport (the `100vh`=768 area below 748 is
    // off-screen, so sizing the shell there just hides content — the SHA tag
    // vanished). `fixed` + explicit offsets = the 748 visible viewport; content
    // is designed to fit it. See memory: target-device-and-layout.
    <main className="fixed top-0 right-0 bottom-0 left-0 flex items-center justify-center overflow-hidden">
      {/* Width-capped stage (max 1024px, centered) so it isn't oversized on a
          desktop window; transparent (ground is on `html`). `overflow-hidden`
          keeps the NEVER-scroll invariant. */}
      <div className="relative flex h-full w-full max-w-[1024px] flex-col gap-grid-gap overflow-hidden p-6 text-text">
        <TopBar />
        {isConfigured ? (
          <HakitProvider loading={<ConnectingZones />}>
            <AppRoutes />
            {/* HA-backed top-bar widgets — they need HA, so (unlike TopBar/Clock,
              which stay above the connection gate, TD-1) they live UNDER the
              provider. TopBarSlots (TD-4) is the composition layer that flows
              them instead of each tile hand-placing itself; new tiles just get
              added as children. */}
            <TopBarSlots>
              <TopBarWeather />
              <ElectricityTile />
              <TurtleTile />
              <BinTile />
              {/* 5th chip in the bar since watering moved to the home « Maison »
                  card (SCP 2026-11-27, Story 13.1). Widest of the family:
                  device-proof at 1024×748 on a day a bin is due
                  (deferred-work.md:21). */}
              <AgendaTile />
            </TopBarSlots>
          </HakitProvider>
        ) : (
          <AppRoutes />
        )}

        {/* Undo safety-net toast (NFR6) — chrome, above the connection gate so it
          persists across (re)connect; the undo closure (built under the provider)
          is what reaches HA. */}
        <UndoToast />
      </div>
    </main>
  );
}

// HashRouter (not BrowserRouter): under HA's `/local/` static hosting the app is
// entered at `…/index.html` (the bare directory 403s — HA serves no directory
// index), and reloads/PWA-relaunch must hit a real 200 file. Hash routing keeps
// the file path pinned to `index.html` and carries the route in the fragment
// (`…/index.html#/meteo`), so entry, reload and relaunch always match a route
// and never 403. No basename needed — the subpath lives before the `#`.
function App() {
  return (
    <HashRouter>
      <KioskShell />
    </HashRouter>
  );
}

export default App;
