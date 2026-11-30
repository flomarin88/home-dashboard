import type { Floor, RoomId } from "./rooms";

/**
 * The entity mapping — the single integration contract (AD-7). Each entry ties
 * one HA `entity_id` to a room + domain + service. `service` is null for
 * read-only entities (sensors). Feature stories (lights, shutters, climate, …)
 * append their controllable entities to ENTITIES here — this file stays the
 * only place `entity_id`s live.
 *
 * This is static config, not entity state (AD-3): it says WHICH entity; widgets
 * read the live state via `@hakit` hooks. Consumers cast `entityId` to
 * `@hakit`'s `EntityName` at the `useEntity` boundary.
 */
export type Measure = "temperature" | "co2" | "humidity" | "noise";

export type EntityDomain =
  "sensor" | "light" | "cover" | "climate" | "vacuum" | "alarm_control_panel";

export interface EntityEntry {
  /** Real HA entity_id — the integration contract. */
  readonly entityId: string;
  readonly room: RoomId;
  readonly domain: EntityDomain;
  /** HA service for control (e.g. 'light.toggle'); null for read-only. */
  readonly service: string | null;
  /** Display label override for a device NOT tied to a canonical sensor room
   *  (e.g. a light in the Bureau); falls back to `getRoom(room).label`. */
  readonly label?: string;
  /** Set for sensor entities. */
  readonly measure?: Measure;
  /** True while `entityId` is a placeholder awaiting Florian's real HA id. */
  readonly placeholder?: boolean;
  /** Vacuum-only: battery is a SEPARATE sensor entity (HA removed `battery_level`
   *  from vacuum entities), read for display. */
  readonly batteryEntityId?: string;
  /** Vacuum-only: "Lancer" runs a routine via a `button` entity (e.g. the
   *  "Quotidien" program), not `vacuum.start`. */
  readonly startButtonEntityId?: string;
  /** Climate-only: ambient temperature can live on a SEPARATE sensor when the
   *  cloud integration leaves `current_temperature` null (like vacuum battery),
   *  read for display as a fallback. */
  readonly ambientEntityId?: string;
  /** Light-only (Story 13.4): the floor its card sits on in `/lumieres`. Not
   *  derived from `room`: the 4 canonical rooms do not include the Bureau, the
   *  kitchen or the dining room, and extending `RoomId` would hand rooms
   *  without sensors to everything that iterates over rooms. Required for
   *  every light (mapping.test.ts). */
  readonly floor?: Floor;
  /** Light-only (Story 13.4): a kid's room — 56px controls (NFR2). */
  readonly kid?: boolean;
}

/** Well-formed HA entity_id: `<domain>.<object_id>`. */
const ENTITY_ID_RE = /^[a-z_]+\.[a-z0-9_]+$/;

/**
 * Well-formed EXTERNAL statistic id: `<source>:<object_id>` (HA recorder, e.g.
 * `linky:24305788525104`). Deliberately a different rule from `ENTITY_ID_RE`:
 * a colon in an entity_id is a typo, a dot in a statistic id is a sensor's
 * statistic — the two must never validate each other (Story 9.4).
 */
const STATISTIC_ID_RE = /^[a-z0-9_]+:[a-z0-9_]+$/;

/**
 * Netatmo sensors — 4 rooms × { temperature, CO₂, humidity } (Story 1.5).
 * Real HA entity_ids (Florian's HA, 2026-07-14).
 *
 * NOTE: the Salon uses the main Netatmo indoor station (`sensor.interieur_*`) —
 * the only module not room-named (confirmed in the Salon by Florian). The other
 * rooms use their named thermometer modules (`interieur_thermometre_<room>_*`).
 * CO₂ = `dioxyde_de_carbone`, humidity = `humidite`.
 */
const SENSORS: readonly EntityEntry[] = [
  // Salon — main indoor station
  {
    entityId: "sensor.interieur_temperature",
    room: "salon",
    domain: "sensor",
    service: null,
    measure: "temperature",
  },
  {
    entityId: "sensor.interieur_dioxyde_de_carbone",
    room: "salon",
    domain: "sensor",
    service: null,
    measure: "co2",
  },
  {
    entityId: "sensor.interieur_humidite",
    room: "salon",
    domain: "sensor",
    service: null,
    measure: "humidity",
  },
  {
    entityId: "sensor.interieur_noise",
    room: "salon",
    domain: "sensor",
    service: null,
    measure: "noise",
  },
  // Chambre Parents
  {
    entityId: "sensor.interieur_thermometre_parents_temperature",
    room: "chambre_parents",
    domain: "sensor",
    service: null,
    measure: "temperature",
  },
  {
    entityId: "sensor.interieur_thermometre_parents_dioxyde_de_carbone",
    room: "chambre_parents",
    domain: "sensor",
    service: null,
    measure: "co2",
  },
  {
    entityId: "sensor.interieur_thermometre_parents_humidite",
    room: "chambre_parents",
    domain: "sensor",
    service: null,
    measure: "humidity",
  },
  // Nathan
  {
    entityId: "sensor.interieur_thermometre_nathan_temperature",
    room: "nathan",
    domain: "sensor",
    service: null,
    measure: "temperature",
  },
  {
    entityId: "sensor.interieur_thermometre_nathan_dioxyde_de_carbone",
    room: "nathan",
    domain: "sensor",
    service: null,
    measure: "co2",
  },
  {
    entityId: "sensor.interieur_thermometre_nathan_humidite",
    room: "nathan",
    domain: "sensor",
    service: null,
    measure: "humidity",
  },
  // Gaspard
  {
    entityId: "sensor.interieur_thermometre_gaspard_temperature",
    room: "gaspard",
    domain: "sensor",
    service: null,
    measure: "temperature",
  },
  {
    entityId: "sensor.interieur_thermometre_gaspard_dioxyde_de_carbone",
    room: "gaspard",
    domain: "sensor",
    service: null,
    measure: "co2",
  },
  {
    entityId: "sensor.interieur_thermometre_gaspard_humidite",
    room: "gaspard",
    domain: "sensor",
    service: null,
    measure: "humidity",
  },
];

