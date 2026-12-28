import { soundEngine } from './audio';
import {
  BUILDING_BLUEPRINTS,
  BURGAGE_EXTENSION_DEFS,
  CHARTER_RANKS,
  COMMODITY_META,
  CRAFTING_RECIPES,
  DAYS_PER_SEASON,
  DEV_PERKS,
  FEMALE_NAMES,
  HAIR_COLORS,
  HOUSE_SURNAMES,
  INITIAL_BANDIT_CAMPS,
  INITIAL_TRADE_ROUTES,
  JOB_DEFS,
  MALE_NAMES,
  MANOR_POLICIES,
  PERSONALITY_TRAITS,
  RECRUIT_QUOTES,
  SEASONS,
  SETTLEMENT_LEVEL_NAMES,
  SKIN_TONES,
  STORY_EVENTS,
  TALENT_DEFS,
  TALENT_IDS,
  TUNIC_COLORS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './data';
import {
  BankLoan,
  Building,
  BuildingType,
  BuildPlot,
  BurgageExtension,
  CommodityId,
  CommodityState,
  DevPerkId,
  DiseaseType,
  FarmStage,
  JobId,
  LifeStage,
  LordMember,
  MentalState,
  MilitiaStance,
  NpcBrain,
  NpcTradeOffer,
  PolicyId,
  Raider,
  RecruitCandidate,
  Season,
  Sex,
  StoryChoice,
  TalentId,
  TalentTier,
  TravellingMerchant,
  Villager,
  VillagerTalent,
  WeatherType,
  WorldState,
} from './types';

const SAVE_KEY = 'aldervale_manor_save_v1';

let idCounter = 1;
function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${(idCounter++).toString(36)}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getLifeStage(age: number): LifeStage {
  if (age < 12) return 'Child';
  if (age < 18) return 'Youth';
  if (age < 56) return 'Adult';
  return 'Elder';
}

export function getMentalState(val: number): MentalState {
  if (val >= 82) return 'Thriving';
  if (val >= 60) return 'Content';
  if (val >= 40) return 'Anxious';
  if (val >= 20) return 'Melancholy';
  return 'Broken';
}

const TIER_MULTIPLIER: Record<TalentTier, number> = {
  Common: 1.2,
  Skilled: 1.35,
  Master: 1.6,
};

export function hasTalent(v: Villager, talentId: TalentId): boolean {
  return Boolean(v.talents?.some((t) => t.id === talentId));
}

export function getTalentBonus(v: Villager, talentId: TalentId): number {
  const found = v.talents?.find((t) => t.id === talentId);
  return found ? TIER_MULTIPLIER[found.tier] : 1;
}

export function rollTalent(preferredJob?: JobId, forcedTier?: TalentTier): VillagerTalent {
  const tierRoll = Math.random();
  const tier: TalentTier = forcedTier ?? (tierRoll < 0.14 ? 'Master' : tierRoll < 0.48 ? 'Skilled' : 'Common');
  if (preferredJob && Math.random() < 0.72) {
    const matching = TALENT_IDS.filter((id) => TALENT_DEFS[id].preferredJob === preferredJob);
    if (matching.length > 0) {
      return { id: pick(matching), tier };
    }
  }
  return { id: pick(TALENT_IDS), tier };
}

export function addMemory(v: Villager, text: string) {
  if (!v.brain) {
    v.brain = createDefaultBrain(v);
  }
  v.lastMemory = text;
  if (!v.brain.memories.includes(text)) {
    v.brain.memories.unshift(text);
    if (v.brain.memories.length > 6) v.brain.memories.length = 6;
  }
}

function createDefaultBrain(v: Villager): NpcBrain {
  return {
    mood: v.mentalHealth >= 78 ? 'Content' : v.stress > 65 ? 'Worried' : 'Focused',
    opinion: v.loyalty >= 82 ? 'Devoted' : v.loyalty >= 65 ? 'Respectful' : v.loyalty >= 45 ? 'Neutral' : v.loyalty >= 28 ? 'Wary' : 'Bitter',
    personalGoal:
      v.job === 'Builder'
        ? 'Raise sturdy timber roofs across the town'
        : v.job === 'Guard' || v.job === 'Mercenary'
          ? 'Keep the stone bridge safe from raiders'
          : v.job === 'Farmer'
            ? 'Fill the town granary before winter frost'
            : v.job === 'Merchant'
              ? 'Grow caravan trade through the market'
              : v.job === 'Apothecary'
                ? 'Gather enough herbs to ward off fevers'
                : v.job === 'Child'
                  ? 'Grow strong and learn a craft'
                  : `Master my craft as ${JOB_DEFS[v.job].label}`,
    gossipTopic: 'The Lord’s plans to expand Aldervale into a proper market town.',
    memories: [v.lastMemory || 'Settled into daily life in Aldervale.'],
  };
}

export function updateNpcBrain(state: WorldState, v: Villager) {
  if (!v.brain) v.brain = createDefaultBrain(v);
  const food = getTotalFood(state);
  const activeBuild = state.buildings.find((b) => !b.built);
  const sickCount = state.villagers.filter((x) => x.alive && x.disease !== 'Healthy').length;

  // Mood derived from real needs & town state
  if (v.lastMemory.toLowerCase().includes('mourning')) {
    v.brain.mood = 'Grieving';
  } else if (v.sleep < 28) {
    v.brain.mood = 'Exhausted';
  } else if (v.loyalty < 32 || state.taxes.landTax > 20) {
    v.brain.mood = 'Resentful';
  } else if (v.disease !== 'Healthy' || v.hunger < 38 || v.stress > 68) {
    v.brain.mood = 'Worried';
  } else if (v.mentalHealth >= 84 && v.loyalty >= 75) {
    v.brain.mood = 'Inspired';
  } else if (activeBuild && v.job === 'Builder') {
    v.brain.mood = 'Focused';
  } else if (v.mentalHealth >= 68) {
    v.brain.mood = 'Hopeful';
  } else {
    v.brain.mood = 'Content';
  }

  // Opinion of the Lord
  v.brain.opinion =
    v.loyalty >= 84 ? 'Devoted'
      : v.loyalty >= 66 ? 'Respectful'
        : v.loyalty >= 46 ? 'Neutral'
          : v.loyalty >= 28 ? 'Wary'
            : 'Bitter';

  // Dynamic personal goal
  if (v.disease !== 'Healthy') {
    v.brain.personalGoal = `Recover from ${v.disease} with warm broth and herbs`;
  } else if (v.hunger < 45) {
    v.brain.personalGoal = 'Find enough bread to feed the household';
  } else if (state.raiders.length > 0 && (v.job === 'Guard' || v.job === 'Mercenary')) {
    v.brain.personalGoal = 'Drive the raiders back beyond the creek';
  } else if (activeBuild && (v.job === 'Builder' || v.job === 'Unassigned')) {
    v.brain.personalGoal = `Finish raising the ${activeBuild.name} (${Math.round(activeBuild.buildProgress)}%)`;
  } else if (v.unpaidSeasons > 0) {
    v.brain.personalGoal = 'Collect overdue wages from the manor steward';
  } else if (v.job === 'Farmer') {
    v.brain.personalGoal = state.season === 'Winter' ? 'Keep tools sharp until spring thaw' : 'Tend the wheat before the next storm';
  } else if (v.job === 'Merchant') {
    v.brain.personalGoal = 'Bring rich caravans to Aldervale’s square';
  } else if (v.trait === 'Ambitious') {
    v.brain.personalGoal = 'Earn a respected place in the growing town';
  } else if (v.lifeStage === 'Child') {
    v.brain.personalGoal = 'Play by the well and learn a trade soon';
  } else {
    v.brain.personalGoal = `Earn honest silver and support House ${v.surname}`;
  }

  // Dynamic town gossip topic
  if (state.raiders.length > 0) {
    v.brain.gossipTopic = 'Steel flashing near the bridge—pray the watch holds!';
  } else if (activeBuild) {
    v.brain.gossipTopic = `Everyone is watching the ${activeBuild.name} take shape.`;
  } else if (sickCount >= 2) {
    v.brain.gossipTopic = `${sickCount} folk are down with sickness; herbs are scarce.`;
  } else if (food < getLivingVillagers(state).length * 2.5) {
    v.brain.gossipTopic = 'Granary shelves look thin if winter lingers.';
  } else if (state.taxes.landTax >= 18) {
    v.brain.gossipTopic = 'Whispers at the tavern say the Lord’s taxes bite too hard.';
  } else if (state.weather === 'Storm' || state.weather === 'Snow') {
    v.brain.gossipTopic = `Rough ${state.weather.toLowerCase()} weather testing every roofbeam.`;
  } else if ((state.craftedTools ?? 0) >= 3) {
    v.brain.gossipTopic = 'Fresh iron tools from the forge have sped up town work.';
  } else {
    v.brain.gossipTopic = `Aldervale feels livelier under Lord ${state.lord.name.split(' ')[0]}.`;
  }
}

export function generateRecruits(state: WorldState): RecruitCandidate[] {
  const poolJobs: JobId[] = [
    'Farmer', 'Hunter', 'Forager', 'OxHandler', 'Blacksmith', 'Miner', 'Merchant', 'Apothecary', 'Baker', 'Tavernkeeper', 'Weaver', 'Scholar', 'Builder', 'Guard', 'Mercenary',
  ];
  const orderedJobs: JobId[] = ['Builder', Math.random() < 0.55 ? 'Mercenary' : 'Guard'];
  while (orderedJobs.length < 5) {
    const candidate = pick(poolJobs);
    if (!orderedJobs.includes(candidate) || Math.random() < 0.25) orderedJobs.push(candidate);
  }

  return orderedJobs.map((job) => {
    const isMerc = job === 'Mercenary';
    const sex: Sex = isMerc ? (Math.random() < 0.8 ? 'Male' : 'Female') : Math.random() < 0.55 ? 'Male' : 'Female';
    const talent = rollTalent(job);
    const tierBoost = talent.tier === 'Master' ? 2 : talent.tier === 'Skilled' ? 1 : 0;
    const skill = clamp(2 + Math.floor(Math.random() * 4) + tierBoost + Math.floor(state.rankIndex * 0.6), 2, 9);
    const combatSkill = isMerc ? 17 + tierBoost * 2 : job === 'Guard' ? 11 + tierBoost * 2 : 3 + Math.floor(Math.random() * 3);
    const baseFee = isMerc ? 48 : job === 'Builder' ? 32 : job === 'Scholar' || job === 'Merchant' ? 36 : 24;
    const signOnFee = Math.round(baseFee + tierBoost * 14 + skill * 2);
    const quotes = RECRUIT_QUOTES[job] ?? ['I seek honest work in a rising town, my Lord.'];
    return {
      id: uid('rec'),
      name: pick(sex === 'Male' ? MALE_NAMES : FEMALE_NAMES),
      surname: isMerc ? pick(['Vane', 'Ironhand', 'Crow', 'Kestrel', 'Storm', 'Ash']) : pick(HOUSE_SURNAMES),
      sex,
      age: isMerc ? 25 + Math.floor(Math.random() * 14) : 19 + Math.floor(Math.random() * 20),
      job,
      trait: pick(PERSONALITY_TRAITS),
      skill,
      combatSkill,
      talent,
      signOnFee,
      expectedWage: JOB_DEFS[job].baseWage,
      quote: pick(quotes),
      isMercenary: isMerc,
    };
  });
}

export function getFarmStageFromGrowth(growth: number, season: Season): FarmStage {
  if (season === 'Winter') return 'fallow';
  if (growth < 0.2) return 'plowing';
  if (growth < 0.4) return 'seeding';
  if (growth < 0.72) return 'growing';
  if (growth < 0.9) return 'ripening';
  return 'harvesting';
}

export function getFarmStageLabel(stage?: FarmStage): string {
  switch (stage) {
    case 'plowing': return 'Plowing Soil';
    case 'seeding': return 'Seeding Grain';
    case 'growing': return 'Growing Shoots';
    case 'ripening': return 'Ripening Wheat';
    case 'harvesting': return 'Harvesting Sheaves';
    case 'fallow': return 'Winter Fallow';
    default: return 'Tending Field';
  }
}

export function generateTravellingMerchant(state: WorldState): TravellingMerchant {
  const names = ['Master Halden', 'Lady Mirela', 'Peddler Corin', 'Factor Odo', 'Trader Sybilla'];
  const origins = ['Highmarch Guild', 'Southport Docks', 'Crownbridge Fair', 'Amberford Abbey', 'Redhaven'];
  const quotes = [
    'Fresh wares straight across the stone bridge—fair coin buys fine goods!',
    'Wagons are heavy, my Lord. Trade surplus grain or cloth before I roll west.',
    'Best iron, cedar, and remedies this side of the king’s road.',
  ];
  const p = (id: CommodityId, mult: number) => Math.max(1, Math.round(state.commodities[id].price * mult));
  const offers: NpcTradeOffer[] = [
    { id: uid('tr'), commodity: 'timber', mode: 'buy', unitPrice: p('timber', 0.85), maxQty: 24, remainingQty: 24, note: 'Seasoned oak discount' },
    { id: uid('tr'), commodity: 'iron', mode: 'buy', unitPrice: p('iron', 0.88), maxQty: 12, remainingQty: 12, note: 'Bulk smelter bars' },
    { id: uid('tr'), commodity: 'herbs', mode: 'buy', unitPrice: p('herbs', 0.85), maxQty: 10, remainingQty: 10, note: 'Southern apothecary bundle' },
    { id: uid('tr'), commodity: 'fish', mode: 'buy', unitPrice: p('fish', 0.82), maxQty: 16, remainingQty: 16, note: 'Salted coastal catch' },
    { id: uid('tr'), commodity: 'cloth', mode: 'sell', unitPrice: p('cloth', 1.25), maxQty: 15, remainingQty: 15, note: 'High export demand' },
    { id: uid('tr'), commodity: 'ale', mode: 'sell', unitPrice: p('ale', 1.24), maxQty: 16, remainingQty: 16, note: 'Wanted by river inns' },
    { id: uid('tr'), commodity: 'bread', mode: 'sell', unitPrice: p('bread', 1.18), maxQty: 20, remainingQty: 20, note: 'Road provisions' },
  ];
  return {
    active: true,
    name: pick(names),
    origin: pick(origins),
    daysLeft: 6,
    quote: pick(quotes),
    offers,
  };
}

export function getVillagerTradeOffers(state: WorldState, v: Villager): NpcTradeOffer[] {
  if (!v.alive || v.lifeStage === 'Child') return [];
  const price = (id: CommodityId, mult: number) => Math.max(1, Math.round(state.commodities[id].price * mult));
  const perkDeals = hasPerk(state, 'better_deals');
  const discount = (hasTalent(v, 'silver_tongue') ? 0.96 : v.loyalty > 78 ? 0.9 : v.loyalty < 35 ? 1.15 : 1) * (perkDeals ? 0.85 : 1);
  const sellBonus = (v.loyalty > 75 ? 1.12 : 1.02) * (perkDeals ? 1.16 : 1);
  const offers: NpcTradeOffer[] = [];

  if (v.job === 'Farmer') {
    offers.push(
      { id: `${v.id}_g_b`, commodity: 'grain', mode: 'buy', unitPrice: price('grain', 0.82 * discount), maxQty: 18, remainingQty: 18, note: 'Farmstead surplus' },
      { id: `${v.id}_t_s`, commodity: 'timber', mode: 'sell', unitPrice: price('timber', 1.12 * sellBonus), maxQty: 10, remainingQty: 10, note: 'Fence & barn repairs' },
      { id: `${v.id}_b_s`, commodity: 'bread', mode: 'sell', unitPrice: price('bread', 1.08 * sellBonus), maxQty: 10, remainingQty: 10, note: 'Field lunch loaves' },
    );
  } else if (v.job === 'Fisher') {
    offers.push(
      { id: `${v.id}_f_b`, commodity: 'fish', mode: 'buy', unitPrice: price('fish', 0.8 * discount), maxQty: 14, remainingQty: 14, note: 'Fresh creek catch' },
      { id: `${v.id}_a_s`, commodity: 'ale', mode: 'sell', unitPrice: price('ale', 1.14 * sellBonus), maxQty: 8, remainingQty: 8, note: 'Warmth by the river' },
    );
  } else if (v.job === 'Hunter') {
    offers.push(
      { id: `${v.id}_mt_b`, commodity: 'meat', mode: 'buy', unitPrice: price('meat', 0.82 * discount), maxQty: 12, remainingQty: 12, note: 'Smoked venison cuts' },
      { id: `${v.id}_lt_b`, commodity: 'leather', mode: 'buy', unitPrice: price('leather', 0.84 * discount), maxQty: 10, remainingQty: 10, note: 'Cured deer hides' },
    );
  } else if (v.job === 'Forager') {
    offers.push(
      { id: `${v.id}_br_b2`, commodity: 'berries', mode: 'buy', unitPrice: price('berries', 0.8 * discount), maxQty: 16, remainingQty: 16, note: 'Woodland berry baskets' },
      { id: `${v.id}_hb_b3`, commodity: 'herbs', mode: 'buy', unitPrice: price('herbs', 0.84 * discount), maxQty: 10, remainingQty: 10, note: 'Wild roots & sage' },
    );
  } else if (v.job === 'OxHandler') {
    offers.push(
      { id: `${v.id}_gr_s3`, commodity: 'grain', mode: 'sell', unitPrice: price('grain', 1.12 * sellBonus), maxQty: 12, remainingQty: 12, note: 'Draft ox feed' },
      { id: `${v.id}_tm_b2`, commodity: 'timber', mode: 'buy', unitPrice: price('timber', 0.84 * discount), maxQty: 14, remainingQty: 14, note: 'Hauled oak logs' },
    );
  } else if (v.job === 'Woodcutter') {
    offers.push(
      { id: `${v.id}_tm_b`, commodity: 'timber', mode: 'buy', unitPrice: price('timber', 0.8 * discount), maxQty: 18, remainingQty: 18, note: 'Fresh felled logs' },
      { id: `${v.id}_fw_b`, commodity: 'firewood', mode: 'buy', unitPrice: price('firewood', 0.78 * discount), maxQty: 18, remainingQty: 18, note: 'Split hearth logs' },
      { id: `${v.id}_f_s`, commodity: 'fish', mode: 'sell', unitPrice: price('fish', 1.1 * sellBonus), maxQty: 10, remainingQty: 10, note: 'Woodland supper' },
    );
  } else if (v.job === 'Miner') {
    offers.push(
      { id: `${v.id}_st_b`, commodity: 'stone', mode: 'buy', unitPrice: price('stone', 0.82 * discount), maxQty: 14, remainingQty: 14, note: 'Cut quarry ashlar' },
      { id: `${v.id}_ir_b`, commodity: 'iron', mode: 'buy', unitPrice: price('iron', 0.88 * discount), maxQty: 8, remainingQty: 8, note: 'Rich hillside vein' },
      { id: `${v.id}_al_s`, commodity: 'ale', mode: 'sell', unitPrice: price('ale', 1.15 * sellBonus), maxQty: 8, remainingQty: 8, note: 'Quarry thirst' },
    );
  } else if (v.job === 'Baker') {
    offers.push(
      { id: `${v.id}_br_b`, commodity: 'bread', mode: 'buy', unitPrice: price('bread', 0.86 * discount), maxQty: 14, remainingQty: 14, note: 'Oven-warm loaves' },
      { id: `${v.id}_gr_s`, commodity: 'grain', mode: 'sell', unitPrice: price('grain', 1.14 * sellBonus), maxQty: 18, remainingQty: 18, note: 'Milling flour stock' },
    );
  } else if (v.job === 'Blacksmith') {
    offers.push(
      { id: `${v.id}_ir_b2`, commodity: 'iron', mode: 'buy', unitPrice: price('iron', 0.9 * discount), maxQty: 10, remainingQty: 10, note: 'Tempered ingots' },
      { id: `${v.id}_tm_s`, commodity: 'timber', mode: 'sell', unitPrice: price('timber', 1.1 * sellBonus), maxQty: 12, remainingQty: 12, note: 'Forge charcoal fuel' },
    );
  } else if (v.job === 'Merchant') {
    offers.push(
      { id: `${v.id}_cl_b`, commodity: 'cloth', mode: 'buy', unitPrice: price('cloth', 0.86 * discount), maxQty: 10, remainingQty: 10, note: 'Guild stall bolts' },
      { id: `${v.id}_hb_b`, commodity: 'herbs', mode: 'buy', unitPrice: price('herbs', 0.88 * discount), maxQty: 8, remainingQty: 8, note: 'Caravan remedies' },
      { id: `${v.id}_wl_s`, commodity: 'wool', mode: 'sell', unitPrice: price('wool', 1.15 * sellBonus), maxQty: 12, remainingQty: 12, note: 'Bartered stock' },
    );
  } else if (v.job === 'Tavernkeeper') {
    offers.push(
      { id: `${v.id}_al_b`, commodity: 'ale', mode: 'buy', unitPrice: price('ale', 0.85 * discount), maxQty: 12, remainingQty: 12, note: 'Spiced kegs' },
      { id: `${v.id}_fi_s`, commodity: 'fish', mode: 'sell', unitPrice: price('fish', 1.16 * sellBonus), maxQty: 10, remainingQty: 10, note: 'Tavern stew pot' },
    );
  } else if (v.job === 'Apothecary') {
    offers.push(
      { id: `${v.id}_hb_b2`, commodity: 'herbs', mode: 'buy', unitPrice: price('herbs', 0.82 * discount), maxQty: 10, remainingQty: 10, note: 'Dried willow & sage' },
      { id: `${v.id}_cl_s`, commodity: 'cloth', mode: 'sell', unitPrice: price('cloth', 1.16 * sellBonus), maxQty: 8, remainingQty: 8, note: 'Bandages & wraps' },
    );
  } else if (v.job === 'Weaver') {
    offers.push(
      { id: `${v.id}_wl_b`, commodity: 'wool', mode: 'buy', unitPrice: price('wool', 0.82 * discount), maxQty: 12, remainingQty: 12, note: 'Carded fleece' },
      { id: `${v.id}_cl_b2`, commodity: 'cloth', mode: 'buy', unitPrice: price('cloth', 0.85 * discount), maxQty: 8, remainingQty: 8, note: 'Woven bolts' },
    );
  } else {
    offers.push(
      { id: `${v.id}_gr_s2`, commodity: 'grain', mode: 'sell', unitPrice: price('grain', 1.08 * sellBonus), maxQty: 8, remainingQty: 8, note: 'Household larder' },
    );
  }
  return offers;
}

export function hydrateWorldState(state: WorldState): WorldState {
  state.particles = [];
  state.floatingTexts = [];
  if (typeof state.craftedTools !== 'number') state.craftedTools = 2;
  if (typeof state.recruitRefreshCost !== 'number') state.recruitRefreshCost = 12;

  // Backfill any newly added commodities (fish, meat, berries, firewood, leather) for older saved games
  (Object.keys(COMMODITY_META) as CommodityId[]).forEach((cid) => {
    if (!state.commodities[cid]) {
      const meta = COMMODITY_META[cid];
      state.commodities[cid] = {
        id: cid,
        label: meta.label,
        stock: meta.startStock,
        price: meta.basePrice,
        basePrice: meta.basePrice,
        trend: 0,
        history: [meta.basePrice, meta.basePrice, meta.basePrice],
      };
    }
  });

  // Backfill Manor Lords systems on saved games
  if (typeof state.regionalWealth !== 'number') state.regionalWealth = 85;
  if (typeof state.influence !== 'number') state.influence = 60;
  if (typeof state.settlementLevel !== 'number') state.settlementLevel = 2;
  if (typeof state.devPoints !== 'number') state.devPoints = 1;
  if (!Array.isArray(state.unlockedPerks)) state.unlockedPerks = [];
  if (!Array.isArray(state.policies)) state.policies = [];
  if (!state.livestock) state.livestock = { oxen: 1, sheep: 2, horses: 0 };
  if (!state.militiaStance) state.militiaStance = 'work';
  if (typeof state.retinueTier !== 'number') state.retinueTier = 1;
  if (!Array.isArray(state.tradeRoutes) || state.tradeRoutes.length === 0) {
    state.tradeRoutes = INITIAL_TRADE_ROUTES.map((r) => ({ ...r }));
  }
  if (!Array.isArray(state.banditCamps)) {
    state.banditCamps = INITIAL_BANDIT_CAMPS.map((c) => ({ ...c }));
  }
  if (typeof state.approval !== 'number') {
    state.approval = computeApproval(state);
  }

  if (!Array.isArray(state.recruits) || state.recruits.length === 0) {
    state.recruits = generateRecruits(state);
  }
  if (!state.travellingMerchant) {
    state.travellingMerchant = generateTravellingMerchant(state);
  }
  for (const v of state.villagers) {
    if (!Array.isArray(v.talents) || v.talents.length === 0) {
      v.talents = v.lifeStage === 'Child' ? [] : [rollTalent(v.job)];
    }
    if (!v.brain) {
      v.brain = createDefaultBrain(v);
    } else if (!Array.isArray(v.brain.memories)) {
      v.brain.memories = [v.lastMemory || 'Tending daily duties in Aldervale.'];
    }
    if (typeof v.socialCooldown !== 'number') v.socialCooldown = Math.random() * 8;
  }
  for (const b of state.buildings) {
    if (typeof b.buildProgress !== 'number') b.buildProgress = b.built ? 100 : 10;
    if (b.type === 'farm' && !b.farmStage) {
      b.farmStage = getFarmStageFromGrowth(b.cropGrowth ?? 0.45, state.season);
    }
    if (b.type === 'cottage' && !b.burgageExtension) {
      b.burgageExtension = 'none';
    }
  }
  return state;
}

export function addChronicle(
  state: WorldState,
  category: WorldState['chronicle'][0]['category'],
  text: string
) {
  state.chronicle.unshift({
    id: uid('chr'),
    year: state.year,
    season: state.season,
    day: state.day,
    category,
    text,
  });
  if (state.chronicle.length > 70) {
    state.chronicle.length = 70;
  }
}

export function spawnFloatingText(
  state: WorldState,
  x: number,
  y: number,
  text: string,
  color = '#f5d78e'
) {
  state.floatingTexts.push({
    x,
    y,
    vy: -28,
    text,
    color,
    life: 0,
    maxLife: 1.5,
  });
}

export function spawnParticles(
  state: WorldState,
  x: number,
  y: number,
  kind: WorldState['particles'][0]['kind'],
  count: number,
  color: string
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = kind === 'spark' || kind === 'blood' ? 28 + Math.random() * 55 : 10 + Math.random() * 24;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (kind === 'coin' || kind === 'heart' ? 25 : 8),
      life: 0,
      maxLife: kind === 'smoke' ? 2.4 + Math.random() * 1.2 : 0.55 + Math.random() * 0.45,
      size: kind === 'smoke' ? 5 + Math.random() * 5 : 2.5 + Math.random() * 2.5,
      color,
      kind,
    });
  }
}

