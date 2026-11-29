import type { SceneRef } from "../entities";
import { SceneGlyph } from "../ui/SectionIcons";
import { useScene, type ScenePhase } from "./useScene";

const PHASE_TEXT: Record<ScenePhase, string | null> = {
  idle: null,
  sending: "Lancement…",
  done: "Lancée",
  failed: "Échec",
};

/**
 * SceneButton (Story 13.3, AC 4, 11) — one tap launches a scene or a script
 * (`useScene`). 76px target, line icon + natural-language name (UX-DR36,
 * UX-DR15); the phase is written in words under the name (« Lancement… »,
 * « Lancée », « Échec », « Indisponible »), never colour alone (UX-DR14). A
 * double tap while sending is ignored by the hook.
 *
 * VoiceOver: the button's name is « Lancer la scène Bonne nuit » (+ its phase),
 * and the outcome is announced through a `role="status"` that is present from
 * the first render (a live region added later is not read, lesson of 12.4).
 * `description` also shows the scene's sentence (the `/automatisations` page);
 * a phase in words REPLACES it while shown, so the button keeps its height
 * and the list never jumps (13.3, measured in WebKit).
 */
export function SceneButton({
  scene,
  description = false,
}: {
  scene: SceneRef;
  description?: boolean;
}) {
  const { phase, unavailable, run } = useScene(scene);
  const status = unavailable ? "Indisponible" : PHASE_TEXT[phase];
  return (
    <div className="relative min-w-0 shrink-0">
      <button
        type="button"
        onClick={run}
        disabled={unavailable}
        aria-label={`Lancer la scène ${scene.label}${status ? `, ${status.toLowerCase()}` : ""}`}
        className={`flex min-h-[76px] w-full items-center gap-2.5 rounded-lg border px-3.5 py-2 text-left text-text disabled:opacity-40 ${
          phase === "done"
            ? "border-security-ok/50 bg-security-ok/10"
            : "border-card-border bg-card-fill"
        }`}
      >
        <span className="shrink-0 text-text-muted">
          <SceneGlyph icon={scene.icon} />
        </span>
        <span aria-hidden className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-title leading-tight font-bold">
            {scene.label}
          </span>
          {description && !status ? (
            <span className="text-meta text-text-muted">
              {scene.description}
            </span>
          ) : null}
          {status ? (
            <span
              className={`text-meta font-semibold ${phase === "failed" ? "text-security-alert" : phase === "done" ? "text-security-ok" : "text-text-muted"}`}
            >
              {status}
            </span>
          ) : null}
        </span>
      </button>
      <span role="status" className="sr-only">
        {status && !unavailable ? `${scene.label} : ${status}` : ""}
      </span>
    </div>
  );
}