/**
 * Lights (FR2) — Story 2.1 wires the first tile (vertical slice); Story 2.3
 * fills the rest (per-room + master). Control entities declare their HA
 * `service`. REAL entity_id (Florian's HA, 2026-07-20): the office PC light
 * (Elgato Key Light). No canonical sensor room — `room: 'salon'` is a
 * required-field default whose RDC floor is correct for placement; `label:
 * 'Bureau'` drives the tile display (Story 2.3).
 */
const LIGHTS: readonly EntityEntry[] = [
  {
    entityId: "light.bureau_elgato",
    room: "salon",
    domain: "light",
    service: "light.toggle",
    label: "Bureau",
    floor: "rdc",
    kid: false,
  },
];

/**
 * Vacuum (FR10) — Roborock, Story 2.7. REAL entity_id (Florian's HA, 2026-07-16).
 * A single device with no canonical room; `room: 'salon'` is a required-field
 * default, not meaningful here.
 */
const VACUUM: readonly EntityEntry[] = [
  {
    entityId: "vacuum.roborock_s8",
    room: "salon",
    domain: "vacuum",
    service: "vacuum.start",
    // Battery moved to its own sensor in modern HA; "Lancer" runs the "Quotidien"
    // routine via a button entity. (Confirm both ids against HA if the tile shows
    // "—" / no-op — one-line fix here.)
    batteryEntityId: "sensor.roborock_s8_batterie",
    startButtonEntityId: "button.salon_roborock_s8_quotidien",
  },
];

/**
 * Climate (FR6) — the upstairs A/C, Story 2.6. REAL entity_id (Florian's HA,
 * 2026-07-18): a Daikin Onecta unit. A single device covering the étage, no
 * canonical room; `room: 'chambre_parents'` (floor 1) is a required-field
 * default, not meaningful — the climate device is placed on the étage directly
 * by the home layout, not via this room field.
 *
 * Onecta is a rate-limited CLOUD integration (polled, not push): ambient temp is
 * exposed on a dedicated sensor, read as a fallback when the climate entity's
 * `current_temperature` attribute is null. `service` = the primary control.
 */
const CLIMATE: readonly EntityEntry[] = [
  {
    entityId: "climate.climatiseur_etage_room_temperature",
    room: "chambre_parents",
    domain: "climate",
    service: "climate.set_hvac_mode",
    ambientEntityId: "sensor.climatiseur_etage_climatecontrol_room_temperature",
  },
];

/** All mapped entities. Feature stories append their entities here (AD-7). */
export const ENTITIES: readonly EntityEntry[] = [
  ...SENSORS,
  ...LIGHTS,
  ...VACUUM,
  ...CLIMATE,
];

/** The Netatmo measures for a room (temperature, CO₂, humidity). */
export function roomSensors(room: RoomId): EntityEntry[] {
  return ENTITIES.filter((e) => e.room === room && e.domain === "sensor");
}

/**
 * Per-room battery sensor (REAL ids, Florian's HA 2026-07-20). Only the bedroom
 * Netatmo modules run on cells; the Salon is the main indoor station on mains
 * power → NO battery (omitted, its tile shows none). The paired OUTDOOR module's
 * battery (`sensor.interieur_exterieur_batterie`) belongs to the weather, not a
 * room — it lives on `/meteo` (WeatherConfig.batteryEntityId).
 */
const ROOM_BATTERY: Partial<Record<RoomId, string>> = {
  chambre_parents: "sensor.interieur_thermometre_parents_batterie",
  gaspard: "sensor.interieur_thermometre_gaspard_batterie",
  nathan: "sensor.interieur_thermometre_nathan_batterie",
};

/** The battery sensor entity_id for a room's module, or undefined (mains-powered). */
export function roomBattery(room: RoomId): string | undefined {
  return ROOM_BATTERY[room];
}

/** All mapped lights (FR2). Feature stories append to LIGHTS above (AD-7). */
export function lights(): EntityEntry[] {
  return ENTITIES.filter((e) => e.domain === "light");
}

/** Floor order of the `/lumieres` page: RDC first, as in mock v3 — the
 *  reverse of the home's `FLOOR_ORDER` (upstairs first). Story 13.4, D2. */
export const LIGHTS_PAGE_FLOORS: readonly Floor[] = ["rdc", "etage1"];

/** The lights on one floor, in config order (Story 13.4, D2). */
export function lightsOnFloor(floor: Floor): EntityEntry[] {
  return lights().filter((l) => l.floor === floor);
}