export function getLivingVillagers(state: WorldState): Villager[] {
  return state.villagers.filter((v) => v.alive);
}

export function getHousingCapacity(state: WorldState): number {
  return state.buildings.reduce((sum, b) => (b.built ? sum + b.capacity : sum), 0);
}

export function getVillageMorale(state: WorldState): number {
  const living = getLivingVillagers(state);
  if (living.length === 0) return 50;
  const avg = living.reduce((s, v) => s + v.mentalHealth * 0.55 + v.loyalty * 0.45, 0) / living.length;
  return Math.round(clamp(avg, 0, 100));
}

export function hasPerk(state: WorldState, id: DevPerkId): boolean {
  return Boolean(state.unlockedPerks?.includes(id));
}

export function hasPolicy(state: WorldState, id: PolicyId): boolean {
  return Boolean(state.policies?.includes(id));
}

export function getFoodVarietyCount(state: WorldState): number {
  const foods: CommodityId[] = ['bread', 'grain', 'fish', 'meat', 'berries'];
  return foods.filter((k) => (state.commodities[k]?.stock ?? 0) >= 1).length;
}

export function getMarketFulfillment(state: WorldState): {
  foodVariety: number;
  hasFirewood: boolean;
  hasClothing: boolean;
  hasChapel: boolean;
  hasTavern: boolean;
  marketPct: number;
} {
  const foodVariety = getFoodVarietyCount(state);
  const hasFirewood = (state.commodities.firewood?.stock ?? 0) >= 2;
  const hasClothing = (state.commodities.cloth?.stock ?? 0) >= 2;
  const hasChapel = state.buildings.some((b) => b.built && b.type === 'chapel');
  const hasTavern = state.buildings.some((b) => b.built && b.type === 'tavern') && (state.commodities.ale?.stock ?? 0) >= 1;
  const score =
    (foodVariety >= 1 ? 20 : 0) +
    (foodVariety >= 2 ? 15 : 0) +
    (foodVariety >= 3 ? 10 : 0) +
    (hasFirewood ? 20 : 0) +
    (hasClothing ? 15 : 0) +
    (hasChapel ? 10 : 0) +
    (hasTavern ? 10 : 0);
  return { foodVariety, hasFirewood, hasClothing, hasChapel, hasTavern, marketPct: Math.min(100, score) };
}

export function computeApproval(state: WorldState): number {
  const mf = getMarketFulfillment(state);
  let score = 42;
  score += Math.min(18, mf.foodVariety * 4.5);
  if (mf.hasFirewood) score += 8;
  else score -= 12;
  if (mf.hasClothing) score += 7;
  if (mf.hasChapel) score += 7;
  if (mf.hasTavern) score += 8;
  if (state.taxes.landTax > 15) score -= (state.taxes.landTax - 15) * 1.1;
  else if (state.taxes.landTax < 8) score += 4;
  if (hasPolicy(state, 'strict_fasting')) score -= 5;
  if (hasPolicy(state, 'ale_subsidy') && (state.commodities.ale?.stock ?? 0) >= 1) score += 7;
  if (state.unrest > 45) score -= (state.unrest - 45) * 0.45;
  if (state.raiders.length > 0) score -= 8;
  return Math.round(clamp(score, 5, 100));
}

export function getTotalFood(state: WorldState): number {
  return Math.round(
    state.commodities.grain.stock * 0.65 +
    state.commodities.bread.stock +
    (state.commodities.fish?.stock ?? 0) * 0.85 +
    (state.commodities.meat?.stock ?? 0) * 1.1 +
    (state.commodities.berries?.stock ?? 0) * 0.75
  );
}

export function getGuardCount(state: WorldState): { guards: number; mercenaries: number; totalPower: number } {
  const living = getLivingVillagers(state);
  const smithyBonus = state.buildings.some((b) => b.built && b.type === 'smithy') ? 1.25 : 1;
  const barracksBonus = state.buildings.some((b) => b.built && b.type === 'barracks') ? 1.2 : 1;
  const retinueBonus = 1 + ((state.retinueTier ?? 1) - 1) * 0.25;
  const armorerBonus = hasPerk(state, 'armorers') ? 1.35 : 1;
  const stanceBonus = state.militiaStance === 'rally' ? 1.2 : 1;
  let guards = 0;
  let mercenaries = 0;
  let totalPower = 0;
  for (const v of living) {
    const eyeMult = getTalentBonus(v, 'sharp_eye');
    if (v.job === 'Guard') {
      guards++;
      totalPower += v.combatSkill * smithyBonus * barracksBonus * retinueBonus * armorerBonus * stanceBonus * eyeMult;
    } else if (v.job === 'Mercenary') {
      mercenaries++;
      totalPower += v.combatSkill * 1.35 * smithyBonus * barracksBonus * retinueBonus * armorerBonus * stanceBonus * eyeMult;
    }
  }
  return { guards, mercenaries, totalPower: Math.round(totalPower) };
}

export function getEffectiveLoanRate(state: WorldState): number {
  const hasBank = state.buildings.some((b) => b.built && b.type === 'bank');
  const creditDiscount = ((state.creditRating - 550) / 300) * 0.04;
  return clamp((hasBank ? 0.075 : 0.11) - creditDiscount, 0.045, 0.16);
}

export function getDepositYieldRate(state: WorldState): number {
  const hasBank = state.buildings.some((b) => b.built && b.type === 'bank');
  return hasBank ? 0.05 : 0.025;
}

function createVillager(
  partial: Partial<Villager> & { surname: string; homeId: string; sex: Sex; age: number; year: number }
): Villager {
  const name = partial.name ?? pick(partial.sex === 'Male' ? MALE_NAMES : FEMALE_NAMES);
  const lifeStage = getLifeStage(partial.age);
  const job: JobId = lifeStage === 'Child' ? 'Child' : partial.job ?? 'Unassigned';
  const def = JOB_DEFS[job];
  const isMerc = job === 'Mercenary';
  const v: Villager = {
    id: partial.id ?? uid('vil'),
    name,
    surname: partial.surname,
    sex: partial.sex,
    age: partial.age,
    birthYear: partial.year - Math.floor(partial.age),
    lifeStage,
    alive: true,
    job,
    skill: partial.skill ?? (lifeStage === 'Child' ? 1 : 2 + Math.floor(Math.random() * 3)),
    skillXp: 0,
    wage: def.baseWage,
    wealth: partial.wealth ?? (lifeStage === 'Child' ? 0 : 8 + Math.floor(Math.random() * 16)),
    trait: partial.trait ?? pick(PERSONALITY_TRAITS),
    appearance: partial.appearance ?? {
      skin: pick(SKIN_TONES),
      hair: pick(HAIR_COLORS),
      tunic: isMerc ? '#592c27' : job === 'Guard' ? '#3a4a5e' : pick(TUNIC_COLORS),
      cloak: isMerc ? '#2d2320' : undefined,
    },
    hunger: partial.hunger ?? 74 + Math.random() * 20,
    sleep: partial.sleep ?? 76 + Math.random() * 20,
    stress: partial.stress ?? 14 + Math.random() * 16,
    health: partial.health ?? 92 + Math.random() * 8,
    mentalHealth: partial.mentalHealth ?? 68 + Math.random() * 20,
    disease: partial.disease ?? 'Healthy',
    diseaseDays: 0,
    mentalState: 'Content',
    loyalty: partial.loyalty ?? 62 + Math.random() * 18,
    unpaidSeasons: 0,
    homeId: partial.homeId,
    workplaceId: partial.workplaceId,
    spouseId: partial.spouseId,
    fatherId: partial.fatherId,
    motherId: partial.motherId,
    childrenIds: partial.childrenIds ?? [],
    combatSkill: partial.combatSkill ?? (isMerc ? 16 : job === 'Guard' ? 10 : 3),
    isMercenary: isMerc,
    attackCooldown: 0,
    x: partial.x ?? 720 + (Math.random() - 0.5) * 140,
    y: partial.y ?? 480 + (Math.random() - 0.5) * 90,
    targetX: partial.x ?? 720,
    targetY: partial.y ?? 480,
    speed: 44 + Math.random() * 12,
    facing: 1,
    walkPhase: Math.random() * Math.PI * 2,
    activity: 'Settling into the morning',
    speechTimer: 0,
    hitFlash: 0,
    talents: partial.talents ?? (lifeStage === 'Child' ? [] : [rollTalent(job)]),
    lastMemory: partial.lastMemory ?? 'Tending daily duties in Aldervale.',
    chatHistory: [],
    socialCooldown: 4 + Math.random() * 10,
  };
  v.brain = partial.brain ?? createDefaultBrain(v);
  return v;
}

function makeBuilding(id: string, type: BuildingType, x: number, y: number, name?: string, ownerHouse?: string): Building {
  const bp = BUILDING_BLUEPRINTS[type];
  return {
    id,
    type,
    name: name ?? bp.label,
    x,
    y,
    width: bp.width,
    height: bp.height,
    level: 1,
    built: true,
    buildProgress: 100,
    ownerHouse,
    businessBalance: type === 'market' || type === 'tavern' || type === 'bakery' ? 28 : 10,
    seasonalRevenue: 0,
    seasonalExpenses: 0,
    capacity: bp.capacity,
    smokePhase: Math.random() * Math.PI * 2,
    workerSlots: bp.workerSlots,
    jobProvided: bp.jobProvided,
    cropGrowth: type === 'farm' ? 0.12 : undefined,
    farmStage: type === 'farm' ? 'plowing' : undefined,
    farmCycleTimer: type === 'farm' ? 0 : undefined,
  };
}

