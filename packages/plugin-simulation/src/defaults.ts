import type { RoutineSlot } from '@bestrp/plugin-schedules';
import type { WorldState } from '@bestrp/plugin-world';
import { DEEP_TIER_CAP, QUOTA_HINTS } from './constants';
import type { NpcGoal, NpcProfile, PersonalityHex } from './types';

export interface WorldSimulationDefaults {
  readonly profiles: Record<string, NpcProfile>;
  readonly goals: NpcGoal[];
  readonly routines: Record<string, readonly RoutineSlot[]>;
}

function makeHex(
  drive: number,
  diligence: number,
  boldness: number,
  warmth: number,
  empathy: number,
  composure: number,
): PersonalityHex {
  return { drive, diligence, boldness, warmth, empathy, composure };
}

/**
 * Built-in Russian personalities, daily schedules & goals for our starter worlds,
 * plus automatic fallback seeding so ANY custom world (Wizard 1-sentence, imported card)
 * immediately lives on its own without manual configuration.
 */
export function buildDefaultSimulationForWorld(world: WorldState): WorldSimulationDefaults {
  const locations = Object.keys(world.locations);
  const npcList = Object.values(world.actors)
    .filter((a) => !a.isPlayer)
    .sort((a, b) => a.id.localeCompare(b.id));

  // Preset 1: Port City (both starter worldId 'port-city' and Wizard 'noir-port')
  if (world.worldId === 'noir-port' || world.worldId === 'port-city') {
    const profiles: Record<string, NpcProfile> = {};
    const routines: Record<string, readonly RoutineSlot[]> = {};
    const goals: NpcGoal[] = [];

    if (world.actors.maria) {
      profiles.maria = {
        actorId: 'maria',
        hex: makeHex(1, 2, 1, 2, 2, 1),
        tier: 'deep',
        activity: 3,
        traits: ['наблюдательная'],
      };
      routines.maria = [
        { startHour: 7, locationId: 'pier', activity: 'принимает свежий улов на причале' },
        { startHour: 11, locationId: 'tavern', activity: 'держит зал таверны «Три короны»' },
        { startHour: 23, locationId: 'tavern', activity: 'пересчитывает кассу и слухи за день' },
      ];
      goals.push({
        id: 'goal-maria-ledger',
        actorId: 'maria',
        title: 'Собрать свидетелей против поборов советника Вельда',
        scale: 'med',
        subjectTag: 'port_smuggling',
        progress: 2,
        quota: QUOTA_HINTS.med,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (world.actors.veld) {
      profiles.veld = {
        actorId: 'veld',
        hex: makeHex(2, 2, 1, -2, -2, 2),
        tier: 'deep',
        activity: 3,
        traits: ['расчётливый'],
      };
      routines.veld = [
        { startHour: 8, locationId: 'citadel', activity: 'докладывает губернатору в цитадели' },
        { startHour: 14, locationId: 'docks', activity: 'инспектирует портовые склады' },
        { startHour: 20, locationId: 'tavern', activity: 'выспрашивает новости в таверне' },
      ];
      goals.push({
        id: 'goal-veld-key',
        actorId: 'veld',
        title: 'Перехватить пропавший медный ключ и замести следы',
        scale: 'med',
        subjectTag: 'port_smuggling',
        progress: 2,
        quota: QUOTA_HINTS.med,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (world.actors.guard) {
      profiles.guard = {
        actorId: 'guard',
        hex: makeHex(0, 2, 1, -1, 0, 1),
        tier: 'deep',
        activity: 2,
        traits: ['исполнительный'],
      };
      routines.guard = [
        { startHour: 6, locationId: 'gate', activity: 'несёт утренний караул у северных ворот' },
        { startHour: 17, locationId: 'pier', activity: 'патрулирует причал перед комендантским часом' },
        { startHour: 21, locationId: 'gate', activity: 'закрывает северные ворота на ночь' },
      ];
      goals.push({
        id: 'goal-guard-letter',
        actorId: 'guard',
        title: 'Передать запечатанное письмо по назначению без лишних глаз',
        scale: 'small',
        subjectTag: 'sealed_letter',
        progress: 1,
        quota: QUOTA_HINTS.small,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (Object.keys(profiles).length > 0) {
      return { profiles, goals, routines };
    }
  }

  // Preset 2: Frontier Citadel
  if (world.worldId === 'frontier-citadel') {
    const profiles: Record<string, NpcProfile> = {};
    const routines: Record<string, readonly RoutineSlot[]> = {};
    const goals: NpcGoal[] = [];

    if (world.actors.grom) {
      profiles.grom = {
        actorId: 'grom',
        hex: makeHex(2, 2, 3, -1, 0, 2),
        tier: 'deep',
        activity: 3,
        traits: ['суровый'],
      };
      routines.grom = [
        { startHour: 6, locationId: 'wall', activity: 'осматривает ущелье с северной стены' },
        { startHour: 13, locationId: 'courtyard', activity: 'проверяет строй и костры во дворе' },
        { startHour: 20, locationId: 'wall', activity: 'держит ночную вахту на парапете' },
      ];
      goals.push({
        id: 'goal-grom-defense',
        actorId: 'grom',
        title: 'Вычислить предателя и удержать перевал до рассвета',
        scale: 'med',
        subjectTag: 'citadel_spy',
        progress: 2,
        quota: QUOTA_HINTS.med,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (world.actors.alina) {
      profiles.alina = {
        actorId: 'alina',
        hex: makeHex(1, 2, 0, 2, 3, 1),
        tier: 'deep',
        activity: 2.5,
        traits: ['милосердная'],
      };
      routines.alina = [
        { startHour: 7, locationId: 'infirmary', activity: 'перевязывает раненых в лазарете' },
        { startHour: 15, locationId: 'courtyard', activity: 'собирает снег и дрова во дворе' },
        { startHour: 19, locationId: 'infirmary', activity: 'варит отвар на ночное дежурство' },
      ];
      goals.push({
        id: 'goal-alina-supplies',
        actorId: 'alina',
        title: 'Сберечь запас лекарств для тяжелораненых',
        scale: 'small',
        subjectTag: 'garrison_morale',
        progress: 1,
        quota: QUOTA_HINTS.small,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (world.actors.scribe) {
      profiles.scribe = {
        actorId: 'scribe',
        hex: makeHex(1, 2, -2, 0, 1, -2),
        tier: 'deep',
        activity: 2.5,
        traits: ['нервный'],
      };
      routines.scribe = [
        { startHour: 8, locationId: 'armory', activity: 'сверяет описи ключей в оружейной' },
        { startHour: 16, locationId: 'courtyard', activity: 'разносит рационы гарнизону' },
        { startHour: 22, locationId: 'armory', activity: 'прячет записи в оружейной башне' },
      ];
      goals.push({
        id: 'goal-scribe-cover',
        actorId: 'scribe',
        title: 'Скрыть следы записки с шифром и спасти семью',
        scale: 'med',
        subjectTag: 'citadel_spy',
        progress: 1,
        quota: QUOTA_HINTS.med,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (Object.keys(profiles).length > 0) {
      return { profiles, goals, routines };
    }
  }

  // Preset 3: Orbital Station "Horizon-7"
  if (world.worldId === 'orbital-station') {
    const profiles: Record<string, NpcProfile> = {};
    const routines: Record<string, readonly RoutineSlot[]> = {};
    const goals: NpcGoal[] = [];

    if (world.actors.kira) {
      profiles.kira = {
        actorId: 'kira',
        hex: makeHex(2, 2, 2, -2, -1, 3),
        tier: 'deep',
        activity: 3,
        traits: ['хладнокровная'],
      };
      routines.kira = [
        { startHour: 0, locationId: 'bridge', activity: 'контролирует консоль связи в отсеке' },
        { startHour: 8, locationId: 'hub', activity: 'проводит обход стыковочного узла' },
        { startHour: 16, locationId: 'bridge', activity: 'проверяет статус протокола карантина' },
      ];
      goals.push({
        id: 'goal-kira-quarantine',
        actorId: 'kira',
        title: 'Удержать изоляцию станции до решения корпорации',
        scale: 'med',
        subjectTag: 'station_comms',
        progress: 2,
        quota: QUOTA_HINTS.med,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (world.actors.viktor) {
      profiles.viktor = {
        actorId: 'viktor',
        hex: makeHex(1, 3, -1, 0, 1, 1),
        tier: 'deep',
        activity: 2.5,
        traits: ['педантичный'],
      };
      routines.viktor = [
        { startHour: 0, locationId: 'medbay', activity: 'наблюдает за контейнером К-9 в медотсеке' },
        { startHour: 10, locationId: 'hub', activity: 'проверяет биодатчики экипажа в узле' },
        { startHour: 18, locationId: 'medbay', activity: 'шифрует лабораторный отчёт' },
      ];
      goals.push({
        id: 'goal-viktor-sample',
        actorId: 'viktor',
        title: 'Завершить анализ образца К-9 до потери энергии',
        scale: 'med',
        subjectTag: 'sample_k9',
        progress: 2,
        quota: QUOTA_HINTS.med,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (world.actors.elena) {
      profiles.elena = {
        actorId: 'elena',
        hex: makeHex(2, 2, 1, 1, 1, 0),
        tier: 'deep',
        activity: 2.5,
        traits: ['решительная'],
      };
      routines.elena = [
        { startHour: 0, locationId: 'reactor', activity: 'стабилизирует турбины охлаждения' },
        { startHour: 6, locationId: 'hub', activity: 'тянет обходную линию через стыковочный узел' },
        { startHour: 14, locationId: 'reactor', activity: 'регулирует питание отсеков' },
      ];
      goals.push({
        id: 'goal-elena-comms',
        actorId: 'elena',
        title: 'Проложить обходной кабель и вернуть связь с Землёй',
        scale: 'med',
        subjectTag: 'station_comms',
        progress: 1,
        quota: QUOTA_HINTS.med,
        failStreak: 0,
        karma: 0,
        status: 'active',
      });
    }

    if (Object.keys(profiles).length > 0) {
      return { profiles, goals, routines };
    }
  }

  // Generic automatic seeding for ANY custom / AI-generated world
  const profiles: Record<string, NpcProfile> = {};
  const routines: Record<string, readonly RoutineSlot[]> = {};
  const goals: NpcGoal[] = [];

  npcList.forEach((npc, idx) => {
    const home = npc.locationId;
    const altLoc = locations.find((id) => id !== home) ?? home;
    profiles[npc.id] = {
      actorId: npc.id,
      hex: makeHex(
        (idx % 3) - 1,
        1,
        ((idx + 1) % 3) - 1,
        idx % 2 === 0 ? 1 : -1,
        0,
        idx % 2 === 0 ? 1 : -1,
      ),
      tier: idx < DEEP_TIER_CAP ? 'deep' : 'background',
      activity: idx < DEEP_TIER_CAP ? 2.5 : 1,
      traits: [],
    };
    routines[npc.id] = [
      { startHour: 8, locationId: altLoc, activity: 'утренние дела вне дома' },
      { startHour: 18, locationId: home, activity: 'возвращается на привычное место' },
    ];
    goals.push({
      id: `goal-${npc.id}-main`,
      actorId: npc.id,
      title: `Укрепить свои позиции и довести начатое дело (${npc.name})`,
      scale: 'med',
      subjectTag: idx < 2 ? 'shared_world_interest' : `personal_${npc.id}`,
      progress: 1,
      quota: QUOTA_HINTS.med,
      failStreak: 0,
      karma: 0,
      status: 'active',
    });
  });

  return { profiles, goals, routines };
}