/** The mapped vacuum entity (FR10), or undefined if none. */
export function vacuum(): EntityEntry | undefined {
  return ENTITIES.find((e) => e.domain === "vacuum");
}

/** The mapped climate entity (FR6, Story 2.6), or undefined if none. */
export function climate(): EntityEntry | undefined {
  return ENTITIES.find((e) => e.domain === "climate");
}

/** A labelled reference to a secondary HA entity used on the vacuum detail page. */
export interface LabelledEntity {
  readonly label: string;
  readonly entityId: string;
}

/**
 * Vacuum detail-page entities (Story 5.3) — the richer Roborock data kept OFF
 * the glanceable home tile. All ids live here (AD-7). The map is an HA `image`
 * entity: the page reads its `entity_picture` at RUNTIME (its token is never
 * stored — AD-8). Real ids from Florian's HA (2026-07-16).
 */
export interface VacuumDetail {
  /** HA `image` entity — its `entity_picture` (with a live token) is read at runtime. */
  readonly mapEntityId: string;
  /** binary_sensor: charging at the dock. */
  readonly chargingEntityId: string;
  /** Launchable routines (`button` entities). */
  readonly programs: readonly LabelledEntity[];
  /** In-progress cleaning fields. */
  readonly cleaning: readonly LabelledEntity[];
  /** Consumable time-left sensors (seconds; ≤0 → "à remplacer"). */
  readonly consumables: readonly LabelledEntity[];
  /** Alerts (error sensor + binary_sensors). */
  readonly alerts: readonly LabelledEntity[];
}

const VACUUM_DETAIL: VacuumDetail = {
  mapEntityId: "image.salon_roborock_s8_map_0",
  chargingEntityId: "binary_sensor.salon_roborock_s8_en_charge",
  programs: [
    { label: "Quotidien", entityId: "button.salon_roborock_s8_quotidien" },
    {
      label: "Après les repas",
      entityId: "button.salon_roborock_s8_apres_les_repas",
    },
  ],
  cleaning: [
    { label: "Surface", entityId: "sensor.roborock_s8_surface_de_nettoyage" },
    { label: "Durée", entityId: "sensor.roborock_s8_duree_de_nettoyage" },
    {
      label: "Pièce actuelle",
      entityId: "sensor.salon_roborock_s8_piece_actuelle",
    },
  ],
  consumables: [
    {
      label: "Brosse principale",
      entityId: "sensor.roborock_s8_temps_restant_brosse_principale",
    },
    {
      label: "Brosse latérale",
      entityId: "sensor.roborock_s8_temps_restant_brosse_laterale",
    },
    { label: "Filtre", entityId: "sensor.roborock_s8_temps_restant_filtre" },
    {
      label: "Capteurs",
      entityId: "sensor.roborock_s8_temps_restant_capteurs",
    },
  ],
  alerts: [
    { label: "Erreur", entityId: "sensor.roborock_s8_erreur_aspirateur" },
    {
      label: "Pénurie d'eau",
      entityId: "binary_sensor.roborock_s8_penurie_d_eau",
    },
    {
      label: "Réservoir d'eau",
      entityId: "binary_sensor.roborock_s8_reservoir_d_eau_fixe",
    },
    {
      label: "Serpillière",
      entityId: "binary_sensor.roborock_s8_serpilliere_fixee",
    },
  ],
};

/** The vacuum detail-page entity references (Story 5.3), or undefined if no vacuum. */
export function vacuumDetail(): VacuumDetail | undefined {
  return vacuum() ? VACUUM_DETAIL : undefined;
}

/**
 * Bins (Story 6.1) — the app REFLECTS a HA template sensor (schedule + oubli
 * logic live in HA, AD-4) and WRITES a timestamp to a per-bin `input_datetime`
 * on "sortie" (its HA history is the log). Contract: see docs/home-assistant.md.
 */
export interface BinsConfig {
  /**
   * HA template sensor. state ∈ aucune | {c}_a_sortir | {c}_sortie | {c}_oubli |
   * {c}_oubli_ack, with c ∈ {jaune, noire}. Contract: docs/home-assistant.md.
   */
  readonly stateEntityId: string;
  /** input_datetime written (`set_datetime`) when a bin is marked out. */
  readonly sortie: { readonly jaune: string; readonly noire: string };
  /** input_datetime written when an *oubli* is acknowledged (dismissed, no sortie). */
  readonly ack: { readonly jaune: string; readonly noire: string };
}

const BINS: BinsConfig = {
  stateEntityId: "sensor.poubelle_a_sortir",
  sortie: {
    jaune: "input_datetime.poubelle_jaune_sortie",
    noire: "input_datetime.poubelle_noire_sortie",
  },
  ack: {
    jaune: "input_datetime.poubelle_jaune_oubli_ack",
    noire: "input_datetime.poubelle_noire_oubli_ack",
  },
};

/** The bins config (Story 6.1). */
export function binsConfig(): BinsConfig {
  return BINS;
}

/**
 * Turtles (Story 6.3) — a family-coordination ritual (Epic 6). The app REFLECTS a
 * HA `counter` (0..2 feedings today) and INCREMENTS it via a service on tap; the
 * daily midnight reset is an HA automation (AD-4). Contract: docs/home-assistant.md.
 */