export function createInitialState(): WorldState {
  const commodities = {} as Record<CommodityId, CommodityState>;
  (Object.keys(COMMODITY_META) as CommodityId[]).forEach((id) => {
    const meta = COMMODITY_META[id];
    commodities[id] = {
      id,
      label: meta.label,
      stock: meta.startStock,
      price: meta.basePrice,
      basePrice: meta.basePrice,
      trend: 0,
      history: [meta.basePrice, meta.basePrice, meta.basePrice],
    };
  });

  // Curated village layout matching our pastoral river-valley aesthetic
  const manor = makeBuilding('bld_manor', 'manor', 1125, 215, 'Aldervale Manor', 'Alder');
  const townhall = makeBuilding('bld_townhall', 'townhall', 822, 290, 'Aldervale Townhall', 'Alder');
  const cottage1 = makeBuilding('bld_cot_1', 'cottage', 725, 405, 'Oakley Burgage', 'Oakley');
  cottage1.burgageExtension = 'vegetables';
  const cottage2 = makeBuilding('bld_cot_2', 'cottage', 885, 420, 'Hargrave Burgage', 'Hargrave');
  cottage2.burgageExtension = 'none';
  const cottage3 = makeBuilding('bld_cot_3', 'cottage', 695, 585, 'Briar Burgage', 'Briar');
  cottage3.burgageExtension = 'chickens';
  const farm1 = makeBuilding('bld_farm_1', 'farm', 265, 360, 'Westbrook Wheatfield', 'Oakley');
  farm1.cropGrowth = 0.08;
  farm1.farmStage = 'plowing';
  const farm2 = makeBuilding('bld_farm_2', 'farm', 250, 560, 'Riverbend Rye', 'Briar');
  farm2.cropGrowth = 0.78;
  farm2.farmStage = 'ripening';
  const fishingHut = makeBuilding('bld_fish_1', 'fishing_hut', 575, 595, 'Reedbank Fishing Hut', 'Larkin');
  const timberMill = makeBuilding('bld_mill', 'timber_mill', 260, 175, 'Northpine Sawmill', 'Blackwood');
  const bakery = makeBuilding('bld_bakery', 'bakery', 790, 520, 'Warm Hearth Bakery', 'Miller');
  const tavern = makeBuilding('bld_tavern', 'tavern', 965, 540, 'The Brass Lantern Inn', 'Hargrave');
  const watchtower = makeBuilding('bld_tower', 'watchtower', 1020, 325, 'Eastgate Watchtower');
  const chapel = makeBuilding('bld_chapel', 'chapel', 985, 240, 'St. Jude’s Chapel');

  const buildings: Building[] = [
    manor, townhall, cottage1, cottage2, cottage3, farm1, farm2, fishingHut, timberMill, bakery, tavern, watchtower, chapel,
  ];

  // Open build plots placed harmoniously across the valley
  const plots: BuildPlot[] = [
    { id: 'plot_1', x: 185, y: 720, zone: 'farmland' },
    { id: 'plot_2', x: 380, y: 695, zone: 'farmland' },
    { id: 'plot_3', x: 405, y: 245, zone: 'forest' },
    { id: 'plot_4', x: 675, y: 260, zone: 'village' },
    { id: 'plot_5', x: 635, y: 335, zone: 'village' },
    { id: 'plot_6', x: 1125, y: 405, zone: 'hill' },
    { id: 'plot_7', x: 1155, y: 530, zone: 'village' },
    { id: 'plot_8', x: 1090, y: 645, zone: 'village' },
    { id: 'plot_9', x: 860, y: 655, zone: 'village' },
    { id: 'plot_10', x: 730, y: 720, zone: 'village' },
    { id: 'plot_11', x: 1255, y: 345, zone: 'hill' },
    { id: 'plot_12', x: 1275, y: 590, zone: 'village' },
    { id: 'plot_13', x: 1275, y: 470, zone: 'village' },
    { id: 'plot_14', x: 365, y: 455, zone: 'farmland' },
  ];

  // Founding families with real parent-child & spouse relationships
  const v1 = createVillager({
    id: 'v_rowan', name: 'Rowan', surname: 'Oakley', sex: 'Male', age: 34, year: 1242,
    job: 'Farmer', homeId: cottage1.id, workplaceId: farm1.id, trait: 'Industrious',
    talents: [{ id: 'green_thumb', tier: 'Skilled' }],
    x: 680, y: 430, spouseId: 'v_edith', childrenIds: ['v_hal'],
  });
  const v2 = createVillager({
    id: 'v_edith', name: 'Edith', surname: 'Oakley', sex: 'Female', age: 31, year: 1242,
    job: 'Baker', homeId: cottage1.id, workplaceId: bakery.id, trait: 'Kind',
    talents: [{ id: 'hearth_keeper', tier: 'Skilled' }],
    x: 775, y: 515, spouseId: 'v_rowan', childrenIds: ['v_hal'],
  });
  const v3 = createVillager({
    id: 'v_hal', name: 'Hal', surname: 'Oakley', sex: 'Male', age: 8, year: 1242,
    job: 'Child', homeId: cottage1.id, fatherId: 'v_rowan', motherId: 'v_edith',
    talents: [],
    trait: 'Jovial', x: 735, y: 455,
  });

  const v4 = createVillager({
    id: 'v_garrick', name: 'Garrick', surname: 'Hargrave', sex: 'Male', age: 38, year: 1242,
    job: 'Guard', homeId: cottage2.id, workplaceId: watchtower.id, trait: 'Stoic',
    talents: [{ id: 'sharp_eye', tier: 'Skilled' }],
    combatSkill: 13, x: 960, y: 365, spouseId: 'v_mabel', childrenIds: ['v_clara'],
  });
  const v5 = createVillager({
    id: 'v_mabel', name: 'Mabel', surname: 'Hargrave', sex: 'Female', age: 35, year: 1242,
    job: 'Tavernkeeper', homeId: cottage2.id, workplaceId: tavern.id, trait: 'Jovial',
    talents: [{ id: 'hearth_keeper', tier: 'Common' }],
    x: 940, y: 525, spouseId: 'v_garrick', childrenIds: ['v_clara'],
  });
  const v6 = createVillager({
    id: 'v_clara', name: 'Clara', surname: 'Hargrave', sex: 'Female', age: 15, year: 1242,
    job: 'Merchant', homeId: cottage2.id, fatherId: 'v_garrick', motherId: 'v_mabel',
    talents: [{ id: 'silver_tongue', tier: 'Skilled' }],
    trait: 'Ambitious', x: 870, y: 485,
  });

  const v7 = createVillager({
    id: 'v_cedric', name: 'Cedric', surname: 'Briar', sex: 'Male', age: 42, year: 1242,
    job: 'Farmer', homeId: cottage3.id, workplaceId: farm2.id, trait: 'Loyal',
    talents: [{ id: 'iron_will', tier: 'Common' }],
    x: 420, y: 560, spouseId: 'v_agnes', childrenIds: ['v_nora'],
  });
  const v8 = createVillager({
    id: 'v_agnes', name: 'Agnes', surname: 'Briar', sex: 'Female', age: 39, year: 1242,
    job: 'Apothecary', homeId: cottage3.id, workplaceId: chapel.id, trait: 'Devout',
    talents: [{ id: 'healers_touch', tier: 'Master' }],
    x: 960, y: 295, spouseId: 'v_cedric', childrenIds: ['v_nora'],
  });
  const v9 = createVillager({
    id: 'v_nora', name: 'Nora', surname: 'Briar', sex: 'Female', age: 20, year: 1242,
    job: 'Weaver', homeId: cottage3.id, fatherId: 'v_cedric', motherId: 'v_agnes',
    talents: [{ id: 'quick_learner', tier: 'Skilled' }],
    trait: 'Industrious', x: 710, y: 600,
  });

  const v10 = createVillager({
    id: 'v_bram', name: 'Bram', surname: 'Blackwood', sex: 'Male', age: 29, year: 1242,
    job: 'Builder', homeId: cottage3.id, trait: 'Industrious',
    talents: [{ id: 'master_builder', tier: 'Skilled' }],
    x: 785, y: 445,
    lastMemory: 'Arrived with his oak mallet ready to raise Aldervale into a town.',
  });
  const v11 = createVillager({
    id: 'v_willem', name: 'Willem', surname: 'Miller', sex: 'Male', age: 58, year: 1242,
    job: 'Scholar', homeId: cottage2.id, workplaceId: chapel.id, trait: 'Devout',
    talents: [{ id: 'natural_leader', tier: 'Master' }],
    x: 990, y: 310, lastMemory: 'Remembers the frost of 1218 and the old bridge dedication.',
  });
  const v12 = createVillager({
    id: 'v_doran', name: 'Doran', surname: 'Redstone', sex: 'Male', age: 26, year: 1242,
    job: 'Miner', homeId: cottage1.id, trait: 'Bitter',
    talents: [{ id: 'stoneborn', tier: 'Skilled' }],
    x: 1090, y: 280,
  });

  const lord: LordMember = {
    id: 'lord_1',
    name: 'Edmund Alder',
    houseName: 'Alder',
    sex: 'Male',
    age: 34,
    generation: 1,
    title: 'Lord of Aldervale',
    alive: true,
    reignStartYear: 1242,
    trait: 'Steward of the Realm',
    spouseName: 'Lady Beatrice Alder',
    heirName: 'Julian Alder',
    heirAge: 10,
    childrenCount: 2,
    legacyNote: 'First hereditary holder of the river charter.',
  };

  const state: WorldState = {
    version: 1,
    screen: 'TITLE',
    year: 1242,
    season: 'Spring',
    day: 1,
    hour: 7.5,
    totalDays: 1,
    speed: 1,

    weather: 'Clear',
    temperatureC: 15,
    soilMoisture: 72,

    treasury: 240,
    bankDeposit: 40,
    creditRating: 660,
    loans: [],
    taxes: {
      landTax: 10,
      marketTariff: 8,
      hearthTax: 3,
      rationAllowance: 'Standard',
    },

    commodities,
    seasonalTaxRevenue: 0,
    seasonalWagesPaid: 0,
    seasonalTradeNet: 0,
    lastDecree: 'Spring Charter reaffirmed across the valley.',

    unrest: 12,
    prestige: 45,
    rankIndex: 0,
    festivalCooldown: 0,

    lord,
    dynastyHistory: [],

    villagers: [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11, v12],
    buildings,
    plots,
    raiders: [],
    raidWarningTimer: 0,
    raidBannerText: '',

    chronicle: [
      {
        id: 'chr_init_1',
        year: 1242,
        season: 'Spring',
        day: 1,
        category: 'lineage',
        text: 'Lord Edmund Alder assumes stewardship of Aldervale Manor. Four founding families pledge fealty.',
      },
      {
        id: 'chr_init_2',
        year: 1242,
        season: 'Spring',
        day: 1,
        category: 'weather',
        text: 'Mild spring rains swell the creek and soften the Westbrook wheatfields.',
      },
    ],
    activeEvent: null,
    lastOutcome: null,

    particles: [],
    floatingTexts: [],
    hitstopTimer: 0,
    shakeIntensity: 0,

    selectedVillagerId: null,
    selectedPlotId: null,
    buildModeType: null,
    caravanTimer: 12,
    totalBirths: 0,
    totalDeaths: 0,
    raidsRepelled: 0,
    score: 100,
    craftedTools: 2,
    recruits: [],
    recruitRefreshCost: 12,

    approval: 64,
    regionalWealth: 95,
    influence: 65,
    settlementLevel: 2,
    devPoints: 1,
    unlockedPerks: [],
    policies: [],
    livestock: { oxen: 1, sheep: 2, horses: 0 },
    militiaStance: 'work',
    retinueTier: 1,
    tradeRoutes: INITIAL_TRADE_ROUTES.map((r) => ({ ...r })),
    banditCamps: INITIAL_BANDIT_CAMPS.map((c) => ({ ...c })),
  };

  // Add starting fisherman down at Reedbank Fishing Hut
  const fisher = createVillager({
    id: 'v_tobias', name: 'Tobias', surname: 'Larkin', sex: 'Male', age: 33, year: 1242,
    job: 'Fisher', homeId: cottage3.id, workplaceId: fishingHut.id, trait: 'Stoic',
    talents: [{ id: 'quick_learner', tier: 'Common' }],
    x: 590, y: 585,
    lastMemory: 'Tending his cedar rowboat and trout nets below the stone bridge.',
  });
  state.villagers.push(fisher);

  state.recruits = generateRecruits(state);
  state.travellingMerchant = generateTravellingMerchant(state);
  return state;
}

function chooseWeatherForSeason(season: Season): { weather: WeatherType; temp: number; moistureDelta: number } {
  const r = Math.random();
  if (season === 'Spring') {
    if (r < 0.45) return { weather: 'Clear', temp: 15, moistureDelta: -2 };
    if (r < 0.8) return { weather: 'Rain', temp: 11, moistureDelta: 14 };
    return { weather: 'Overcast', temp: 13, moistureDelta: 3 };
  }
  if (season === 'Summer') {
    if (r < 0.5) return { weather: 'Clear', temp: 24, moistureDelta: -6 };
    if (r < 0.72) return { weather: 'Drought', temp: 31, moistureDelta: -14 };
    if (r < 0.9) return { weather: 'Rain', temp: 19, moistureDelta: 12 };
    return { weather: 'Storm', temp: 18, moistureDelta: 18 };
  }
  if (season === 'Autumn') {
    if (r < 0.35) return { weather: 'Clear', temp: 12, moistureDelta: -3 };
    if (r < 0.65) return { weather: 'Overcast', temp: 9, moistureDelta: 2 };
    if (r < 0.88) return { weather: 'Rain', temp: 7, moistureDelta: 12 };
    return { weather: 'Frost', temp: 2, moistureDelta: -4 };
  }
  // Winter
  if (r < 0.4) return { weather: 'Snow', temp: -4, moistureDelta: 5 };
  if (r < 0.75) return { weather: 'Frost', temp: -7, moistureDelta: -2 };
  if (r < 0.92) return { weather: 'Overcast', temp: -1, moistureDelta: 1 };
  return { weather: 'Storm', temp: -9, moistureDelta: 6 };
}

function getBuildingAnchor(state: WorldState, b?: Building): { x: number; y: number } {
  if (!b) return { x: 830, y: 470 };
  return {
    x: b.x + (Math.random() - 0.5) * Math.min(48, b.width * 0.55),
    y: b.y + b.height * 0.45 + (Math.random() - 0.5) * 18,
  };
}

function findWorkplace(state: WorldState, v: Villager): Building | undefined {
  const def = JOB_DEFS[v.job];
  if (def.buildingType) {
    const exact = state.buildings.find((b) => b.built && b.type === def.buildingType);
    if (exact) return exact;
  }
  return state.buildings.find((b) => b.built && b.type === 'manor');
}

function assignDailyTarget(state: WorldState, v: Villager) {
  // Raiders override normal schedules for guards
  if (state.raiders.length > 0 && (v.job === 'Guard' || v.job === 'Mercenary')) {
    let nearest = state.raiders[0];
    let bestD = Infinity;
    for (const r of state.raiders) {
      const d = Math.hypot(r.x - v.x, r.y - v.y);
      if (d < bestD) {
        bestD = d;
        nearest = r;
      }
    }
    v.targetX = nearest.x;
    v.targetY = nearest.y;
    v.activity = `Defending against ${nearest.name}`;
    return;
  }

  // Night sleep
  if (state.hour >= 21 || state.hour < 6 || v.sleep < 22) {
    const home = state.buildings.find((b) => b.id === v.homeId);
    const p = getBuildingAnchor(state, home);
    v.targetX = p.x;
    v.targetY = p.y;
    v.activity = v.disease !== 'Healthy' ? 'Resting in bed (sick)' : 'Sleeping at home';
    return;
  }

  // Sick villagers seek chapel/apothecary or rest at home
  if (v.disease === 'Plague' || v.disease === 'Fever') {
    const apoth = state.buildings.find((b) => b.built && (b.type === 'apothecary' || b.type === 'chapel'));
    const p = getBuildingAnchor(state, apoth);
    v.targetX = p.x;
    v.targetY = p.y;
    v.activity = `Seeking cure for ${v.disease}`;
    return;
  }

  // Guards respond to Militia Rally Stance or patrol roads & bridge
  if (v.job === 'Guard' || v.job === 'Mercenary') {
    if (state.militiaStance === 'rally') {
      v.targetX = 830 + (Math.random() - 0.5) * 44;
      v.targetY = 465 + (Math.random() - 0.5) * 36;
      v.activity = 'Rallied under Lord’s banner';
      return;
    }
    const patrols =
      state.militiaStance === 'patrol'
        ? [
            { x: 460, y: 465, label: 'Securing outer west bridgehead' },
            { x: 1090, y: 390, label: 'Patrolling ridge approach' },
            { x: 840, y: 630, label: 'Sweeping southern timber lane' },
            { x: 1125, y: 245, label: 'Guarding manor hill road' },
          ]
        : [
            { x: 525, y: 465, label: 'Guarding the stone bridge' },
            { x: 1005, y: 345, label: 'Patrolling watchtower lane' },
            { x: 865, y: 465, label: 'Walking the market green' },
            { x: 1095, y: 265, label: 'Standing guard by the manor' },
          ];
    const p = pick(patrols);
    v.targetX = p.x + (Math.random() - 0.5) * 35;
    v.targetY = p.y + (Math.random() - 0.5) * 28;
    v.activity = p.label;
    return;
  }

  // Evening social / tavern / chapel
  if (state.hour >= 17.5 || v.stress > 68) {
    const social =
      v.trait === 'Devout' || v.mentalHealth < 45
        ? state.buildings.find((b) => b.built && b.type === 'chapel')
        : state.buildings.find((b) => b.built && b.type === 'tavern');
    const p = getBuildingAnchor(state, social);
    v.targetX = p.x + (Math.random() - 0.5) * 32;
    v.targetY = p.y + (Math.random() - 0.5) * 20;
    v.activity = social?.type === 'chapel' ? 'Praying for peace of mind' : 'Unwinding at the tavern';
    return;
  }

  // Daytime work or child play
  if (v.lifeStage === 'Child') {
    v.targetX = 760 + (Math.random() - 0.5) * 180;
    v.targetY = 475 + (Math.random() - 0.5) * 120;
    v.activity = 'Playing on the village green';
    return;
  }

  // Active construction sites draw Builders (and idle Laborers)
  const openSite = state.buildings.find((b) => !b.built);
  if (openSite && (v.job === 'Builder' || v.job === 'Unassigned')) {
    v.targetX = openSite.x + (Math.random() - 0.5) * (openSite.width * 0.72);
    v.targetY = openSite.y + openSite.height * 0.34 + (Math.random() - 0.5) * 20;
    v.activity = `Building ${openSite.name} (${Math.round(openSite.buildProgress)}%)`;
    return;
  }

  const work = findWorkplace(state, v);
  const p = getBuildingAnchor(state, work);
  v.targetX = p.x;
  v.targetY = p.y;
  v.activity = `Working as ${JOB_DEFS[v.job].label}`;
}