export interface TurtlesConfig {
  /** HA `counter` helper (min 0, max 2). state ∈ "0" | "1" | "2". */
  readonly counterEntityId: string;
  /**
   * HA `input_boolean`, `on` while the turtles hibernate (winter): the tile
   * turns ice-blue, shows « zzz » and cannot be tapped. Toggled by hand in HA
   * (dates vary with the weather). Missing helper = not hibernating.
   */
  readonly hibernationEntityId: string;
}

const TURTLES: TurtlesConfig = {
  counterEntityId: "counter.tortues_repas",
  hibernationEntityId: "input_boolean.tortues_hibernation",
};

/** The turtles config (Story 6.3). */
export function turtlesConfig(): TurtlesConfig {
  return TURTLES;
}

/**
 * Plants (Story 7.1) — the `maximum: 1` twin of Turtles (Epic 7, "rituel partagé"
 * AD-15). The app REFLECTS a HA `counter` (0 = à arroser, 1 = arrosé today) and
 * INCREMENTS it via a service on tap; the daily midnight reset is an HA automation
 * (AD-4). Contract: docs/home-assistant.md § "Arrosage — plantes 1×/jour".
 */
export interface PlantsConfig {
  /** HA `counter` helper (min 0, max 1). state ∈ "0" | "1". */
  readonly counterEntityId: string;
}

const PLANTS: PlantsConfig = {
  counterEntityId: "counter.plantes_arrosees",
};

/** The plants config (Story 7.1). */
export function plantsConfig(): PlantsConfig {
  return PLANTS;
}

/**
 * Weather (Story 6.2) — outdoor Netatmo sensors (temp/humidity/battery/trend,
 * real ids) reflected via @hakit. Condition icon / 7-day forecast / rain-in-1h
 * come from a HA weather integration to be added (AD-1/AD-2 — no external API in
 * the client); their ids are optional seams, "à venir" until set.
 */
export interface WeatherConfig {
  readonly tempEntityId: string;
  readonly humidityEntityId: string;
  readonly batteryEntityId: string;
  readonly trendEntityId: string;
  /** `sensor.sun_next_rising` — next sunrise, ISO timestamp state. */
  readonly sunriseEntityId: string;
  /** `sensor.sun_next_setting` — next sunset, ISO timestamp state. */
  readonly sunsetEntityId: string;
  /** `weather.*` — drives the condition icon (state = condition). */
  readonly conditionEntityId?: string;
  /** `weather.*` — daily + hourly forecast (usually same entity as condition). */
  readonly forecastEntityId?: string;
}

const WEATHER: WeatherConfig = {
  tempEntityId: "sensor.interieur_exterieur_temperature",
  humidityEntityId: "sensor.interieur_exterieur_humidite",
  batteryEntityId: "sensor.interieur_exterieur_batterie",
  trendEntityId: "sensor.interieur_exterieur_temperature_trend",
  sunriseEntityId: "sensor.sun_next_rising",
  sunsetEntityId: "sensor.sun_next_setting",
  // HA weather integration (Task 0, provided by Florian 2026-07-17): condition +
  // daily/hourly forecast come from one `weather.*` entity.
  conditionEntityId: "weather.forecast_home",
  forecastEntityId: "weather.forecast_home",
};

/** The weather config (Story 6.2). */
export function weatherConfig(): WeatherConfig {
  return WEATHER;
}

/**
 * Electricity (Story 9.1 → 9.2 → 9.4) — reflected read-only (AD-16 amended).
 *
 * The consumption is NOT an entity. The house's source is the ha-linky add-on,
 * which writes two LONG-TERM STATISTICS into HA's recorder (`linky:<PRM>` in Wh,
 * `linky:<PRM>_cost` in €, both hourly), imported each morning for the DAY
 * BEFORE. There is no `sensor.*` to subscribe to, and there never will be: the
 * data is J-1 by nature. So the two ids below are STATISTIC ids, read by query
 * (`recorder.get_statistics`, a service with a response — AD-17), and the tile
 * shows the last COMPLETE day, dated (UX-DR30). Story 9.1's placeholder
 * `sensor.electricite_conso_jour` is gone with the assumption that produced it
 * (sprint-change-proposal-2026-09-25.md).
 *
 * The cost is COMPUTED BY HA: ha-linky's `costs` option prices every half-hour
 * at the price an HA template sensor (`sensor.prix_kwh_courant`, never read by
 * this app) reported at that moment. The app multiplies nothing any more (AD-4).
 * The 9.2 jump of +68 % at each tariff switch disappears with it.
 *
 * The four TARIFF entities of 9.2 are unchanged and REAL (Florian's HA,
 * 2026-07-28): the period `binary_sensor` still drives the chip's HC/HP pill and
 * the detail page's tariff tile; the two prices and the next switch are shown
 * there too. The SCHEDULE stays out of this file and of the whole bundle: the
 * app never decides which period it is (AD-4).
 *
 * Statistic ids follow HA's external form `source:object_id` — a colon, which
 * `ENTITY_ID_RE` rightly rejects — hence their own registry and check below.
 */