function updateDynamicPrices(state: WorldState) {
  (Object.keys(state.commodities) as CommodityId[]).forEach((id) => {
    const c = state.commodities[id];
    const prev = c.price;
    const pop = Math.max(8, getLivingVillagers(state).length);
    const targetStock = id === 'grain' || id === 'bread' ? pop * 5.5 : id === 'timber' ? pop * 4.5 : pop * 2.1;
    const scarcity = clamp((targetStock - c.stock) / targetStock, -0.45, 0.9);
    let weatherMult = 1;
    if ((id === 'grain' || id === 'bread') && (state.weather === 'Drought' || state.season === 'Winter')) weatherMult = 1.24;
    if (id === 'timber' && state.season === 'Winter') weatherMult = 1.2;
    if (id === 'herbs' && getLivingVillagers(state).some((v) => v.disease !== 'Healthy')) weatherMult = 1.3;
    const tariffMult = 1 + state.taxes.marketTariff * 0.004;
    const noise = 0.94 + Math.random() * 0.12;
    const nextPrice = Math.max(1, Math.round(c.basePrice * (1 + scarcity * 0.65) * weatherMult * tariffMult * noise));
    c.trend = nextPrice - prev;
    c.price = nextPrice;
    c.history.push(nextPrice);
    if (c.history.length > 10) c.history.shift();
  });
}

function maybeTriggerRaid(state: WorldState) {
  if (state.raiders.length > 0 || state.totalDays < 8) return;
  const chance = state.year >= 2 ? 0.11 : 0.065;
  if (Math.random() > chance) return;

  const isWolves = state.season === 'Winter' && Math.random() < 0.55;
  const count = Math.min(5, 1 + Math.floor((state.year + state.rankIndex) * 0.65));
  for (let i = 0; i < count; i++) {
    const startX = i % 2 === 0 ? 42 : 1435;
    const startY = 390 + Math.random() * 140;
    state.raiders.push({
      id: uid('raid'),
      name: isWolves ? `Dire Wolf` : `Outlaw ${pick(['Vane', 'Rook', 'Crow', 'Brute', 'Scythe'])}`,
      kind: isWolves ? 'Wolf' : 'Bandit',
      x: startX,
      y: startY,
      hp: isWolves ? 42 : 64 + state.year * 5,
      maxHp: isWolves ? 42 : 64 + state.year * 5,
      damage: isWolves ? 7 : 10 + Math.floor(state.year * 0.8),
      speed: isWolves ? 56 : 44,
      attackCooldown: 0,
      hitFlash: 0,
      walkPhase: Math.random() * 6,
    });
  }
  state.raidWarningTimer = 10;
  state.raidBannerText = isWolves
    ? `${count} hungry wolves spotted approaching from the woods!`
    : `Bandit raid! ${count} outlaws crossing toward Aldervale!`;
  addChronicle(state, 'combat', state.raidBannerText);
  soundEngine.playHorn();
}

function processNewDay(state: WorldState) {
  state.day++;
  state.totalDays++;
  if (state.festivalCooldown > 0) state.festivalCooldown--;

  // Weather update
  if (Math.random() < 0.45) {
    const w = chooseWeatherForSeason(state.season);
    state.weather = w.weather;
    state.temperatureC = w.temp + Math.round((Math.random() - 0.5) * 4);
    state.soilMoisture = clamp(state.soilMoisture + w.moistureDelta, 10, 100);
  }

  // Travelling merchant arrival/departure timer
  if (state.travellingMerchant?.active) {
    state.travellingMerchant.daysLeft -= 1;
    if (state.travellingMerchant.daysLeft <= 0) {
      state.travellingMerchant.active = false;
      state.caravanTimer = 5;
      addChronicle(state, 'economy', `${state.travellingMerchant.name} packed the caravan and rolled west along the bridge road.`);
    }
  } else {
    state.caravanTimer = Math.max(0, state.caravanTimer - 1);
    if (state.caravanTimer <= 0) {
      state.travellingMerchant = generateTravellingMerchant(state);
      addChronicle(state, 'economy', `Travelling merchant ${state.travellingMerchant.name} (${state.travellingMerchant.origin}) arrived at the town square!`);
      soundEngine.playBell();
    }
  }

  // Farm daily crop boost
  const moistureFactor = state.soilMoisture > 30 ? 1 : 0.45;
  const seasonGrowth = state.season === 'Winter' ? 0 : state.season === 'Spring' ? 0.14 : state.season === 'Summer' ? 0.16 : 0.09;
  for (const b of state.buildings) {
    if (b.built && b.type === 'farm') {
      if (state.season === 'Winter') {
        b.farmStage = 'fallow';
      } else {
        b.cropGrowth = clamp((b.cropGrowth ?? 0) + seasonGrowth * moistureFactor, 0, 1);
        b.farmStage = getFarmStageFromGrowth(b.cropGrowth, state.season);
      }
    }
  }

  const living = getLivingVillagers(state);
  const rationMult = state.taxes.rationAllowance === 'Generous' ? 1.25 : state.taxes.rationAllowance === 'Scant' ? 0.72 : 1;
  const hasApothecary = state.buildings.some((b) => b.built && b.type === 'apothecary');
  const hasTavern = state.buildings.some((b) => b.built && b.type === 'tavern');
  const hasChapel = state.buildings.some((b) => b.built && b.type === 'chapel');
  const hasWeaver = state.buildings.some((b) => b.built && b.type === 'weaver');
  const hasWindmill = state.buildings.some((b) => b.built && b.type === 'windmill');
  const hasGranary = state.buildings.some((b) => b.built && b.type === 'granary');
  const hasGuildhall = state.buildings.some((b) => b.built && b.type === 'guildhall');
  const hasTownhall = state.buildings.some((b) => b.built && b.type === 'townhall');
  const toolBonus = (state.craftedTools ?? 0) > 0 ? 1.12 : 1;

  const forestBonus = hasPerk(state, 'forest_management') ? 1.35 : 1;
  const fertBonus = hasPerk(state, 'fertilization') ? 1.3 : 1;
  const orchardBonus = hasPerk(state, 'orchardry') ? 1.5 : 1;
  const huntPolicyMult = hasPolicy(state, 'hunting_grounds') ? 1.6 : 1;
  const huntFarmPenalty = hasPolicy(state, 'hunting_grounds') ? 0.85 : 1;
  const hasSheepFarm = state.buildings.some((b) => b.built && b.type === 'sheep_pasture');
  const hasTradingPost = state.buildings.some((b) => b.built && b.type === 'trading_post');

  // Daily production from workers
  for (const v of living) {
    if (v.lifeStage === 'Child' || v.disease === 'Plague') continue;
    const eff = clamp((v.skill * 0.12 + 0.72) * (v.sleep > 25 ? 1 : 0.65) * (v.hunger > 25 ? 1 : 0.65) * toolBonus, 0.35, 2.6);
    const work = findWorkplace(state, v);
    const lvlMult = work ? 1 + (work.level - 1) * 0.28 : 1;

    if (v.job === 'Farmer') {
      const wFactor = state.weather === 'Drought' ? 0.45 : state.weather === 'Storm' ? 0.6 : state.season === 'Winter' ? 0.15 : 1.15;
      const amt = 1.9 * eff * wFactor * getTalentBonus(v, 'green_thumb') * (hasWindmill ? 1.28 : 1) * fertBonus * huntFarmPenalty * lvlMult;
      state.commodities.grain.stock += amt;
      if (work) work.seasonalRevenue += amt * state.commodities.grain.price * 0.4;
    } else if (v.job === 'Fisher') {
      const fishAmt = 1.75 * eff * (state.weather === 'Storm' ? 0.55 : 1) * lvlMult;
      state.commodities.fish.stock += fishAmt;
      if (work) work.seasonalRevenue += fishAmt * state.commodities.fish.price * 0.4;
    } else if (v.job === 'Hunter') {
      const meatAmt = 1.55 * eff * huntPolicyMult * lvlMult;
      const hideAmt = 0.85 * eff * huntPolicyMult * lvlMult;
      state.commodities.meat.stock += meatAmt;
      state.commodities.leather.stock += hideAmt;
    } else if (v.job === 'Forager') {
      if (state.season !== 'Winter') {
        state.commodities.berries.stock += 1.65 * eff * orchardBonus * forestBonus * lvlMult;
        state.commodities.herbs.stock += 0.5 * eff * forestBonus * lvlMult;
      }
    } else if (v.job === 'OxHandler') {
      state.commodities.timber.stock += 0.85 * eff * (1 + (state.livestock?.oxen ?? 1) * 0.25);
    } else if (v.job === 'Woodcutter') {
      const amt = 1.45 * eff * (state.weather === 'Storm' ? 0.6 : 1) * forestBonus * lvlMult;
      state.commodities.timber.stock += amt;
      state.commodities.firewood.stock += (hasPerk(state, 'charcoal_burning') ? 2.1 : 1.2) * eff * lvlMult;
      if (hasPerk(state, 'trapping')) {
        state.commodities.meat.stock += 0.55 * eff;
        state.commodities.leather.stock += 0.3 * eff;
      }
      if (work) work.seasonalRevenue += amt * state.commodities.timber.price * 0.4;
    } else if (v.job === 'Miner') {
      const deepMult = hasPerk(state, 'deep_mining') ? 1.5 : 1;
      const stoneMult = getTalentBonus(v, 'stoneborn') * deepMult * lvlMult;
      state.commodities.stone.stock += 1.0 * eff * stoneMult;
      state.commodities.iron.stock += 0.38 * eff * stoneMult;
    } else if (v.job === 'Baker') {
      if (state.commodities.grain.stock >= 1.5) {
        state.commodities.grain.stock -= 1.5;
        const millMult = (hasWindmill ? 1.32 : 1) * getTalentBonus(v, 'hearth_keeper') * lvlMult;
        state.commodities.bread.stock += 2.2 * eff * millMult;
        if (work) work.seasonalRevenue += 2.2 * eff * millMult * state.commodities.bread.price * 0.45;
      }
    } else if (v.job === 'Blacksmith') {
      if (state.commodities.iron.stock >= 0.4) {
        state.commodities.iron.stock -= 0.4;
        const earn = 3.2 * eff * lvlMult;
        state.treasury += earn * 0.35;
        state.regionalWealth = (state.regionalWealth ?? 85) + earn * 0.4;
        if (work) work.seasonalRevenue += earn;
      }
    } else if (v.job === 'Merchant') {
      const earn = 2.8 * eff * (1 + state.taxes.marketTariff * 0.015) * getTalentBonus(v, 'silver_tongue') * (hasGuildhall ? 1.35 : 1) * lvlMult;
      state.treasury += earn * 0.4;
      state.regionalWealth = (state.regionalWealth ?? 85) + earn * 0.55;
      state.seasonalTaxRevenue += earn * 0.4;
      if (work) work.seasonalRevenue += earn;
    } else if (v.job === 'Tavernkeeper') {
      if (state.commodities.grain.stock >= 0.5) {
        state.commodities.grain.stock -= 0.5;
        state.commodities.ale.stock += 1.15 * eff * getTalentBonus(v, 'hearth_keeper') * lvlMult;
      }
      if (work) work.seasonalRevenue += 2.4 * eff * lvlMult;
    } else if (v.job === 'Apothecary') {
      state.commodities.herbs.stock += 0.8 * eff * getTalentBonus(v, 'healers_touch') * lvlMult;
    } else if (v.job === 'Weaver') {
      state.commodities.wool.stock += 0.45 * eff * lvlMult;
      if (state.commodities.leather.stock >= 0.6) {
        state.commodities.leather.stock -= 0.6;
        state.commodities.cloth.stock += 0.75 * eff * lvlMult;
      } else if (state.commodities.wool.stock >= 0.8) {
        state.commodities.wool.stock -= 0.6;
        state.commodities.cloth.stock += 0.7 * eff * lvlMult;
      }
    } else if (v.job === 'Scholar') {
      const leadMult = getTalentBonus(v, 'natural_leader') * lvlMult;
      const infMult = hasPerk(state, 'burgh_tithes') ? 1.3 : 1;
      state.prestige = clamp(state.prestige + 0.55 * eff * leadMult, 0, 1000);
      state.influence = (state.influence ?? 60) + 1.4 * eff * leadMult * infMult;
      state.unrest = clamp(state.unrest - 0.38 * eff * leadMult, 0, 100);
    } else if (v.job === 'Builder') {
      state.prestige = clamp(state.prestige + 0.15, 0, 1000);
    }

    // Skill growth boosted by Quick Learner talent
    v.skillXp += 0.16 * getTalentBonus(v, 'quick_learner');
    if (v.skillXp >= 2.2 && v.skill < 10) {
      v.skill++;
      v.skillXp = 0;
      addMemory(v, `Improved craft skill to level ${v.skill} as ${JOB_DEFS[v.job].label}.`);
    }
  }

  // Sheep Pasture & Flock passive wool + fertilization
  const sheepCount = state.livestock?.sheep ?? 0;
  if (sheepCount > 0) {
    state.commodities.wool.stock += sheepCount * (hasSheepFarm ? 0.42 : 0.2);
    if (hasPerk(state, 'fertilization')) {
      state.soilMoisture = clamp(state.soilMoisture + 2.5, 10, 100);
    }
    if (hasSheepFarm && state.day === 5 && sheepCount < 14 && Math.random() < 0.6) {
      state.livestock = { ...(state.livestock ?? { oxen: 1, sheep: 2, horses: 0 }), sheep: sheepCount + 1 };
      addChronicle(state, 'economy', 'A new lamb was born at the Sheep Farm (+1 Sheep).');
    }
  }

  // Permanent Trade Routes at Trading Post
  if (hasTradingPost && state.tradeRoutes) {
    const routeBoost = hasPerk(state, 'trade_logistics') ? 1.3 : 1;
    const horseMult = 1 + (state.livestock?.horses ?? 0) * 0.2;
    for (const tr of state.tradeRoutes) {
      if (!tr.unlocked) continue;
      const vol = tr.dailyVolume * horseMult;
      if (tr.mode === 'export') {
        if (state.commodities[tr.commodity].stock >= vol) {
          state.commodities[tr.commodity].stock -= vol;
          const earned = vol * tr.unitPrice * routeBoost;
          state.regionalWealth = (state.regionalWealth ?? 85) + earned;
          state.treasury += earned * 0.25;
        }
      } else {
        const cost = vol * tr.unitPrice;
        if ((state.regionalWealth ?? 0) >= cost) {
          state.regionalWealth = (state.regionalWealth ?? 0) - cost;
          state.commodities[tr.commodity].stock += vol;
        }
      }
    }
  }

  // Burgage Backyard Extensions & Lv.2/3 Passive Regional Wealth
  const guildMult = (hasPerk(state, 'guild_charter') ? 2 : 1) * (hasPolicy(state, 'guild_exemption') ? 1.5 : 1);
  const titheMult = hasPerk(state, 'burgh_tithes') ? 1.3 : 1;
  for (const b of state.buildings) {
    if (!b.built || b.type !== 'cottage') continue;
    // Lv.2+ burgage plots generate passive regional wealth
    if (b.level >= 2) {
      state.regionalWealth = (state.regionalWealth ?? 85) + (b.level === 3 ? 3.2 : 1.6) * titheMult;
    }
    const ext = b.burgageExtension ?? 'none';
    if (ext === 'vegetables' && state.season !== 'Winter') {
      state.commodities.grain.stock += 0.65 * orchardBonus;
      state.commodities.berries.stock += 0.45 * orchardBonus;
    } else if (ext === 'chickens') {
      state.commodities.meat.stock += 0.55;
    } else if (ext === 'goats') {
      state.commodities.leather.stock += 0.45;
      state.commodities.wool.stock += 0.35;
    } else if (ext === 'cobbler' && state.commodities.leather.stock >= 0.5) {
      state.commodities.leather.stock -= 0.5;
      state.regionalWealth = (state.regionalWealth ?? 85) + 4.5 * guildMult;
    } else if (ext === 'brewer' && state.commodities.grain.stock >= 0.6) {
      state.commodities.grain.stock -= 0.6;
      state.commodities.ale.stock += 0.85;
      state.regionalWealth = (state.regionalWealth ?? 85) + 3.0 * guildMult;
    }
  }

  // Guildhall & Church Influence / Prestige drift
  if (hasGuildhall) {
    state.prestige = clamp(state.prestige + 0.8, 0, 1000);
  }
  if (hasChapel) {
    state.influence = (state.influence ?? 60) + (hasPerk(state, 'burgh_tithes') ? 2.6 : 1.8);
  }

  // Natural Leader aura gently steadies morale & loyalty
  const leaderBonus = living.some((v) => hasTalent(v, 'natural_leader')) ? 0.45 : 0;

  // Daily food consumption & real-life needs
  const taxStress = Math.max(0, (state.taxes.landTax - 12) * 0.4 + (state.taxes.hearthTax - 4) * 0.8);
  const coldStress = state.season === 'Winter' && !hasWeaver ? 4.5 : state.weather === 'Storm' ? 3 : 0;
  const fastingMult = hasPolicy(state, 'strict_fasting') ? 0.75 : 1;
  const fuelEfficiency = hasPerk(state, 'charcoal_burning') ? 0.5 : 1;

  for (const v of living) {
    // Eating (granary lowers food spoilage/waste; diversified diet across Bread, Meat, Fish, Berries, Grain)
    const granarySave = hasGranary ? 0.82 : 1;
    const needFood = (v.lifeStage === 'Child' ? 0.55 : 0.88) * rationMult * granarySave * fastingMult;
    if (state.commodities.bread.stock >= needFood) {
      state.commodities.bread.stock -= needFood;
      v.hunger = clamp(v.hunger + 16 * rationMult, 0, 100);
    } else if ((state.commodities.meat?.stock ?? 0) >= needFood) {
      state.commodities.meat.stock -= needFood;
      v.hunger = clamp(v.hunger + 16 * rationMult, 0, 100);
    } else if (state.commodities.fish.stock >= needFood) {
      state.commodities.fish.stock -= needFood;
      v.hunger = clamp(v.hunger + 14 * rationMult, 0, 100);
    } else if ((state.commodities.berries?.stock ?? 0) >= needFood) {
      state.commodities.berries.stock -= needFood;
      v.hunger = clamp(v.hunger + 12 * rationMult, 0, 100);
    } else if (state.commodities.grain.stock >= needFood) {
      state.commodities.grain.stock -= needFood;
      v.hunger = clamp(v.hunger + 9 * rationMult, 0, 100);
    } else {
      v.hunger = clamp(v.hunger - 14, 0, 100);
    }
    if (hasTownhall) {
      v.loyalty = clamp(v.loyalty + 0.35, 0, 100);
    }

    // Household Firewood heating (falls back to raw Timber if Firewood runs out)
    const heatCost = (state.season === 'Winter' ? 0.36 : 0.14) * fuelEfficiency;
    if ((state.commodities.firewood?.stock ?? 0) >= heatCost) {
      state.commodities.firewood.stock -= heatCost;
    } else if (state.season === 'Winter' && state.commodities.timber.stock >= heatCost) {
      state.commodities.timber.stock -= heatCost;
    }

    // Extra Ale Hearth Subsidy relief
    if (hasPolicy(state, 'ale_subsidy') && state.commodities.ale.stock >= 0.12) {
      state.commodities.ale.stock -= 0.12;
      v.stress = clamp(v.stress - 2.2, 0, 100);
    }

    // Stress management
    let stressChange = taxStress * 0.65 + coldStress * 0.6 - 0.6;
    if (v.hunger < 35) stressChange += 6;
    if (v.sleep < 35) stressChange += 5;
    if (v.disease !== 'Healthy') stressChange += 5;
    if (hasTavern && state.commodities.ale.stock > 1) {
      stressChange -= 2.2;
      state.commodities.ale.stock = Math.max(0, state.commodities.ale.stock - 0.08);
    }
    if (hasChapel) stressChange -= 1.4;
    if (v.trait === 'Anxious') stressChange += 1.2;
    if (v.trait === 'Stoic') stressChange -= 1.0;
    if (stressChange > 0 && hasTalent(v, 'iron_will')) {
      stressChange *= 0.65;
    }
    v.stress = clamp(v.stress + stressChange, 0, 100);

    // Mental health
    let mDelta = 0;
    if (v.stress < 35 && v.hunger > 60) mDelta += 1.6;
    if (v.stress > 68) mDelta -= 2.8;
    if (v.hunger < 30) mDelta -= 3.5;
    if (v.disease !== 'Healthy') mDelta -= 2.0;
    if (state.taxes.rationAllowance === 'Generous') mDelta += 1.4;
    if (state.taxes.rationAllowance === 'Scant') mDelta -= 1.8;
    v.mentalHealth = clamp(v.mentalHealth + mDelta + leaderBonus * 0.5, 0, 100);
    v.mentalState = getMentalState(v.mentalHealth);

    // Loyalty shift
    const lDelta = (v.mentalHealth > 60 ? 0.5 : -0.7) + (state.taxes.landTax > 18 ? -1.1 : state.taxes.landTax < 10 ? 0.6 : 0) + leaderBonus;
    v.loyalty = clamp(v.loyalty + lDelta, 0, 100);
    updateNpcBrain(state, v);

    // Disease onset & recovery
    if (v.disease === 'Healthy') {
      let sickChance = 0.004;
      if (state.season === 'Winter') sickChance += 0.012;
      if (v.hunger < 35) sickChance += 0.025;
      if (v.sleep < 30) sickChance += 0.02;
      if (state.weather === 'Storm' || state.weather === 'Frost') sickChance += 0.008;
      if (hasApothecary) sickChance *= 0.6;
      if (state.commodities.cloth.stock > 10 && state.season === 'Winter') sickChance *= 0.65;
      if (Math.random() < sickChance) {
        const d: DiseaseType =
          state.season === 'Winter' ? (Math.random() < 0.7 ? 'Cold' : 'Fever') : Math.random() < 0.14 ? 'Plague' : Math.random() < 0.55 ? 'Cold' : 'Fever';
        v.disease = d;
        v.diseaseDays = 0;
        addChronicle(state, 'health', `${v.name} ${v.surname} fell ill with ${d}.`);
        v.speechBubble = `Feeling rough... (${d})`;
        v.speechTimer = 4.5;
      }
    } else {
      v.diseaseDays++;
      const dmg = v.disease === 'Plague' ? 7 : v.disease === 'Fever' ? 3.5 : v.disease === 'Injured' ? 2.5 : 1.5;
      const heal = v.hunger > 55 && v.sleep > 50 ? 2.8 : 0.8;
      if (hasApothecary && state.commodities.herbs.stock >= 0.4) {
        state.commodities.herbs.stock -= 0.4;
        v.health = clamp(v.health + 5.5 - dmg * 0.45, 0, 100);
        if (v.diseaseDays >= 2) {
          v.disease = 'Healthy';
          v.diseaseDays = 0;
          addChronicle(state, 'health', `${v.name} ${v.surname} recovered with apothecary care.`);
        }
      } else {
        v.health = clamp(v.health + heal - dmg, 0, 100);
        if (v.disease !== 'Plague' && v.diseaseDays >= 4 && v.health > 50) {
          v.disease = 'Healthy';
          v.diseaseDays = 0;
        }
      }
    }

    // Starvation damage
    if (v.hunger <= 5) {
      v.health = clamp(v.health - 7, 0, 100);
    } else if (v.disease === 'Healthy' && v.hunger > 65) {
      v.health = clamp(v.health + 2.5, 0, 100);
    }

    // Speech bubbles from living state
    if (v.speechTimer <= 0 && Math.random() < 0.08) {
      if (v.hunger < 30) v.speechBubble = 'Our pantry is bare...';
      else if (v.sleep < 30) v.speechBubble = 'Scarcely slept a wink.';
      else if (v.disease !== 'Healthy') v.speechBubble = `Wish I had willow bark.`;
      else if (v.stress > 70) v.speechBubble = 'These taxes weigh heavy.';
      else if (state.weather === 'Rain') v.speechBubble = 'Good rain for the wheat.';
      else if (state.weather === 'Snow') v.speechBubble = 'Mind the frost by the creek.';
      else if (v.mentalHealth > 80) v.speechBubble = 'Fine day in Aldervale!';
      if (v.speechBubble) v.speechTimer = 4.2;
    }

    // Check death
    if (v.health <= 0) {
      handleVillagerDeath(state, v, v.hunger <= 5 ? 'Starvation' : v.disease !== 'Healthy' ? v.disease : 'Hardship');
    }
  }

  // Update unrest & Manor Lords Approval
  const morale = getVillageMorale(state);
  const targetUnrest = clamp(100 - morale - (hasChapel ? 8 : 0) + (state.loans.some((l) => l.missedPayments > 0) ? 16 : 0), 0, 100);
  state.unrest = clamp(state.unrest + (targetUnrest - state.unrest) * 0.14, 0, 100);
  state.approval = computeApproval(state);

  // Manor Lords Immigration (Day 5 & Day 10 when Approval >= 50% & housing space available)
  if ((state.day === 5 || state.day === 10) && (state.approval ?? 50) >= 50) {
    const cap = getHousingCapacity(state);
    const curLiving = getLivingVillagers(state);
    if (curLiving.length < cap) {
      const home = state.buildings.find((b) => b.built && b.type === 'cottage') ?? state.buildings[0];
      const immigrant = createVillager({
        surname: pick(HOUSE_SURNAMES),
        sex: Math.random() < 0.5 ? 'Male' : 'Female',
        age: 19 + Math.floor(Math.random() * 14),
        year: state.year,
        job: 'Unassigned',
        homeId: home.id,
        x: 520,
        y: 465,
        loyalty: 72,
        lastMemory: `Immigrated to Aldervale drawn by ${state.approval}% Settlement Approval.`,
      });
      state.villagers.push(immigrant);
      assignDailyTarget(state, immigrant);
      spawnFloatingText(state, immigrant.x, immigrant.y - 28, `${immigrant.name} Settled!`, '#a3e635');
      addChronicle(state, 'lineage', `Settler ${immigrant.name} ${immigrant.surname} moved into Aldervale thanks to ${state.approval}% Approval!`);
    }
  } else if (state.day === 7 && (state.approval ?? 50) < 24 && getLivingVillagers(state).length > 5) {
    const candidate = getLivingVillagers(state).find((v) => v.lifeStage === 'Adult' && !v.spouseId && v.job !== 'Guard');
    if (candidate) {
      handleVillagerDeath(state, candidate, 'Left due to low Approval');
    }
  }

  // Settlement Level Up & Development Point Award
  const burgageCount = state.buildings.filter((b) => b.built && b.type === 'cottage').length;
  const upgradedBurgages = state.buildings.filter((b) => b.built && b.type === 'cottage' && b.level >= 2).length;
  const lv3Burgages = state.buildings.filter((b) => b.built && b.type === 'cottage' && b.level >= 3).length;
  const computedLevel = clamp(
    1 +
      (burgageCount >= 3 ? 1 : 0) +
      (upgradedBurgages >= 1 && state.buildings.filter((b) => b.built).length >= 13 ? 1 : 0) +
      (upgradedBurgages >= 3 ? 1 : 0) +
      (lv3Burgages >= 1 ? 1 : 0) +
      (lv3Burgages >= 3 ? 1 : 0),
    1,
    SETTLEMENT_LEVEL_NAMES.length
  );
  if (computedLevel > (state.settlementLevel ?? 1)) {
    const gained = computedLevel - (state.settlementLevel ?? 1);
    state.settlementLevel = computedLevel;
    state.devPoints = (state.devPoints ?? 0) + gained;
    const tierName = SETTLEMENT_LEVEL_NAMES[computedLevel - 1] ?? `Tier ${computedLevel}`;
    addChronicle(state, 'story', `Settlement grew to ${tierName}! Earned +${gained} Development Point.`);
    soundEngine.playBell();
  }

  // Bandit Camp Raid Timers
  if (state.banditCamps && state.banditCamps.length > 0 && state.raiders.length === 0) {
    for (const camp of state.banditCamps) {
      camp.daysUntilRaid = Math.max(0, camp.daysUntilRaid - 1);
      if (camp.daysUntilRaid <= 0) {
        camp.daysUntilRaid = 18;
        const count = Math.min(5, Math.max(2, Math.round(camp.strength / 10)));
        for (let i = 0; i < count; i++) {
          state.raiders.push({
            id: uid('raid'),
            name: `Raider of ${camp.name.split(' ')[0]}`,
            kind: 'Bandit',
            x: i % 2 === 0 ? 45 : 1435,
            y: 395 + Math.random() * 130,
            hp: 62 + state.year * 4,
            maxHp: 62 + state.year * 4,
            damage: 9 + Math.floor(state.year * 0.6),
            speed: 44,
            attackCooldown: 0,
            hitFlash: 0,
            walkPhase: Math.random() * 6,
          });
        }
        state.raidWarningTimer = 10;
        state.raidBannerText = `${camp.name} launched a raid (${count} brigands)!`;
        addChronicle(state, 'combat', state.raidBannerText);
        soundEngine.playHorn();
        break;
      }
    }
  }

  // Maybe trigger minor wild wolf raid
  maybeTriggerRaid(state);

  // Advance season
  if (state.day > DAYS_PER_SEASON) {
    state.day = 1;
    processNewSeason(state);
  }
}