export interface ElectricityConfig {
  /** Long-term statistic — consumption, Wh (ask HA for kWh via `units`), hourly, J-1. `linky:<PRM>`. */
  readonly consumptionStatisticId: string;
  /** Long-term statistic — cost in €, computed by ha-linky `costs`, hourly, J-1. `linky:<PRM>_cost`. */
  readonly costStatisticId: string;
  /** `binary_sensor.*` — current tariff period. `on` = creuses, `off` = pleines. */
  readonly periodEntityId: string;
  /** `input_number.*` — unit price €/kWh during heures creuses. */
  readonly priceCreusesEntityId: string;
  /** `input_number.*` — unit price €/kWh during heures pleines. */
  readonly pricePleinesEntityId: string;
  /** `sensor.*` — next tariff transition, ISO 8601 (`device_class: timestamp`). */
  readonly nextSwitchEntityId: string;
}

const ELECTRICITY: ElectricityConfig = {
  // Real statistic ids (Florian, 2026-09-25/26). The consumption one was read
  // off Developer tools → Statistics; the cost one follows ha-linky's rule
  // `${prm}_cost` (src/ha.ts:29) and is confirmed on the device (9.4 Task 0).
  consumptionStatisticId: "linky:24305788525104",
  costStatisticId: "linky:24305788525104_cost",
  // Real ids, confirmed by Florian 2026-07-28 (Story 9.2, Task 0 done).
  periodEntityId: "binary_sensor.heures_creuses",
  priceCreusesEntityId: "input_number.prix_kwh_creuses",
  pricePleinesEntityId: "input_number.prix_kwh_pleines",
  nextSwitchEntityId: "sensor.hc_hp_prochaine_bascule",
};

/** The electricity config (Story 9.1, source replaced in 9.4). */
export function electricityConfig(): ElectricityConfig {
  return ELECTRICITY;
}

/**
 * Google Calendars surfaced through HA (Story 10.1, AD-7/AD-17). These are the
 * REAL ids (Task 0 done 2026-07-27) — no placeholders, unlike 9.1/9.2.
 *
 * Read by QUERY (`calendar.get_events`), never as entity state: a `calendar.*`
 * entity only exposes its current/next event, so its attributes cannot answer
 * "what does today hold" (AD-17). `label` is the human name — it becomes visible
 * in Story 10.3's filter (UX-DR26: the filter shows the NAME, never a colour dot).
 */
export interface CalendarRef {
  /** `calendar.*` — the HA entity backing one Google calendar. */
  readonly entityId: string;
  /** Human label, shown to the user (Story 10.3 filter). */
  readonly label: string;
}

/**
 * ⚠️ ORDER IS SIGNIFICANT: it breaks ties between two events sharing the same
 * start instant, which keeps `selectNext` deterministic (and its tests stable).
 * The tie-break only ever runs WITHIN a rank, so this is a stable-sort seed, not
 * a priority scheme — a timed event and a whole-day one are never compared.
 *
 * Which calendar carries hours is deliberately NOT recorded here: the parser
 * reads all-day off each EVENT's payload shape, so a flag on the calendar would
 * be a second source of truth nothing reads (review 2026-07-28, P9). Today
 * `chats` is the only timed one; that fact belongs in `docs/home-assistant.md`,
 * not in a field.
 */
const CALENDARS: readonly CalendarRef[] = [
  { entityId: "calendar.chats", label: "Chats" },
  { entityId: "calendar.anniversaires", label: "Anniversaires" },
  {
    entityId: "calendar.calendrier_scolaire_zone_c",
    label: "Vacances scolaires",
  },
  {
    entityId: "calendar.jours_feries_et_autres_fetes_en_france",
    label: "Jours fériés",
  },
];

/** The mapped calendars, in tie-break order (Story 10.1). */
export function calendarsConfig(): readonly CalendarRef[] {
  return CALENDARS;
}

/**
 * Outdoor cameras (Story 4.2, FR8, UX-DR39) — two BATTERY Reolink cameras,
 * « Entrée » and « Jardin », behind a Home Hub Mini (NOT Arlo: FR8 corrected by
 * the SCP of 2026-11-27). Ids relevés by Florian on 2026-11-26; the
 * `binary_sensor.*_personne` names follow the pattern of that list and are
 * confirmed by Task 0.5.
 *
 * Kept OUT of `ENTITIES` on purpose: no generic widget must pick a camera up by
 * domain, because any surface that touches a camera can wake it and drain its
 * battery. Only the « Extérieur » card (state + battery, no image) and the
 * `/cameras` page (one preview, live on tap) read these ids.
 *
 * - `camera.*_fluide`: the secondary « Fluent » stream (low definition) — ample
 *   for a ~450px tile, less bitrate; the main « Clair » stream is not exposed.
 * - `binary_sensor.*_personne` ONLY: `_mouvement`, `_animal` and `_vehicule`
 *   fire on cats, wind and headlights (rule shared with Story 4.4).
 *
 * Deliberately NOT mapped (see docs/home-assistant.md): sirens, pre-siren
 * buttons and projectors (a physical effect a child could trigger from a wall
 * screen, with no undo — FR-T5 precedent), every setting (`number.*`,
 * `select.*`, `switch.*`, `update.*`, any `hub_mini_*`: the Reolink app's job).
 */
export interface CameraRef {
  /** Human label shown on the card and the page. */
  readonly label: string;
  /** `camera.*` — state decides « Indisponible »; media only via `useCamera`. */
  readonly cameraEntityId: string;
  /** `sensor.*` battery, `%`. */
  readonly batteryEntityId: string;
  /** `binary_sensor.*_personne` — `on` while a person is detected. */
  readonly personEntityId: string;
}

export interface CamerasConfig {
  /** Display order: Entrée, then Jardin. */
  readonly cameras: readonly CameraRef[];
}

const CAMERAS: CamerasConfig = {
  cameras: [
    {
      label: "Entrée",
      cameraEntityId: "camera.entree_fluide",
      batteryEntityId: "sensor.entree_batterie",
      personEntityId: "binary_sensor.entree_personne",
    },
    {
      label: "Jardin",
      cameraEntityId: "camera.jardin_fluide",
      batteryEntityId: "sensor.jardin_batterie",
      personEntityId: "binary_sensor.jardin_personne",
    },
  ],
};

/** The outdoor cameras (Story 4.2). An empty list hides the card and the page. */
export function camerasConfig(): CamerasConfig {
  return CAMERAS;
}

/**
 * Scenes & automations (Story 13.3, FR-H2, FR-H3, UX-DR36) — the home's centre
 * column and `/automatisations`.
 *
 * EMPTY ON PURPOSE (Florian, 2026-11-29): no id is invented (epic 13 rule,
 * lessons 9.1 and 11.1). Florian fills these lists from HA (Task 0 of 13.3,
 * see docs/home-assistant.md « Scènes & automatisations »). While both are
 * empty the centre column is absent and the home stays at 2 columns; one entry
 * switches it to 3 columns, with no other code change.
 *
 * Kept OUT of `ENTITIES` (like the cameras and the Tesla, AD-19c): no generic
 * widget may pick them up by domain. The labels are written here, not read from
 * `friendly_name`: HA names are often technical (UX-DR15).
 */
export type SceneIcon =
  | "sun"
  | "moon"
  | "plate"
  | "film"
  | "door"
  | "home"
  | "star"
  | "snow"
  | "camera"
  | "plane";

export interface SceneRef {
  /** `scene.*` (undoable when it lists its entities) or `script.*`. */
  readonly entityId: string;
  /** Natural-language name on the button (« Bonne nuit »). */
  readonly label: string;
  readonly icon: SceneIcon;
  /** What it does, shown on `/automatisations` (« Volets fermés · … »). */
  readonly description: string;
}

export interface AutomationRef {
  /** `automation.*` — suspended with `turn_off`, resumed with `turn_on`. */
  readonly entityId: string;
  readonly label: string;
  readonly icon: SceneIcon;
  /** One sentence on what it does, shown on `/automatisations`. */
  readonly description: string;
}

/** Home order: the first 6 are the buttons of the home (2×3). */
const SCENES: readonly SceneRef[] = [];
const AUTOMATIONS: readonly AutomationRef[] = [];

export function scenesConfig(): readonly SceneRef[] {
  return SCENES;
}

export function automationsConfig(): readonly AutomationRef[] {
  return AUTOMATIONS;
}

/**
 * Longest labels that fit, measured in WebKit (13.3, Task 1): a scene name
 * wraps on two lines of its ~89px button, an automation name stays on one line
 * of ~150px beside its widest pill (« Indisponible »). A longer label would be cut on the kiosk.
 */
export const SCENE_LABEL_MAX = 20;
export const AUTOMATION_LABEL_MAX = 20;

/**
 * Config gate (13.3, AC 1, 9): a scene button may only call `scene.turn_on` /
 * `script.turn_on`, a pill only `automation.turn_on/off` — a `light.*` pasted in
 * the wrong list would otherwise ship as a button that does something else —
 * and no label may be longer than what the home can show uncut.
 */
export function assertScenesConfig(
  scenes: readonly SceneRef[] = SCENES,
  automations: readonly AutomationRef[] = AUTOMATIONS,
): void {
  for (const s of scenes) {
    if (!/^(scene|script)\./.test(s.entityId))
      throw new Error(
        `Scene "${s.entityId}" has the wrong domain — expected scene.* or script.*`,
      );
    if (s.label.length > SCENE_LABEL_MAX)
      throw new Error(
        `Scene label "${s.label}" is too long — at most ${SCENE_LABEL_MAX} characters`,
      );
  }
  for (const a of automations) {
    if (!a.entityId.startsWith("automation."))
      throw new Error(
        `Automation "${a.entityId}" has the wrong domain — expected automation.*`,
      );
    if (a.label.length > AUTOMATION_LABEL_MAX)
      throw new Error(
        `Automation label "${a.label}" is too long — at most ${AUTOMATION_LABEL_MAX} characters`,
      );
  }
}

/**
 * Tesla Model 3 (Story 12.1, FR-T1/T2, AD-19) — read-only, from the HA « Tesla
 * Fleet » integration. Ids relevés by Florian on 2026-10-03 (device « Tesla »,
 * zone « Parking »).
 *
 * Kept OUT of `ENTITIES` on purpose (AD-19c): `climate()` returns the FIRST
 * `climate` of the mapping and `roomSensors()` filters sensors by room — the
 * car's `climate.parking_tesla_climatisation` would silently hijack the
 * upstairs A/C tile. Only the home « Tesla » card and `/tesla` read these.
 *
 * Deliberately NOT mapped (FR-T5 — impossible by construction, a shared wall
 * screen within children's reach, no undo): horn, flash lights, « faire
 * péter », HomeLink, keyless driving, the windows / trunks / charge-port
 * COMMANDS, unlocking, the charge-cable lock, the media player, the software
 * update, the destination and arrival sensors. Not mapped: the wake button
 * (the integration wakes the car itself, 12.2). The charge switch and the
 * charge current, reserved since 2026-10-03, are mapped since 12.3. The location tracker carries lat/long attributes: only its state
 * (`home` / zone) is ever read.
 */