function handleVillagerDeath(state: WorldState, v: Villager, cause: string) {
  if (!v.alive) return;
  v.alive = false;
  v.deathYear = state.year;
  v.deathCause = cause;
  v.health = 0;
  state.totalDeaths++;
  addChronicle(state, 'lineage', `${v.name} ${v.surname} (age ${Math.floor(v.age)}) passed away from ${cause}.`);
  soundEngine.playBell();

  // Grief hits spouse and children
  for (const other of state.villagers) {
    if (!other.alive) continue;
    if (other.id === v.spouseId || other.fatherId === v.id || other.motherId === v.id || other.childrenIds.includes(v.id)) {
      other.mentalHealth = clamp(other.mentalHealth - 22, 0, 100);
      other.stress = clamp(other.stress + 20, 0, 100);
      other.lastMemory = `Mourning the loss of ${v.name} ${v.surname} (${cause}).`;
      if (other.id === v.spouseId) other.spouseId = undefined;
    }
  }
  if (state.selectedVillagerId === v.id) {
    state.selectedVillagerId = null;
  }
}

function processNewSeason(state: WorldState) {
  const sIdx = SEASONS.indexOf(state.season);
  const nextSeason = SEASONS[(sIdx + 1) % 4];
  const newYear = nextSeason === 'Spring';
  state.season = nextSeason;
  if (newYear) {
    state.year++;
    processNewYear(state);
  }

  // Seasonal taxes collected (scaled by Craftsman Exemption policy if active)
  const living = getLivingVillagers(state);
  const workers = living.filter((v) => v.lifeStage !== 'Child');
  const cottages = state.buildings.filter((b) => b.built && b.type === 'cottage').length;
  const tariffPolicyMult = hasPolicy(state, 'guild_exemption') ? 0.8 : 1;
  const landRev = Math.round(workers.length * (state.taxes.landTax * 0.48));
  const tariffRev = Math.round((state.buildings.filter((b) => b.built && (b.type === 'market' || b.type === 'bakery' || b.type === 'tavern')).length * 10 + 8) * (state.taxes.marketTariff / 10) * tariffPolicyMult);
  const hearthRev = cottages * state.taxes.hearthTax;
  const totalTax = landRev + tariffRev + hearthRev;
  state.treasury += totalTax;
  state.seasonalTaxRevenue = totalTax;

  // Wages paid (including mercenaries!)
  let totalWages = 0;
  for (const v of living) {
    if (v.lifeStage === 'Child') continue;
    const wage = v.job === 'Mercenary' ? JOB_DEFS.Mercenary.baseWage : Math.round(JOB_DEFS[v.job].baseWage * 0.55);
    if (state.treasury >= wage) {
      state.treasury -= wage;
      v.wealth += wage;
      v.unpaidSeasons = 0;
      totalWages += wage;
    } else {
      v.unpaidSeasons++;
      v.loyalty = clamp(v.loyalty - (v.isMercenary ? 25 : 10), 0, 100);
      v.stress = clamp(v.stress + 14, 0, 100);
      if (v.isMercenary && v.unpaidSeasons >= 1) {
        addChronicle(state, 'combat', `Mercenary ${v.name} ${v.surname} deserted Aldervale due to unpaid wages!`);
        v.alive = false;
        v.deathCause = 'Deserted';
      }
    }
  }
  state.seasonalWagesPaid = totalWages;

  // Building upkeep
  const upkeep = state.buildings.reduce((sum, b) => sum + (b.built ? BUILDING_BLUEPRINTS[b.type].upkeep : 0), 0);
  state.treasury = Math.max(-200, state.treasury - upkeep);

  // Bank deposit yield
  if (state.bankDeposit > 0) {
    const yieldAmt = Math.round(state.bankDeposit * getDepositYieldRate(state));
    state.bankDeposit += yieldAmt;
    addChronicle(state, 'economy', `Royal Charter Bank credited +${yieldAmt} crowns interest on your reserves.`);
  }

  // Bank loans interest & installment
  for (let i = state.loans.length - 1; i >= 0; i--) {
    const loan = state.loans[i];
    const interest = Math.round(loan.remaining * loan.interestRatePerSeason);
    loan.remaining += interest;
    loan.seasonsRemaining--;
    const due = loan.seasonsRemaining <= 0 ? loan.remaining : Math.ceil(loan.remaining / Math.max(1, loan.seasonsRemaining));
    if (state.treasury >= due) {
      state.treasury -= due;
      loan.remaining -= due;
      state.creditRating = clamp(state.creditRating + 14, 300, 850);
      addChronicle(state, 'economy', `Paid ${due} crowns toward ${loan.lender} loan.`);
    } else {
      loan.missedPayments++;
      state.creditRating = clamp(state.creditRating - 35, 300, 850);
      state.unrest = clamp(state.unrest + 8, 0, 100);
      addChronicle(state, 'economy', `Missed payment of ${due} crowns to ${loan.lender}! Credit rating fell.`);
    }
    if (loan.remaining <= 0) {
      addChronicle(state, 'economy', `Loan from ${loan.lender} repaid in full.`);
      state.loans.splice(i, 1);
      state.prestige = clamp(state.prestige + 10, 0, 1000);
    }
  }

  // Update economy market prices
  updateDynamicPrices(state);

  // Seasonal weather shift
  const w = chooseWeatherForSeason(state.season);
  state.weather = w.weather;
  state.temperatureC = w.temp;
  state.soilMoisture = clamp(state.soilMoisture + w.moistureDelta, 15, 100);

  // Refresh wandering recruits arriving in town each season
  state.recruits = generateRecruits(state);

  // Courtship & Marriage & Births
  handleLineageEvents(state);

  // Check Charter Rank progression
  const pop = getLivingVillagers(state).length;
  for (let r = CHARTER_RANKS.length - 1; r > state.rankIndex; r--) {
    const tier = CHARTER_RANKS[r];
    if (state.prestige >= tier.prestigeRequired && pop >= tier.popRequired) {
      state.rankIndex = r;
      state.lord.title = `Lord of ${tier.name}`;
      state.prestige = clamp(state.prestige + 30, 0, 1000);
      addChronicle(state, 'story', `Aldervale has been elevated to ${tier.name} by royal charter!`);
      soundEngine.playBell();
      break;
    }
  }

  addChronicle(
    state,
    'economy',
    `${state.season} ${state.year}: Collected ${totalTax}c taxes, paid ${totalWages}c wages & ${upkeep}c upkeep.`
  );
  soundEngine.playBell();

  // Seasonal story event trigger (every 2 seasons roughly)
  if (!state.activeEvent && Math.random() < 0.62) {
    const ev =
      state.season === 'Autumn'
        ? STORY_EVENTS[0]
        : state.season === 'Winter'
          ? STORY_EVENTS[2]
          : pick(STORY_EVENTS);
    state.activeEvent = { ...ev, id: uid('ev') };
    state.speed = 0;
  }

  // Check bankruptcy / rebellion game over
  if (state.treasury < -180 && state.unrest >= 92) {
    state.screen = 'GAME_OVER';
    state.gameOverReason = 'Treasury bankruptcy and peasant revolt forced House Alder from the manor.';
  } else if (getLivingVillagers(state).length === 0) {
    state.screen = 'GAME_OVER';
    state.gameOverReason = 'Aldervale fell silent after the last villager perished.';
  }

  state.score = Math.round(
    state.prestige * 3 + getLivingVillagers(state).length * 25 + state.treasury + state.bankDeposit + state.year * 15 - state.year * 0 - state.loans.reduce((s, l) => s + l.remaining * 0.5, 0)
  );
  saveGame(state);
}