export interface TeslaConfig {
  /** HERO: battery level (%). The only entity that decides « Hors ligne ». */
  readonly batteryLevel: string;
  /** Range (km, raw float — round it). */
  readonly range: string;
  /** Charging state enum (`charging`, `disconnected`, …). */
  readonly chargingState: string;
  /** Charge end time (timestamp) — `unavailable` when not charging. */
  readonly chargeEndsAt: string;
  /** Charge limit (%) — displayed only in 12.1. */
  readonly chargeLimit: string;
  readonly chargerPower: string;
  readonly chargeRate: string;
  /** Energy added during the LAST charging session (kWh). */
  readonly energyAdded: string;
  readonly cable: string;
  /**
   * Charge on / off (`switch`, Story 12.3) — reserved since 2026-10-03, mapped
   * in 12.3. Commanded only from `/tesla`, never from the home card.
   */
  readonly chargeSwitch: string;
  /**
   * Charge current (`number`, A, Story 12.3, Florian's addition) — set from
   * `/tesla` between 8 and 16 A (the parking charger's maximum).
   */
  readonly chargeCurrent: string;
  /** `binary_sensor` on = online, off = asleep (AD-19a). */
  readonly online: string;
  readonly insideTemp: string;
  readonly outsideTemp: string;
  readonly climate: string;
  readonly defrost: string;
  readonly seatLeft: string;
  readonly seatRight: string;
  readonly steeringWheel: string;
  readonly lock: string;
  readonly sentry: string;
  readonly doors: readonly LabelledEntity[];
  readonly windows: readonly LabelledEntity[];
  readonly trunk: string;
  readonly frunk: string;
  readonly chargePort: string;
  /** `device_tracker` — its STATE only (`home` / zone), never lat/long. */
  readonly location: string;
}

const TESLA: TeslaConfig = {
  batteryLevel: "sensor.parking_tesla_niveau_de_batterie",
  range: "sensor.parking_tesla_autonomie_de_batterie",
  chargingState: "sensor.parking_tesla_en_charge",
  chargeEndsAt: "sensor.parking_tesla_temps_avant_la_charge_complete",
  chargeLimit: "number.parking_tesla_limite_de_recharge",
  chargerPower: "sensor.parking_tesla_puissance_du_chargeur",
  chargeRate: "sensor.parking_tesla_vitesse_de_charge",
  energyAdded: "sensor.parking_tesla_energie_de_charge_ajoutee",
  cable: "binary_sensor.parking_tesla_cable_de_charge",
  chargeSwitch: "switch.parking_tesla_recharge",
  chargeCurrent: "number.parking_tesla_courant_de_recharge",
  online: "binary_sensor.parking_tesla_statut",
  insideTemp: "sensor.parking_tesla_temperature_interieure",
  outsideTemp: "sensor.parking_tesla_temperature_exterieure",
  climate: "climate.parking_tesla_climatisation",
  defrost: "switch.parking_tesla_degivrage",
  seatLeft: "select.parking_tesla_chauffage_du_siege_avant_gauche",
  seatRight: "select.parking_tesla_siege_chauffant_avant_droit",
  steeringWheel: "select.parking_tesla_volant_chauffant",
  lock: "lock.parking_tesla_verrou",
  sentry: "switch.parking_tesla_mode_sentinelle",
  doors: [
    {
      label: "Avant gauche",
      entityId: "binary_sensor.parking_tesla_portiere_avant_conducteur",
    },
    {
      label: "Avant droite",
      entityId: "binary_sensor.parking_tesla_portiere_avant_passager",
    },
    {
      label: "Arrière gauche",
      entityId: "binary_sensor.parking_tesla_portiere_arriere_conducteur",
    },
    {
      label: "Arrière droite",
      entityId: "binary_sensor.parking_tesla_portiere_arriere_passager",
    },
  ],
  windows: [
    {
      label: "Avant gauche",
      entityId: "binary_sensor.parking_tesla_vitre_avant_conducteur",
    },
    {
      label: "Avant droite",
      entityId: "binary_sensor.parking_tesla_vitre_avant_passager",
    },
    {
      label: "Arrière gauche",
      entityId: "binary_sensor.parking_tesla_vitre_arriere_conducteur",
    },
    {
      label: "Arrière droite",
      entityId: "binary_sensor.parking_tesla_vitre_arriere_passager",
    },
  ],
  trunk: "cover.parking_tesla_coffre",
  frunk: "cover.parking_tesla_coffre_avant",
  chargePort: "cover.parking_tesla_trappe_de_charge",
  location: "device_tracker.parking_tesla_emplacement",
};

/** The Tesla (Story 12.1). Always defined: the card hides nothing by itself. */
export function teslaConfig(): TeslaConfig {
  return TESLA;
}

/** Every Tesla entity id, flattened (for the aux gate and tests). */
function teslaEntityIds(t: TeslaConfig): string[] {
  return Object.values(t).flatMap((v: string | readonly LabelledEntity[]) =>
    typeof v === "string" ? [v] : v.map((e) => e.entityId),
  );
}

/** The single sensor entity for a (room, measure), or undefined if unmapped. */
export function sensor(
  room: RoomId,
  measure: Measure,
): EntityEntry | undefined {
  return ENTITIES.find(
    (e) => e.room === room && e.domain === "sensor" && e.measure === measure,
  );
}

/**
 * Canonical mapping invariant (AD-7): one entity per real concept.
 *  - every `entity_id` appears at most once (one entity = one entry);
 *  - each sensor (room, measure) is mapped at most once.
 * Control domains may legitimately have several entities per room, so only the
 * entity_id-uniqueness rule constrains them. Throws on the first violation.
 */
export function assertCanonicalMapping(
  entries: readonly EntityEntry[] = ENTITIES,
): void {
  const seenIds = new Set<string>();
  const seenSensorConcepts = new Set<string>();
  for (const e of entries) {
    // Well-formedness: a malformed entity_id (typo, missing dot) otherwise
    // ships silently and only surfaces as an `unavailable` widget later.
    if (!ENTITY_ID_RE.test(e.entityId)) {
      throw new Error(
        `Malformed entity_id "${e.entityId}" — expected "<domain>.<object_id>"`,
      );
    }
    if (seenIds.has(e.entityId)) {
      throw new Error(
        `Non-canonical mapping: entity_id "${e.entityId}" is mapped more than once`,
      );
    }
    seenIds.add(e.entityId);

    if (e.domain === "sensor" && e.measure) {
      const concept = `${e.room}/${e.measure}`;
      if (seenSensorConcepts.has(concept)) {
        throw new Error(
          `Non-canonical mapping: sensor concept "${concept}" is mapped more than once`,
        );
      }
      seenSensorConcepts.add(concept);
    }
  }
}

/**
 * Guard for shipping real data (not part of the always-green gate, since
 * placeholders are legitimately present until 1.5). Throws if any entry still
 * carries a placeholder entity_id — call it before Story 1.5's live-proof so
 * "placeholders still present" is a loud failure, not a runtime `unavailable`.
 */
export function assertNoPlaceholders(
  entries: readonly EntityEntry[] = ENTITIES,
): void {
  const remaining = entries.filter((e) => e.placeholder);
  if (remaining.length > 0) {
    throw new Error(
      `${remaining.length} placeholder entity_id(s) not yet replaced with real HA ids: ` +
        remaining.map((e) => e.entityId).join(", "),
    );
  }
}

/**
 * Auxiliary HA ids that drive a widget but live OUTSIDE `ENTITIES` (the ritual
 * counters + the bin's `input_datetime` helpers). They otherwise escape
 * `assertCanonicalMapping`'s well-formedness check, so a typo would ship as a
 * silently `unavailable` tile instead of a loud dev-time throw. Format-only:
 * these are distinct HA helper domains (`counter`/`input_datetime`), not sensors,
 * so the (room, measure) canonical rule does not apply — only `ENTITY_ID_RE`.
 */
const AUX_ENTITY_IDS: readonly string[] = [
  TURTLES.counterEntityId,
  TURTLES.hibernationEntityId,
  PLANTS.counterEntityId,
  BINS.stateEntityId,
  BINS.sortie.jaune,
  BINS.sortie.noire,
  BINS.ack.jaune,
  BINS.ack.noire,
  ELECTRICITY.periodEntityId,
  ELECTRICITY.priceCreusesEntityId,
  ELECTRICITY.pricePleinesEntityId,
  ELECTRICITY.nextSwitchEntityId,
  ...CALENDARS.map((c) => c.entityId),
  ...teslaEntityIds(TESLA),
  ...CAMERAS.cameras.flatMap((c) => [
    c.cameraEntityId,
    c.batteryEntityId,
    c.personEntityId,
  ]),
  ...SCENES.map((x) => x.entityId),
  ...AUTOMATIONS.map((x) => x.entityId),
];

/** The auxiliary ids validated by `assertWellFormedAuxIds` (for tests). */
export function auxEntityIds(): readonly string[] {
  return AUX_ENTITY_IDS;
}

export function assertWellFormedAuxIds(
  ids: readonly string[] = AUX_ENTITY_IDS,
): void {
  for (const id of ids) {
    if (!ENTITY_ID_RE.test(id)) {
      throw new Error(
        `Malformed auxiliary entity_id "${id}" — expected "<domain>.<object_id>"`,
      );
    }
  }
}

/**
 * Long-term statistic ids read by query (Story 9.4, AD-17). Same purpose as
 * `AUX_ENTITY_IDS` — a typo would ship as a silently empty tile — but a
 * different shape, hence a separate list and check.
 */
const AUX_STATISTIC_IDS: readonly string[] = [
  ELECTRICITY.consumptionStatisticId,
  ELECTRICITY.costStatisticId,
];

export function assertWellFormedStatisticIds(
  ids: readonly string[] = AUX_STATISTIC_IDS,
): void {
  for (const id of ids) {
    if (!STATISTIC_ID_RE.test(id)) {
      throw new Error(
        `Malformed statistic id "${id}" — expected "<source>:<object_id>"`,
      );
    }
  }
}

// Self-enforce the canonical invariant live in dev (not just under `npm test`),
// so a bad edit surfaces immediately. Stripped from production builds.
if (import.meta.env.DEV) {
  assertCanonicalMapping();
  assertWellFormedAuxIds();
  assertWellFormedStatisticIds();
  assertScenesConfig();
}