function handleLineageEvents(state: WorldState) {
  const living = getLivingVillagers(state);
  const singlesM = living.filter((v) => v.lifeStage === 'Adult' && v.sex === 'Male' && !v.spouseId);
  const singlesF = living.filter((v) => v.lifeStage === 'Adult' && v.sex === 'Female' && !v.spouseId);
  if (singlesM.length > 0 && singlesF.length > 0 && Math.random() < 0.45) {
    const m = singlesM[0];
    const f = singlesF[0];
    m.spouseId = f.id;
    f.spouseId = m.id;
    f.surname = m.surname;
    f.homeId = m.homeId;
    m.mentalHealth = clamp(m.mentalHealth + 18, 0, 100);
    f.mentalHealth = clamp(f.mentalHealth + 18, 0, 100);
    addChronicle(state, 'lineage', `${m.name} and ${f.name} wed at St. Jude’s Chapel (House ${m.surname}).`);
  }

  // Childbirth when housing space exists
  const cap = getHousingCapacity(state);
  if (living.length < cap) {
    const mothers = living.filter((v) => v.sex === 'Female' && v.age >= 19 && v.age <= 42 && v.spouseId && v.hunger > 45);
    if (mothers.length > 0 && Math.random() < 0.42) {
      const mom = pick(mothers);
      const dad = living.find((v) => v.id === mom.spouseId);
      const babySex: Sex = Math.random() < 0.5 ? 'Male' : 'Female';
      const baby = createVillager({
        surname: mom.surname,
        sex: babySex,
        age: 0,
        year: state.year,
        homeId: mom.homeId,
        fatherId: dad?.id,
        motherId: mom.id,
        x: mom.x + 12,
        y: mom.y + 8,
        lastMemory: `Born in ${state.season} ${state.year} to ${mom.name} and ${dad?.name ?? 'House ' + mom.surname}.`,
      });
      state.villagers.push(baby);
      mom.childrenIds.push(baby.id);
      dad?.childrenIds.push(baby.id);
      mom.mentalHealth = clamp(mom.mentalHealth + 15, 0, 100);
      state.totalBirths++;
      state.prestige = clamp(state.prestige + 6, 0, 1000);
      addChronicle(state, 'lineage', `A child was born! Welcome ${baby.name} ${baby.surname} to the village.`);
      spawnParticles(state, mom.x, mom.y - 16, 'heart', 5, '#e87a7a');
    }
  }
}

function processNewYear(state: WorldState) {
  // Age all villagers
  for (const v of state.villagers) {
    if (!v.alive) continue;
    v.age += 1;
    const prevStage = v.lifeStage;
    v.lifeStage = getLifeStage(v.age);
    if (prevStage === 'Child' && v.lifeStage === 'Youth') {
      v.job = 'Unassigned';
      v.wage = JOB_DEFS.Unassigned.baseWage;
      addChronicle(state, 'lineage', `${v.name} ${v.surname} came of age and can now take up a trade.`);
    }
    // Natural old age passing
    if (v.age >= 66) {
      const mort = (v.age - 64) * 0.085;
      if (Math.random() < mort) {
        handleVillagerDeath(state, v, 'Old age');
      }
    }
  }

  // Age Lord & Heir succession
  state.lord.age += 1;
  if (state.lord.heirAge !== undefined) {
    state.lord.heirAge += 1;
  }
  if (state.lord.age >= 68 && Math.random() < (state.lord.age - 65) * 0.14) {
    const pastLord: LordMember = {
      ...state.lord,
      alive: false,
      reignEndYear: state.year,
      causeOfDeath: 'Natural causes',
    };
    state.dynastyHistory.unshift(pastLord);

    const newGen = pastLord.generation + 1;
    const heirName = pastLord.heirName ?? `${pick(MALE_NAMES)} ${pastLord.houseName}`;
    const heirAge = clamp(pastLord.heirAge ?? 24, 18, 46);
    state.lord = {
      id: uid('lord'),
      name: heirName,
      houseName: pastLord.houseName,
      sex: 'Male',
      age: heirAge,
      generation: newGen,
      title: pastLord.title,
      alive: true,
      reignStartYear: state.year,
      trait: pick(['Just Magistrate', 'Thrifty Steward', 'Gallant Warden', 'Beloved Patron']),
      spouseName: `Lady ${pick(FEMALE_NAMES)} ${pastLord.houseName}`,
      heirName: `${pick(MALE_NAMES)} ${pastLord.houseName}`,
      heirAge: Math.max(1, heirAge - 22),
      childrenCount: 1,
      legacyNote: `Succeeded ${pastLord.name} in ${state.year}.`,
    };
    state.prestige = clamp(state.prestige + 25, 0, 1000);
    addChronicle(
      state,
      'lineage',
      `${pastLord.name} passed peacefully at age ${pastLord.age}. ${heirName} ascends as Generation ${newGen} ruler!`
    );
    soundEngine.playBell();
  }
}

export function tickSimulation(state: WorldState, rawDt: number) {
  const dt = Math.min(rawDt, 0.05);

  // Decay visual timers even if paused
  if (state.shakeIntensity > 0) state.shakeIntensity = Math.max(0, state.shakeIntensity - dt * 18);
  if (state.raidWarningTimer > 0) state.raidWarningTimer = Math.max(0, state.raidWarningTimer - dt);

  // Update floating texts & particles
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const f = state.floatingTexts[i];
    f.life += dt;
    f.y += f.vy * dt;
    if (f.life >= f.maxLife) state.floatingTexts.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'smoke') p.size += dt * 4;
    if (p.life >= p.maxLife) state.particles.splice(i, 1);
  }

  // Chimney smoke on buildings
  for (const b of state.buildings) {
    if (!b.built) continue;
    b.smokePhase += dt;
    if (
      (b.type === 'cottage' || b.type === 'bakery' || b.type === 'tavern' || b.type === 'smithy' || b.type === 'manor') &&
      Math.random() < dt * 1.15
    ) {
      state.particles.push({
        x: b.x + b.width * 0.24,
        y: b.y - b.height * 0.48,
        vx: 7 + Math.random() * 8,
        vy: -14 - Math.random() * 10,
        life: 0,
        maxLife: 2.3 + Math.random() * 1.1,
        size: 3.5 + Math.random() * 2.5,
        color: 'rgba(232, 224, 212, 0.42)',
        kind: 'smoke',
      });
    }
  }

  // Hitstop freeze during heavy combat impacts
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  if (state.screen !== 'PLAYING' || state.speed === 0) return;

  const simDt = dt * state.speed;
  // 15 real minutes Day (06:00–18:00) + 15 real minutes Night (18:00–06:00) = 30 min per full 24h day at 1x speed
  const hourDelta = simDt * (24 / 1800);
  state.hour += hourDelta;
  if (state.hour >= 24) {
    state.hour -= 24;
    processNewDay(state);
  }

  // Villager movement, sleep recovery & speech decay
  const living = getLivingVillagers(state);
  for (const v of living) {
    if (v.speechTimer > 0) {
      v.speechTimer -= dt;
      if (v.speechTimer <= 0) v.speechBubble = undefined;
    }
    if (v.hitFlash > 0) v.hitFlash = Math.max(0, v.hitFlash - dt * 5);
    if (v.attackCooldown > 0) v.attackCooldown -= simDt;

    // Sleep drain/restore scaled to game hours
    if (state.hour >= 21.5 || state.hour < 5.5) {
      v.sleep = clamp(v.sleep + hourDelta * 12, 0, 100);
    } else {
      v.sleep = clamp(v.sleep - hourDelta * 5.2, 0, 100);
    }

    const dx = v.targetX - v.x;
    const dy = v.targetY - v.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 6) {
      const moveSpeed = v.speed * (v.disease !== 'Healthy' ? 0.6 : 1) * (v.sleep < 20 ? 0.7 : 1) * (state.raiders.length > 0 && (v.job === 'Guard' || v.job === 'Mercenary') ? 1.55 : 1);
      const step = Math.min(dist, moveSpeed * simDt);
      v.x += (dx / dist) * step;
      v.y += (dy / dist) * step;
      v.facing = dx >= 0 ? 1 : -1;
      v.walkPhase += simDt * 6.5;
    } else if (Math.random() < simDt * 0.35 || (state.raiders.length > 0 && (v.job === 'Guard' || v.job === 'Mercenary'))) {
      assignDailyTarget(state, v);
    }

    v.x = clamp(v.x, 32, WORLD_WIDTH - 32);
    v.y = clamp(v.y, 60, WORLD_HEIGHT - 40);
    if ((v.socialCooldown ?? 0) > 0) v.socialCooldown = Math.max(0, (v.socialCooldown ?? 0) - dt);
  }

  // Real-time noticeable farming lifecycle: Plowing -> Seeding -> Growing -> Ripening -> Harvesting
  const oxenCount = state.livestock?.oxen ?? 0;
  const plowSpeedMult = hasPerk(state, 'heavy_plow') ? 1 + Math.min(3, oxenCount) * 0.25 + 0.15 : 1;
  if (state.season !== 'Winter') {
    for (const b of state.buildings) {
      if (!b.built || b.type !== 'farm') continue;
      const nearbyFarmers = living.filter(
        (v) => v.job === 'Farmer' && Math.hypot(v.x - b.x, v.y - b.y) < 125
      );
      const workerBoost = 1 + nearbyFarmers.length * 0.95;
      const cycleRate = (0.0115 * workerBoost * plowSpeedMult * (1 + (b.level - 1) * 0.25)) * simDt;
      const prevStage = b.farmStage ?? getFarmStageFromGrowth(b.cropGrowth ?? 0, state.season);
      b.cropGrowth = (b.cropGrowth ?? 0) + cycleRate;

      if (b.cropGrowth >= 1.0) {
        const harvestYield = Math.round((14 + b.level * 5 + nearbyFarmers.length * 3) * (hasPerk(state, 'fertilization') ? 1.25 : 1));
        state.commodities.grain.stock += harvestYield;
        b.cropGrowth = 0;
        b.farmStage = 'plowing';
        spawnParticles(state, b.x, b.y - 8, 'dust', 10, '#dfbe6a');
        spawnFloatingText(state, b.x, b.y - 40, `+${harvestYield} Grain Harvested!`, '#f5d78e');
        addChronicle(state, 'economy', `${b.name} completed a harvest (+${harvestYield} Grain).`);
      } else {
        b.farmStage = getFarmStageFromGrowth(b.cropGrowth, state.season);
      }

      // Live farmer activity labels matching exact stage
      if (nearbyFarmers.length > 0) {
        for (const f of nearbyFarmers) {
          f.activity = getFarmStageLabel(b.farmStage);
        }
        if (b.farmStage !== prevStage && Math.random() < 0.9) {
          spawnFloatingText(state, b.x, b.y - 34, getFarmStageLabel(b.farmStage), '#e6d39c');
        }
        if (b.farmStage === 'plowing' && Math.random() < simDt * 1.1) {
          spawnParticles(state, b.x + (Math.random() - 0.5) * 65, b.y + (Math.random() - 0.5) * 35, 'dust', 1, '#7a593a');
        }
      }
    }
  }

  // Advance active building construction sites with physical workers, oxen hauling & baseline crew
  const hasBuilderYard = state.buildings.some((b) => b.built && b.type === 'builder_yard');
  const hasHitchingPost = state.buildings.some((b) => b.built && b.type === 'hitching_post');
  const oxHaulMult = 1 + Math.min(3, oxenCount) * (hasHitchingPost ? 0.3 : 0.16);
  const toolBuildMult = (state.craftedTools ?? 0) > 0 ? 1.25 : 1;
  for (const b of state.buildings) {
    if (b.built) continue;
    let siteWork = 0.72; // steady base pace so builds always progress
    let activeWorkers = 0;
    for (const v of living) {
      if (v.lifeStage === 'Child' || v.disease === 'Plague') continue;
      if (v.job !== 'Builder' && v.job !== 'Unassigned') continue;
      const d = Math.hypot(v.x - b.x, v.y - b.y);
      if (d < Math.max(85, b.width * 0.95)) {
        activeWorkers++;
        const jobMult = v.job === 'Builder' ? 2.4 : 1.15;
        siteWork += jobMult * getTalentBonus(v, 'master_builder') * (0.85 + v.skill * 0.1);
        v.activity = `Building ${b.name} (${Math.round(b.buildProgress)}%)`;
        if (Math.random() < simDt * 0.9) {
          spawnParticles(state, b.x + (Math.random() - 0.5) * b.width * 0.65, b.y - 4, 'dust', 1, '#e6cfa3');
        }
      }
    }
    const progressRate = siteWork * (hasBuilderYard ? 1.35 : 1) * oxHaulMult * toolBuildMult * 2.1;
    b.buildProgress = Math.min(100, b.buildProgress + progressRate * simDt);
    if (b.buildProgress >= 100) {
      b.built = true;
      b.buildProgress = 100;
      state.prestige = clamp(state.prestige + 14, 0, 1000);
      spawnParticles(state, b.x, b.y, 'dust', 14, '#ead7b4');
      spawnFloatingText(state, b.x, b.y - 44, `${b.name} Complete!`, '#f5d78e');
      addChronicle(state, 'decree', `Completed construction of ${b.name}!`);
      soundEngine.playBell();
      for (const v of living) {
        if (v.job === 'Builder' || v.job === 'Unassigned') {
          addMemory(v, `Helped raise the ${b.name} for the growing town.`);
          v.mentalHealth = clamp(v.mentalHealth + 6, 0, 100);
          assignDailyTarget(state, v);
        }
        updateNpcBrain(state, v);
      }
      if (activeWorkers > 0 && (state.craftedTools ?? 0) > 0 && Math.random() < 0.35) {
        state.craftedTools = Math.max(0, (state.craftedTools ?? 0) - 1);
      }
    }
  }

  // Autonomous NPC-to-NPC social gossip & mutual memory updates
  for (let i = 0; i < living.length; i++) {
    const a = living[i];
    if ((a.socialCooldown ?? 0) > 0 || a.speechTimer > 0 || state.raiders.length > 0) continue;
    for (let j = i + 1; j < living.length; j++) {
      const b = living[j];
      if ((b.socialCooldown ?? 0) > 0 || b.speechTimer > 0) continue;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 56) {
        const lineA = a.brain?.gossipTopic
          ? a.brain.gossipTopic.slice(0, 44)
          : `Good day, ${b.name}!`;
        const replies = [
          `Aye, ${a.name}.`,
          `Hear, hear!`,
          `May fortune favor us.`,
          `True words, neighbor.`,
          `Best stay sharp today.`,
        ];
        a.speechBubble = lineA;
        a.speechTimer = 3.8;
        b.speechBubble = pick(replies);
        b.speechTimer = 3.4;
        a.socialCooldown = 26 + Math.random() * 18;
        b.socialCooldown = 26 + Math.random() * 18;
        if (a.brain) a.brain.recentSocialPartner = `${b.name} ${b.surname}`;
        if (b.brain) b.brain.recentSocialPartner = `${a.name} ${a.surname}`;
        addMemory(a, `Spoke with ${b.name} about town matters.`);
        addMemory(b, `Chatted with ${a.name} near the square.`);
        a.stress = clamp(a.stress - 2.2, 0, 100);
        b.stress = clamp(b.stress - 2.2, 0, 100);
        break;
      }
    }
  }

  // Combat loop when raiders are present
  if (state.raiders.length > 0) {
    const defenders = living.filter((v) => v.job === 'Guard' || v.job === 'Mercenary');
    for (let i = state.raiders.length - 1; i >= 0; i--) {
      const r = state.raiders[i];
      if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt * 5);
      if (r.attackCooldown > 0) r.attackCooldown -= simDt;

      // Pick nearest defender or villager
      const targets = defenders.length > 0 ? defenders : living;
      if (targets.length === 0) continue;
      let target = targets[0];
      let bestDist = Infinity;
      for (const t of targets) {
        const d = Math.hypot(t.x - r.x, t.y - r.y);
        if (d < bestDist) {
          bestDist = d;
          target = t;
        }
      }

      if (bestDist > 24) {
        const dx = target.x - r.x;
        const dy = target.y - r.y;
        r.x += (dx / bestDist) * r.speed * simDt;
        r.y += (dy / bestDist) * r.speed * simDt;
        r.walkPhase += simDt * 7;
      } else if (r.attackCooldown <= 0) {
        // Raider strikes
        r.attackCooldown = 1.15;
        const dmg = r.damage;
        target.health = clamp(target.health - dmg, 0, 100);
        target.hitFlash = 1;
        target.disease = target.health < 75 ? 'Injured' : target.disease;
        state.shakeIntensity = Math.min(8, state.shakeIntensity + 3.2);
        spawnParticles(state, target.x, target.y - 8, 'blood', 6, '#c84b44');
        spawnFloatingText(state, target.x, target.y - 24, `-${dmg}`, '#f87171');
        soundEngine.playClash();
        if (target.health <= 0) {
          handleVillagerDeath(state, target, `Slain by ${r.name}`);
        }
      }
    }

    // Defenders strike raiders back
    const smithyMult = state.buildings.some((b) => b.built && b.type === 'smithy') ? 1.25 : 1;
    for (const d of defenders) {
      if (state.raiders.length === 0) break;
      let nearestIdx = 0;
      let bestDist = Infinity;
      state.raiders.forEach((r, idx) => {
        const dist = Math.hypot(r.x - d.x, r.y - d.y);
        if (dist < bestDist) {
          bestDist = dist;
          nearestIdx = idx;
        }
      });
      const r = state.raiders[nearestIdx];
      if (bestDist <= 34 && d.attackCooldown <= 0) {
        d.attackCooldown = 0.85;
        const dmg = Math.round(d.combatSkill * 1.45 * smithyMult);
        r.hp -= dmg;
        r.hitFlash = 1;
        state.hitstopTimer = 0.035;
        state.shakeIntensity = Math.min(8, state.shakeIntensity + 2.5);
        spawnParticles(state, r.x, r.y - 10, 'spark', 7, '#f5c36b');
        spawnFloatingText(state, r.x, r.y - 24, `-${dmg}`, '#fcd34d');
        soundEngine.playClash();
        if (r.hp <= 0) {
          const bounty = r.kind === 'Bandit' ? 18 : 8;
          state.treasury += bounty;
          state.prestige = clamp(state.prestige + 6, 0, 1000);
          spawnFloatingText(state, r.x, r.y - 36, `+${bounty}c`, '#a3e635');
          state.raiders.splice(nearestIdx, 1);
          if (state.raiders.length === 0) {
            state.raidsRepelled++;
            addChronicle(state, 'combat', 'Aldervale defenders repelled the threat and secured the valley.');
            state.raidBannerText = '';
          }
        }
      }
    }
  }
}

// =========================================================================
// PLAYER ACTIONS (Direct mutations + sound + chronicle feedback)
// =========================================================================

export function assignJob(state: WorldState, villagerId: string, job: JobId) {
  const v = state.villagers.find((x) => x.id === villagerId);
  if (!v || !v.alive || v.lifeStage === 'Child') return;
  v.job = job;
  v.wage = JOB_DEFS[job].baseWage;
  v.isMercenary = job === 'Mercenary';
  v.combatSkill = job === 'Guard' ? Math.max(v.combatSkill, 10) : v.combatSkill;
  v.appearance.tunic = job === 'Guard' ? '#3a4a5e' : job === 'Builder' ? '#8c6239' : pick(TUNIC_COLORS);
  addMemory(v, `Reassigned by Lord to serve as ${JOB_DEFS[job].label}.`);
  updateNpcBrain(state, v);
  assignDailyTarget(state, v);
  soundEngine.playSelect();
}

export function constructBuilding(state: WorldState, plotId: string, type: BuildingType): { ok: boolean; reason?: string } {
  const plot = state.plots.find((p) => p.id === plotId);
  const bp = BUILDING_BLUEPRINTS[type];
  if (!plot || plot.occupiedBy || !bp.buildable) return { ok: false, reason: 'Plot unavailable.' };
  if (state.treasury < bp.costGold) return { ok: false, reason: `Need ${bp.costGold} crowns.` };
  if (state.commodities.timber.stock < bp.costTimber) return { ok: false, reason: `Need ${bp.costTimber} timber.` };
  if (state.commodities.stone.stock < bp.costStone) return { ok: false, reason: `Need ${bp.costStone} stone.` };

  state.treasury -= bp.costGold;
  state.commodities.timber.stock -= bp.costTimber;
  state.commodities.stone.stock -= bp.costStone;

  const b = makeBuilding(uid('bld'), type, plot.x, plot.y, bp.label);
  b.built = false;
  b.buildProgress = 6;
  state.buildings.push(b);
  plot.occupiedBy = b.id;
  state.prestige = clamp(state.prestige + 4, 0, 1000);
  state.buildModeType = null;
  state.selectedPlotId = null;

  // Dispatch available builders & laborers immediately to the new construction site
  for (const v of getLivingVillagers(state)) {
    if (v.job === 'Builder' || v.job === 'Unassigned') {
      assignDailyTarget(state, v);
      addMemory(v, `Called to build the new ${bp.label}.`);
    }
  }

  spawnParticles(state, plot.x, plot.y, 'dust', 10, '#e3cfa9');
  spawnFloatingText(state, plot.x, plot.y - 36, `${bp.label} foundation laid`, '#f5d78e');
  addChronicle(state, 'decree', `Broke ground on ${bp.label}. Builders dispatched.`);
  state.lastDecree = `Ordered construction of a new ${bp.label}.`;
  soundEngine.playBuild();
  return { ok: true };
}

export function rushBuilding(state: WorldState, buildingId: string): { ok: boolean; reason?: string } {
  const b = state.buildings.find((x) => x.id === buildingId);
  if (!b || b.built) return { ok: false, reason: 'Already complete.' };
  const cost = 25;
  if (state.treasury < cost) return { ok: false, reason: `Need ${cost} crowns.` };
  state.treasury -= cost;
  b.built = true;
  b.buildProgress = 100;
  state.prestige = clamp(state.prestige + 12, 0, 1000);
  spawnParticles(state, b.x, b.y, 'dust', 14, '#ead7b4');
  spawnFloatingText(state, b.x, b.y - 44, `${b.name} Completed!`, '#f5d78e');
  addChronicle(state, 'decree', `Paid extra masons (${cost}c) to rush ${b.name} to completion.`);
  soundEngine.playBell();
  return { ok: true };
}

export function upgradeBuilding(state: WorldState, buildingId: string): { ok: boolean; reason?: string } {
  const b = state.buildings.find((x) => x.id === buildingId);
  if (!b || !b.built || b.level >= 3) return { ok: false, reason: 'Cannot upgrade further.' };

  // Manor Lords Burgage Plot requirement check
  if (b.type === 'cottage') {
    const mf = getMarketFulfillment(state);
    if (b.level === 1 && (mf.foodVariety < 2 || !mf.hasFirewood)) {
      return { ok: false, reason: 'Burgage Lv.2 needs 2+ Food varieties & Firewood.' };
    }
    if (b.level === 2 && (mf.foodVariety < 3 || !mf.hasFirewood || !mf.hasClothing || !mf.hasChapel)) {
      return { ok: false, reason: 'Burgage Lv.3 needs 3+ Foods, Firewood, Cloth & Church.' };
    }
  }

  const bp = BUILDING_BLUEPRINTS[b.type];
  const goldCost = Math.round((bp.costGold || 60) * 0.75 * b.level);
  const timberCost = Math.round((bp.costTimber || 14) * 0.65 * b.level);
  const stoneCost = Math.round((bp.costStone || 12) * 0.65 * b.level);
  if (state.treasury < goldCost) return { ok: false, reason: `Need ${goldCost} crowns.` };
  if (state.commodities.timber.stock < timberCost) return { ok: false, reason: `Need ${timberCost} timber.` };
  if (state.commodities.stone.stock < stoneCost) return { ok: false, reason: `Need ${stoneCost} stone.` };
  state.treasury -= goldCost;
  state.commodities.timber.stock -= timberCost;
  state.commodities.stone.stock -= stoneCost;
  b.level++;
  if (b.capacity > 0) b.capacity += 2;
  b.workerSlots += 1;
  if (b.type === 'cottage') {
    state.regionalWealth = (state.regionalWealth ?? 85) + 18 * b.level;
    state.approval = computeApproval(state);
  }
  state.prestige = clamp(state.prestige + 16, 0, 1000);
  spawnParticles(state, b.x, b.y, 'dust', 14, '#f5d78e');
  spawnFloatingText(state, b.x, b.y - 46, `${b.name} Lv.${b.level}!`, '#f5d78e');
  addChronicle(state, 'decree', `Upgraded ${b.name} to Level ${b.level}.`);
  soundEngine.playBuild();
  return { ok: true };
}

export function craftRecipe(state: WorldState, recipeId: string): { ok: boolean; reason?: string } {
  const r = CRAFTING_RECIPES.find((x) => x.id === recipeId);
  if (!r) return { ok: false, reason: 'Recipe not found.' };
  if (r.requiresBuilding && !state.buildings.some((b) => b.built && b.type === r.requiresBuilding)) {
    return { ok: false, reason: `Requires ${BUILDING_BLUEPRINTS[r.requiresBuilding].label}.` };
  }
  if (state.treasury < r.goldCost) return { ok: false, reason: `Need ${r.goldCost} crowns.` };
  for (const [k, qty] of Object.entries(r.inputs) as [CommodityId, number][]) {
    if (state.commodities[k].stock < qty) {
      return { ok: false, reason: `Need ${qty} ${state.commodities[k].label}.` };
    }
  }
  state.treasury -= r.goldCost;
  for (const [k, qty] of Object.entries(r.inputs) as [CommodityId, number][]) {
    state.commodities[k].stock -= qty;
  }
  for (const [k, qty] of Object.entries(r.outputs) as [CommodityId, number][]) {
    const charcoalBonus = k === 'firewood' && hasPerk(state, 'charcoal_burning') ? 1.5 : 1;
    state.commodities[k].stock += Math.round(qty * charcoalBonus);
  }
  if (r.toolsDelta) state.craftedTools = (state.craftedTools ?? 0) + r.toolsDelta;
  if (r.prestigeDelta) state.prestige = clamp(state.prestige + r.prestigeDelta, 0, 1000);
  if (r.moraleDelta) {
    for (const v of getLivingVillagers(state)) {
      v.mentalHealth = clamp(v.mentalHealth + r.moraleDelta, 0, 100);
      v.stress = clamp(v.stress - r.moraleDelta * 0.8, 0, 100);
      v.mentalState = getMentalState(v.mentalHealth);
    }
  }
  addChronicle(state, 'economy', `Town workshop completed: ${r.label}.`);
  soundEngine.playBuild();
  return { ok: true };
}

export function recruitCandidate(state: WorldState, recruitId: string): { ok: boolean; reason?: string } {
  if (!state.recruits) state.recruits = generateRecruits(state);
  const idx = state.recruits.findIndex((r) => r.id === recruitId);
  if (idx === -1) return { ok: false, reason: 'Candidate already left.' };
  const cand = state.recruits[idx];
  if (state.treasury < cand.signOnFee) return { ok: false, reason: `Need ${cand.signOnFee} crowns signing fee.` };

  state.treasury -= cand.signOnFee;
  const home = state.buildings.find((b) => b.built && b.type === 'cottage') ?? state.buildings[0];
  const recruited = createVillager({
    name: cand.name,
    surname: cand.surname,
    sex: cand.sex,
    age: cand.age,
    year: state.year,
    job: cand.job,
    trait: cand.trait,
    skill: cand.skill,
    combatSkill: cand.combatSkill,
    talents: [cand.talent],
    homeId: home.id,
    x: 515,
    y: 470,
    loyalty: cand.isMercenary ? 58 : 74,
    lastMemory: `Recruited by Lord ${state.lord.name.split(' ')[0]} with the ${TALENT_DEFS[cand.talent.id].label} talent.`,
  });
  state.villagers.push(recruited);
  state.recruits.splice(idx, 1);
  assignDailyTarget(state, recruited);
  spawnParticles(state, recruited.x, recruited.y - 10, 'spark', 8, '#f5d78e');
  spawnFloatingText(state, recruited.x, recruited.y - 30, `${recruited.name} joined!`, '#f5d78e');
  addChronicle(
    state,
    'lineage',
    `Recruited ${recruited.name} ${recruited.surname} (${JOB_DEFS[recruited.job].label}, ${cand.talent.tier} ${TALENT_DEFS[cand.talent.id].label}).`
  );
  soundEngine.playCoin();
  return { ok: true };
}

export function refreshRecruitBoard(state: WorldState): { ok: boolean; reason?: string } {
  const cost = state.recruitRefreshCost ?? 12;
  if (state.treasury < cost) return { ok: false, reason: `Need ${cost} crowns.` };
  state.treasury -= cost;
  state.recruits = generateRecruits(state);
  addChronicle(state, 'decree', `Sent riders out for ${cost}c to invite new craftsmen & mercenaries.`);
  soundEngine.playSelect();
  return { ok: true };
}

export function summonCaravan(state: WorldState): { ok: boolean; reason?: string } {
  const fee = 15;
  if (state.treasury < fee) return { ok: false, reason: `Need ${fee} crowns messenger fee.` };
  state.treasury -= fee;
  state.travellingMerchant = generateTravellingMerchant(state);
  addChronicle(state, 'economy', `Sent a courier (${fee}c) summoning ${state.travellingMerchant.name} to the town square.`);
  soundEngine.playBell();
  return { ok: true };
}

export function executeCaravanTrade(
  state: WorldState,
  offerId: string,
  qty: number
): { ok: boolean; reason?: string } {
  const cm = state.travellingMerchant;
  if (!cm || !cm.active) return { ok: false, reason: 'No travelling merchant is currently in town.' };
  const offer = cm.offers.find((o) => o.id === offerId);
  if (!offer || offer.remainingQty < qty || qty <= 0) return { ok: false, reason: 'Offer exhausted.' };
  const total = offer.unitPrice * qty;
  const com = state.commodities[offer.commodity];
  if (offer.mode === 'buy') {
    if (state.treasury < total) return { ok: false, reason: `Need ${total} crowns.` };
    state.treasury -= total;
    com.stock += qty;
    state.seasonalTradeNet -= total;
    addChronicle(state, 'economy', `Bought ${qty} ${com.label} from ${cm.name} for ${total}c.`);
  } else {
    if (com.stock < qty) return { ok: false, reason: `Need ${qty} ${com.label} in stock.` };
    com.stock -= qty;
    state.treasury += total;
    state.seasonalTradeNet += total;
    addChronicle(state, 'economy', `Sold ${qty} ${com.label} to ${cm.name} for ${total}c.`);
  }
  offer.remainingQty -= qty;
  soundEngine.playCoin();
  return { ok: true };
}

export function executeVillagerTrade(
  state: WorldState,
  villagerId: string,
  commodity: CommodityId,
  mode: 'buy' | 'sell',
  unitPrice: number,
  qty: number
): { ok: boolean; reason?: string } {
  const v = state.villagers.find((x) => x.id === villagerId);
  if (!v || !v.alive) return { ok: false, reason: 'Villager unavailable.' };
  const com = state.commodities[commodity];
  const total = Math.max(1, Math.round(unitPrice * qty));
  if (mode === 'buy') {
    if (state.treasury < total) return { ok: false, reason: `Need ${total} crowns.` };
    state.treasury -= total;
    com.stock += qty;
    v.wealth += total;
    v.loyalty = clamp(v.loyalty + 2.5, 0, 100);
    state.seasonalTradeNet -= total;
    addMemory(v, `Sold ${qty} ${com.label} directly to the Lord for ${total}c.`);
    addChronicle(state, 'economy', `Bought ${qty} ${com.label} from ${v.name} ${v.surname} (${total}c).`);
  } else {
    if (com.stock < qty) return { ok: false, reason: `Need ${qty} ${com.label}.` };
    com.stock -= qty;
    state.treasury += total;
    v.wealth = Math.max(0, v.wealth - Math.min(v.wealth, Math.round(total * 0.4)));
    v.loyalty = clamp(v.loyalty + 1.5, 0, 100);
    state.seasonalTradeNet += total;
    addMemory(v, `Purchased ${qty} ${com.label} from the manor stores.`);
    addChronicle(state, 'economy', `Sold ${qty} ${com.label} to ${v.name} ${v.surname} (${total}c).`);
  }
  updateNpcBrain(state, v);
  spawnParticles(state, v.x, v.y - 16, 'coin', 5, '#f5c36b');
  spawnFloatingText(state, v.x, v.y - 30, mode === 'buy' ? `+${qty} ${com.label}` : `+${total}c`, '#f5d78e');
  soundEngine.playCoin();
  return { ok: true };
}

export function hireGuard(state: WorldState, isMercenary: boolean): { ok: boolean; reason?: string } {
  const hireCost = isMercenary ? 55 : 28;
  if (state.treasury < hireCost) return { ok: false, reason: `Need ${hireCost} crowns signing fee.` };
  state.treasury -= hireCost;

  const home = state.buildings.find((b) => b.built && b.type === 'cottage') ?? state.buildings[0];
  const recruit = createVillager({
    surname: isMercenary ? pick(['Vane', 'Ironhand', 'Crow', 'Kestrel', 'Storm']) : pick(HOUSE_SURNAMES),
    sex: Math.random() < 0.85 ? 'Male' : 'Female',
    age: isMercenary ? 27 + Math.floor(Math.random() * 11) : 20 + Math.floor(Math.random() * 12),
    year: state.year,
    job: isMercenary ? 'Mercenary' : 'Guard',
    homeId: home.id,
    combatSkill: isMercenary ? 18 : 11,
    x: 1010,
    y: 345,
    loyalty: isMercenary ? 54 : 76,
    lastMemory: isMercenary
      ? 'Hired as a paid sellsword. Expects prompt seasonal wages.'
      : 'Enlisted in the Aldervale Watch to defend neighbors.',
  });
  state.villagers.push(recruit);
  addChronicle(
    state,
    'combat',
    isMercenary
      ? `Hired mercenary ${recruit.name} ${recruit.surname} (${JOB_DEFS.Mercenary.baseWage}c/season).`
      : `Recruited ${recruit.name} ${recruit.surname} into the village militia.`
  );
  soundEngine.playCoin();
  spawnFloatingText(state, recruit.x, recruit.y - 28, isMercenary ? 'Mercenary Hired' : 'Guard Enlisted', '#f5d78e');
  return { ok: true };
}

export function tradeCommodity(
  state: WorldState,
  id: CommodityId,
  mode: 'buy' | 'sell',
  qty: number
): { ok: boolean; reason?: string } {
  const c = state.commodities[id];
  if (!c || qty <= 0) return { ok: false, reason: 'Invalid order.' };
  const total = c.price * qty;
  if (mode === 'buy') {
    if (state.treasury < total) return { ok: false, reason: `Need ${total} crowns.` };
    state.treasury -= total;
    c.stock += qty;
    state.seasonalTradeNet -= total;
    addChronicle(state, 'economy', `Imported ${qty} ${c.label} for ${total} crowns.`);
  } else {
    if (c.stock < qty) return { ok: false, reason: `Not enough ${c.label}.` };
    c.stock -= qty;
    state.treasury += total;
    state.seasonalTradeNet += total;
    addChronicle(state, 'economy', `Exported ${qty} ${c.label} for ${total} crowns.`);
  }
  soundEngine.playCoin();
  return { ok: true };
}

export function takeLoan(state: WorldState, amount: number, seasons: number): { ok: boolean; reason?: string } {
  const maxDebt = 250 + state.rankIndex * 180 + Math.max(0, state.creditRating - 500) * 0.6;
  const currentDebt = state.loans.reduce((s, l) => s + l.remaining, 0);
  if (currentDebt + amount > maxDebt) {
    return { ok: false, reason: `Credit limit reached (${Math.round(maxDebt)}c max).` };
  }
  const loan: BankLoan = {
    id: uid('loan'),
    lender: state.buildings.some((b) => b.built && b.type === 'bank') ? 'Aldervale Charter Bank' : 'Highmarch Guild Bank',
    principal: amount,
    remaining: amount,
    interestRatePerSeason: getEffectiveLoanRate(state),
    seasonsRemaining: seasons,
    takenYear: state.year,
    takenSeason: state.season,
    missedPayments: 0,
  };
  state.loans.push(loan);
  state.treasury += amount;
  addChronicle(state, 'economy', `Borrowed ${amount} crowns from ${loan.lender} at ${Math.round(loan.interestRatePerSeason * 100)}%/season.`);
  soundEngine.playCoin();
  return { ok: true };
}

export function repayLoan(state: WorldState, loanId: string, amount: number): { ok: boolean; reason?: string } {
  const idx = state.loans.findIndex((l) => l.id === loanId);
  if (idx === -1) return { ok: false, reason: 'Loan not found.' };
  const loan = state.loans[idx];
  const pay = Math.min(amount, loan.remaining);
  if (state.treasury < pay) return { ok: false, reason: `Need ${pay} crowns.` };
  state.treasury -= pay;
  loan.remaining -= pay;
  state.creditRating = clamp(state.creditRating + Math.round(pay * 0.25), 300, 850);
  if (loan.remaining <= 0) {
    state.loans.splice(idx, 1);
    state.prestige = clamp(state.prestige + 12, 0, 1000);
    addChronicle(state, 'economy', `Settled ${loan.lender} loan in full.`);
  }
  soundEngine.playCoin();
  return { ok: true };
}

export function bankReserveAction(state: WorldState, mode: 'deposit' | 'withdraw', amount: number): { ok: boolean; reason?: string } {
  if (mode === 'deposit') {
    if (state.treasury < amount) return { ok: false, reason: `Need ${amount} crowns.` };
    state.treasury -= amount;
    state.bankDeposit += amount;
  } else {
    if (state.bankDeposit < amount) return { ok: false, reason: `Insufficient reserves.` };
    state.bankDeposit -= amount;
    state.treasury += amount;
  }
  soundEngine.playCoin();
  return { ok: true };
}

export function treatVillager(state: WorldState, villagerId: string): { ok: boolean; reason?: string } {
  const v = state.villagers.find((x) => x.id === villagerId);
  if (!v || !v.alive) return { ok: false, reason: 'Villager unavailable.' };
  if (state.commodities.herbs.stock < 2 && state.treasury < 12) {
    return { ok: false, reason: 'Need 2 Herbs or 12 crowns for tincture.' };
  }
  if (state.commodities.herbs.stock >= 2) {
    state.commodities.herbs.stock -= 2;
  } else {
    state.treasury -= 12;
  }
  v.disease = 'Healthy';
  v.diseaseDays = 0;
  v.health = clamp(v.health + 28, 0, 100);
  v.loyalty = clamp(v.loyalty + 8, 0, 100);
  v.stress = clamp(v.stress - 10, 0, 100);
  addMemory(v, 'Received healing tonic personally ordered by the Lord.');
  updateNpcBrain(state, v);
  spawnParticles(state, v.x, v.y - 16, 'heart', 5, '#6ee7b7');
  soundEngine.playSelect();
  return { ok: true };
}

export function grantBonus(state: WorldState, villagerId: string): { ok: boolean; reason?: string } {
  const v = state.villagers.find((x) => x.id === villagerId);
  if (!v || !v.alive) return { ok: false, reason: 'Villager unavailable.' };
  if (state.treasury < 15) return { ok: false, reason: 'Need 15 crowns.' };
  state.treasury -= 15;
  v.wealth += 15;
  v.loyalty = clamp(v.loyalty + 14, 0, 100);
  v.stress = clamp(v.stress - 16, 0, 100);
  v.mentalHealth = clamp(v.mentalHealth + 12, 0, 100);
  v.mentalState = getMentalState(v.mentalHealth);
  v.unpaidSeasons = 0;
  addMemory(v, 'Rewarded with 15 silver crowns from the Lord’s purse.');
  updateNpcBrain(state, v);
  spawnParticles(state, v.x, v.y - 18, 'coin', 6, '#f5c36b');
  spawnFloatingText(state, v.x, v.y - 30, '+15c Gift', '#f5d78e');
  soundEngine.playCoin();
  return { ok: true };
}

export function hostFestival(state: WorldState): { ok: boolean; reason?: string } {
  if (state.festivalCooldown > 0) return { ok: false, reason: `Festival available in ${state.festivalCooldown} days.` };
  if (state.treasury < 40) return { ok: false, reason: 'Need 40 crowns to host a feast.' };
  state.treasury -= 40;
  state.commodities.bread.stock = Math.max(0, state.commodities.bread.stock - 10);
  state.unrest = clamp(state.unrest - 16, 0, 100);
  state.prestige = clamp(state.prestige + 18, 0, 1000);
  state.festivalCooldown = 10;
  for (const v of getLivingVillagers(state)) {
    v.stress = clamp(v.stress - 22, 0, 100);
    v.mentalHealth = clamp(v.mentalHealth + 18, 0, 100);
    v.loyalty = clamp(v.loyalty + 10, 0, 100);
    v.mentalState = getMentalState(v.mentalHealth);
    v.speechBubble = 'To the Lord’s good health!';
    v.speechTimer = 4.5;
  }
  state.lastDecree = 'Hosted a lantern festival on the village green.';
  addChronicle(state, 'decree', 'A lantern festival lifted spirits and eased worries across Aldervale.');
  soundEngine.playBell();
  return { ok: true };
}

export function resolveStoryChoice(state: WorldState, choice: StoryChoice) {
  state.treasury += choice.goldDelta;
  if (choice.foodDelta >= 0) {
    state.commodities.bread.stock += choice.foodDelta;
  } else {
    state.commodities.bread.stock = Math.max(0, state.commodities.bread.stock + choice.foodDelta);
  }
  state.commodities.herbs.stock = Math.max(0, state.commodities.herbs.stock + choice.herbsDelta);
  state.unrest = clamp(state.unrest + choice.unrestDelta, 0, 100);
  state.prestige = clamp(state.prestige + choice.prestigeDelta, 0, 1000);
  for (const v of getLivingVillagers(state)) {
    v.mentalHealth = clamp(v.mentalHealth + choice.moraleDelta, 0, 100);
    v.stress = clamp(v.stress + choice.stressDelta, 0, 100);
    v.loyalty = clamp(v.loyalty + Math.round(choice.moraleDelta * 0.5), 0, 100);
    v.mentalState = getMentalState(v.mentalHealth);
  }
  state.lastDecree = choice.label;
  state.lastOutcome = choice.outcome;
  addChronicle(state, 'story', choice.outcome);
  state.activeEvent = null;
  state.speed = 1;
  soundEngine.playBell();
}

export function skipToNextSeason(state: WorldState) {
  const remainingDays = DAYS_PER_SEASON - state.day + 1;
  for (let i = 0; i < remainingDays; i++) {
    state.hour = 12;
    processNewDay(state);
    if (state.activeEvent || state.raiders.length > 0 || state.screen === 'GAME_OVER') break;
  }
}

export function saveGame(state: WorldState) {
  try {
    const clean = {
      ...state,
      particles: [],
      floatingTexts: [],
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
}

export function hasSavedGame(): boolean {
  try {
    return Boolean(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export function loadSavedGame(): WorldState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorldState;
    if (!parsed || !parsed.villagers || !parsed.buildings) return null;
    hydrateWorldState(parsed);
    parsed.screen = 'PLAYING';
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

// =========================================================================
// MANOR LORDS PLAYER ACTIONS (Dev Perks, Policies, Burgage Plots, Militia, Camps)
// =========================================================================

export function unlockDevPerk(state: WorldState, perkId: DevPerkId): { ok: boolean; reason?: string } {
  const def = DEV_PERKS.find((p) => p.id === perkId);
  if (!def) return { ok: false, reason: 'Perk not found.' };
  if (hasPerk(state, perkId)) return { ok: false, reason: 'Already unlocked.' };
  if (def.requires && !hasPerk(state, def.requires)) {
    const reqDef = DEV_PERKS.find((p) => p.id === def.requires);
    return { ok: false, reason: `Unlock ${reqDef?.label ?? def.requires} first.` };
  }
  if ((state.devPoints ?? 0) < 1) return { ok: false, reason: 'Need 1 Development Point (grow settlement).' };
  state.devPoints = (state.devPoints ?? 1) - 1;
  state.unlockedPerks = [...(state.unlockedPerks ?? []), perkId];
  state.prestige = clamp(state.prestige + 14, 0, 1000);
  addChronicle(state, 'decree', `Adopted settlement development: ${def.label}.`);
  soundEngine.playBell();
  return { ok: true };
}

export function toggleManorPolicy(state: WorldState, policyId: PolicyId): { ok: boolean; reason?: string } {
  const def = MANOR_POLICIES.find((p) => p.id === policyId);
  if (!def) return { ok: false, reason: 'Policy not found.' };
  const active = state.policies ?? [];
  if (active.includes(policyId)) {
    state.policies = active.filter((p) => p !== policyId);
    addChronicle(state, 'decree', `Rescinded manor policy: ${def.label}.`);
  } else {
    state.policies = [...active, policyId];
    addChronicle(state, 'decree', `Proclaimed manor policy: ${def.label}.`);
  }
  state.approval = computeApproval(state);
  soundEngine.playSelect();
  return { ok: true };
}

export function installBurgageExtension(
  state: WorldState,
  buildingId: string,
  ext: BurgageExtension
): { ok: boolean; reason?: string } {
  const b = state.buildings.find((x) => x.id === buildingId);
  if (!b || !b.built || b.type !== 'cottage') return { ok: false, reason: 'Select a built Burgage Plot.' };
  if ((b.burgageExtension ?? 'none') === ext) return { ok: false, reason: 'Already installed.' };
  if ((ext === 'cobbler' || ext === 'brewer') && b.level < 2) {
    return { ok: false, reason: 'Artisan workshops require Burgage Lv.2+.' };
  }
  const def = BURGAGE_EXTENSION_DEFS[ext];
  const wealth = state.regionalWealth ?? 0;
  if (wealth < def.costWealth && state.treasury < def.costWealth) {
    return { ok: false, reason: `Need ${def.costWealth} Regional Wealth (or Treasury).` };
  }
  if (state.commodities.timber.stock < def.costTimber) {
    return { ok: false, reason: `Need ${def.costTimber} Timber.` };
  }
  if (wealth >= def.costWealth) state.regionalWealth = wealth - def.costWealth;
  else state.treasury -= def.costWealth;
  state.commodities.timber.stock -= def.costTimber;
  b.burgageExtension = ext;
  state.approval = computeApproval(state);
  spawnParticles(state, b.x, b.y, 'dust', 10, '#d8c59d');
  spawnFloatingText(state, b.x, b.y - 36, `${def.label} Added`, '#f5d78e');
  addChronicle(state, 'decree', `Added ${def.label} to ${b.name}.`);
  soundEngine.playBuild();
  return { ok: true };
}

export function buyLivestock(
  state: WorldState,
  kind: 'oxen' | 'sheep' | 'horses'
): { ok: boolean; reason?: string } {
  const costs = { oxen: 28, sheep: 18, horses: 36 };
  const labels = { oxen: 'Draft Ox', sheep: 'Wool Sheep', horses: 'Trade Horse' };
  const cost = costs[kind];
  if (state.treasury < cost) return { ok: false, reason: `Need ${cost} crowns.` };
  state.treasury -= cost;
  const cur = state.livestock ?? { oxen: 1, sheep: 2, horses: 0 };
  state.livestock = { ...cur, [kind]: cur[kind] + 1 };
  addChronicle(state, 'economy', `Purchased a ${labels[kind]} for ${cost}c.`);
  soundEngine.playCoin();
  return { ok: true };
}

export function unlockTradeRoute(state: WorldState, routeId: string): { ok: boolean; reason?: string } {
  const route = state.tradeRoutes?.find((r) => r.id === routeId);
  if (!route) return { ok: false, reason: 'Route not found.' };
  if (route.unlocked) return { ok: false, reason: 'Route already established.' };
  const cost = hasPerk(state, 'trade_logistics') ? Math.round(route.unlockCost * 0.5) : route.unlockCost;
  if ((state.regionalWealth ?? 0) >= cost) {
    state.regionalWealth = (state.regionalWealth ?? 0) - cost;
  } else if (state.treasury >= cost) {
    state.treasury -= cost;
  } else {
    return { ok: false, reason: `Need ${cost} Regional Wealth or Treasury.` };
  }
  route.unlocked = true;
  addChronicle(state, 'economy', `Established permanent ${route.mode} route with ${route.town} (${state.commodities[route.commodity].label}).`);
  soundEngine.playCoin();
  return { ok: true };
}

export function taxRegionalWealth(state: WorldState): { ok: boolean; reason?: string } {
  const rw = Math.round(state.regionalWealth ?? 0);
  if (rw < 20) return { ok: false, reason: 'Need at least 20 Regional Wealth to tithe.' };
  const cut = Math.round(rw * 0.35);
  state.regionalWealth = rw - cut;
  state.treasury += cut;
  state.unrest = clamp(state.unrest + 5, 0, 100);
  state.approval = computeApproval(state);
  addChronicle(state, 'economy', `Collected ${cut}c manor tithe from settlement Regional Wealth.`);
  soundEngine.playCoin();
  return { ok: true };
}

export function setMilitiaStance(state: WorldState, stance: MilitiaStance) {
  state.militiaStance = stance;
  for (const v of getLivingVillagers(state)) {
    if (v.job === 'Guard' || v.job === 'Mercenary') {
      assignDailyTarget(state, v);
    }
  }
  if (stance === 'rally') {
    soundEngine.playHorn();
    addChronicle(state, 'combat', 'Sounded the muster horn! Militia rallied to the town square.');
  } else {
    soundEngine.playSelect();
  }
}

export function upgradeRetinueGear(state: WorldState): { ok: boolean; reason?: string } {
  const tier = state.retinueTier ?? 1;
  if (tier >= 3) return { ok: false, reason: 'Retinue already wears Royal Plate.' };
  const goldCost = tier === 1 ? 65 : 110;
  const ironCost = tier === 1 ? 6 : 12;
  if (state.treasury < goldCost) return { ok: false, reason: `Need ${goldCost} crowns.` };
  if (state.commodities.iron.stock < ironCost) return { ok: false, reason: `Need ${ironCost} Iron.` };
  state.treasury -= goldCost;
  state.commodities.iron.stock -= ironCost;
  state.retinueTier = tier + 1;
  state.prestige = clamp(state.prestige + 22, 0, 1000);
  addChronicle(state, 'combat', `Outfitted Manor Retinue & Militia in Tier ${state.retinueTier} armor (+25% combat power).`);
  soundEngine.playBuild();
  return { ok: true };
}

export function raidBanditCamp(state: WorldState, campId: string): { ok: boolean; reason?: string } {
  const idx = state.banditCamps?.findIndex((c) => c.id === campId) ?? -1;
  if (idx === -1 || !state.banditCamps) return { ok: false, reason: 'Camp already cleared.' };
  const camp = state.banditCamps[idx];
  const { guards, mercenaries, totalPower } = getGuardCount(state);
  if (guards + mercenaries < 2) {
    return { ok: false, reason: 'Need at least 2 Guards or Mercenaries to march.' };
  }
  if (totalPower + 8 < camp.strength) {
    return { ok: false, reason: `Militia Power (${totalPower}) too low vs Camp (${camp.strength}). Upgrade Retinue or enlist guards!` };
  }
  state.banditCamps.splice(idx, 1);
  state.treasury += camp.lootGold;
  state.regionalWealth = (state.regionalWealth ?? 85) + Math.round(camp.lootGold * 0.4);
  state.influence = (state.influence ?? 60) + camp.influenceReward;
  state.prestige = clamp(state.prestige + 24, 0, 1000);
  state.raidsRepelled += 1;
  addChronicle(
    state,
    'combat',
    `Militia stormed ${camp.name}! Seized ${camp.lootGold}c loot and earned +${camp.influenceReward} Influence.`
  );
  soundEngine.playClash();
  return { ok: true };
}

export function claimInfluenceHonor(state: WorldState): { ok: boolean; reason?: string } {
  if ((state.influence ?? 0) < 100) return { ok: false, reason: 'Need 100 Lord Influence.' };
  state.influence = (state.influence ?? 100) - 100;
  state.prestige = clamp(state.prestige + 55, 0, 1000);
  state.devPoints = (state.devPoints ?? 0) + 1;
  addChronicle(state, 'story', 'Spent 100 Influence at the King’s Court to claim a Shire Charter Honor (+55 Prestige, +1 Dev Point).');
  soundEngine.playBell();
  return { ok: true };
}
