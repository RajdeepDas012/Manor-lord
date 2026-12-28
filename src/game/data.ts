import { BuildingBlueprint, BuildingType, CommodityId, JobDef, JobId, PersonalityTrait, Season, StoryEvent } from './types';

export const WORLD_WIDTH = 1480;
export const WORLD_HEIGHT = 900;
export const DAYS_PER_SEASON = 10;

export const ART_ASSETS = {
  titleBackdrop: '/src/assets/images/title_village_backdrop_1798459359891.jpg',
  lordPortrait: '/src/assets/images/lord_portrait_1798459360669.jpg',
  feast: '/src/assets/images/event_harvest_feast_1798459359863.jpg',
  winter: '/src/assets/images/event_winter_storm_1798459361583.jpg',
  caravan: '/src/assets/images/event_merchant_caravan_1798459361768.jpg',
} as const;

export const SEASONS: Season[] = ['Spring', 'Summer', 'Autumn', 'Winter'];

export const CHARTER_RANKS = [
  { name: 'Hamlet', prestigeRequired: 0, popRequired: 0, taxCapBonus: 0 },
  { name: 'Free Village', prestigeRequired: 120, popRequired: 14, taxCapBonus: 20 },
  { name: 'Market Town', prestigeRequired: 280, popRequired: 18, taxCapBonus: 45 },
  { name: 'Shire Barony', prestigeRequired: 500, popRequired: 24, taxCapBonus: 80 },
  { name: 'Grand Earldom', prestigeRequired: 800, popRequired: 30, taxCapBonus: 140 },
];

export const MALE_NAMES = [
  'Alden', 'Bram', 'Cedric', 'Doran', 'Edmund', 'Fletcher', 'Garrick', 'Hal', 'Hugh',
  'Ivor', 'Julian', 'Leofric', 'Martin', 'Oswin', 'Piers', 'Rowan', 'Simon', 'Thomas', 'Walter', 'Willem',
];

export const FEMALE_NAMES = [
  'Agnes', 'Beatrice', 'Clara', 'Edith', 'Elinor', 'Freya', 'Greta', 'Hannah', 'Isolde',
  'Joan', 'Mabel', 'Margery', 'Nora', 'Opal', 'Rosamund', 'Sybil', 'Tamsin', 'Winifred', 'Ysolde',
];

export const HOUSE_SURNAMES = [
  'Alder', 'Ashford', 'Blackwood', 'Bramble', 'Briar', 'Crowley', 'Dunwell', 'Farrow',
  'Greenfield', 'Hargrave', 'Holloway', 'Larkin', 'Miller', 'Oakley', 'Redstone', 'Thorn', 'Wainwright', 'Whitaker',
];

export const PERSONALITY_TRAITS: PersonalityTrait[] = [
  'Industrious', 'Loyal', 'Greedy', 'Stoic', 'Anxious', 'Kind', 'Ambitious', 'Devout', 'Bitter', 'Jovial',
];

export const SKIN_TONES = ['#e7c3a3', '#d8a982', '#c89268', '#f0cfb2', '#a8744f'];
export const HAIR_COLORS = ['#3b2a1d', '#5c3d22', '#261e1a', '#8c5a2b', '#b88e4d', '#7d7a74'];
export const TUNIC_COLORS = ['#566d4a', '#7c5338', '#465d75', '#8b463d', '#6e5c45', '#5d4d6b', '#4d6f6a', '#937846'];

export const JOB_DEFS: Record<JobId, JobDef> = {
  Unassigned: { id: 'Unassigned', label: 'Laborer', baseWage: 2, summary: 'Odd jobs, hauling & assisting builds', combat: false },
  Builder: { id: 'Builder', label: 'Builder', baseWage: 6, buildingType: 'builder_yard', summary: 'Constructs & upgrades town buildings fast', combat: false },
  Child: { id: 'Child', label: 'Child', baseWage: 0, summary: 'Grows into a youth at age 12', combat: false },
  Farmer: { id: 'Farmer', label: 'Farmer', baseWage: 4, buildingType: 'farm', summary: 'Plows, seeds, tends & harvests grain', combat: false },
  Fisher: { id: 'Fisher', label: 'Fisherman', baseWage: 4, buildingType: 'fishing_hut', summary: 'Catches fresh fish from the creek', combat: false },
  Woodcutter: { id: 'Woodcutter', label: 'Woodcutter', baseWage: 4, buildingType: 'timber_mill', summary: 'Fells timber & splits hearth firewood', combat: false },
  Hunter: { id: 'Hunter', label: 'Hunter', baseWage: 5, buildingType: 'hunting_camp', summary: 'Tracks deer for meat & leather hides', combat: false },
  Forager: { id: 'Forager', label: 'Forager', baseWage: 4, buildingType: 'forager_hut', summary: 'Gathers forest berries & medicinal herbs', combat: false },
  OxHandler: { id: 'OxHandler', label: 'Ox Driver', baseWage: 4, buildingType: 'hitching_post', summary: 'Guides oxen hauling timber & heavy plows', combat: false },
  Miner: { id: 'Miner', label: 'Stone Mason', baseWage: 5, buildingType: 'quarry', summary: 'Extracts stone and iron ore', combat: false },
  Baker: { id: 'Baker', label: 'Baker', baseWage: 5, buildingType: 'bakery', summary: 'Bakes grain into nutritious bread', combat: false },
  Blacksmith: { id: 'Blacksmith', label: 'Blacksmith', baseWage: 6, buildingType: 'smithy', summary: 'Forges iron tools & arms the guard', combat: false },
  Merchant: { id: 'Merchant', label: 'Merchant', baseWage: 6, buildingType: 'market', summary: 'Runs market stalls & regional wealth trade', combat: false },
  Tavernkeeper: { id: 'Tavernkeeper', label: 'Tavernkeeper', baseWage: 5, buildingType: 'tavern', summary: 'Brews ale & lifts village approval', combat: false },
  Apothecary: { id: 'Apothecary', label: 'Apothecary', baseWage: 6, buildingType: 'apothecary', summary: 'Gathers herbs & cures sickness', combat: false },
  Weaver: { id: 'Weaver', label: 'Weaver', baseWage: 4, buildingType: 'weaver', summary: 'Spins wool & hides into warm clothes', combat: false },
  Scholar: { id: 'Scholar', label: 'Steward', baseWage: 6, buildingType: 'chapel', summary: 'Tends church approval, influence & chronicles', combat: false },
  Guard: { id: 'Guard', label: 'Village Guard', baseWage: 7, buildingType: 'watchtower', summary: 'Local militia protecting the town', combat: true },
  Mercenary: { id: 'Mercenary', label: 'Mercenary', baseWage: 14, buildingType: 'watchtower', summary: 'Elite sellsword; deserts if unpaid', combat: true },
};

export const ASSIGNABLE_JOBS: JobId[] = [
  'Unassigned',
  'Builder',
  'Farmer',
  'Fisher',
  'Woodcutter',
  'Hunter',
  'Forager',
  'OxHandler',
  'Miner',
  'Baker',
  'Blacksmith',
  'Merchant',
  'Tavernkeeper',
  'Apothecary',
  'Weaver',
  'Scholar',
  'Guard',
];

export const COMMODITY_META: Record<CommodityId, { label: string; basePrice: number; startStock: number }> = {
  grain: { label: 'Grain', basePrice: 3, startStock: 90 },
  bread: { label: 'Bread', basePrice: 6, startStock: 65 },
  fish: { label: 'Fish', basePrice: 5, startStock: 24 },
  meat: { label: 'Venison & Meat', basePrice: 7, startStock: 18 },
  berries: { label: 'Berries', basePrice: 4, startStock: 22 },
  timber: { label: 'Timber', basePrice: 4, startStock: 75 },
  firewood: { label: 'Firewood', basePrice: 3, startStock: 48 },
  stone: { label: 'Stone', basePrice: 6, startStock: 40 },
  iron: { label: 'Iron', basePrice: 11, startStock: 18 },
  wool: { label: 'Wool', basePrice: 5, startStock: 26 },
  leather: { label: 'Leather', basePrice: 7, startStock: 16 },
  cloth: { label: 'Cloth', basePrice: 10, startStock: 22 },
  ale: { label: 'Ale', basePrice: 8, startStock: 24 },
  herbs: { label: 'Herbs', basePrice: 9, startStock: 16 },
};

export const BUILDING_BLUEPRINTS: Record<BuildingType, BuildingBlueprint> = {
  manor: {
    type: 'manor', label: 'Lord’s Manor', costGold: 0, costTimber: 0, costStone: 0, upkeep: 4,
    capacity: 6, workerSlots: 0, width: 132, height: 88, preferredZone: 'hill',
    summary: 'Seat of the ruling dynasty, retinue hall, and treasury vault.', buildable: false,
  },
  townhall: {
    type: 'townhall', label: 'Main Townhall', costGold: 150, costTimber: 28, costStone: 36, upkeep: 5,
    capacity: 2, workerSlots: 2, jobProvided: 'Scholar', width: 118, height: 88, preferredZone: 'village',
    summary: 'Civic heart of the town with clock tower; boosts taxes, prestige & approval.', buildable: true,
  },
  cottage: {
    type: 'cottage', label: 'Burgage Plot', costGold: 32, costTimber: 14, costStone: 4, upkeep: 1,
    capacity: 4, workerSlots: 0, width: 64, height: 52, preferredZone: 'village',
    summary: 'Family burgage with backyard plot; upgrade Lv.1–3 & add artisan extensions.', buildable: true,
  },
  farm: {
    type: 'farm', label: 'Wheat Farm', costGold: 28, costTimber: 10, costStone: 2, upkeep: 1,
    capacity: 0, workerSlots: 2, jobProvided: 'Farmer', width: 112, height: 76, preferredZone: 'farmland',
    summary: 'Cycles plowing, seeding, growing, ripening & harvesting wheat.', buildable: true,
  },
  fishing_hut: {
    type: 'fishing_hut', label: 'Fishing Hut', costGold: 36, costTimber: 14, costStone: 4, upkeep: 1,
    capacity: 0, workerSlots: 2, jobProvided: 'Fisher', width: 76, height: 58, preferredZone: 'river',
    summary: 'Riverbank stilt hut with pier & boat supplying steady fresh fish.', buildable: true,
  },
  hunting_camp: {
    type: 'hunting_camp', label: 'Hunting Camp', costGold: 30, costTimber: 12, costStone: 2, upkeep: 1,
    capacity: 0, workerSlots: 2, jobProvided: 'Hunter', width: 72, height: 56, preferredZone: 'forest',
    summary: 'Forest hunters harvest wild venison meat & raw leather hides.', buildable: true,
  },
  forager_hut: {
    type: 'forager_hut', label: 'Forager Hut', costGold: 26, costTimber: 10, costStone: 2, upkeep: 1,
    capacity: 0, workerSlots: 2, jobProvided: 'Forager', width: 66, height: 54, preferredZone: 'forest',
    summary: 'Gathers wild woodland berries & medicinal herbs in Spring–Autumn.', buildable: true,
  },
  hitching_post: {
    type: 'hitching_post', label: 'Ox Hitching Post', costGold: 24, costTimber: 10, costStone: 0, upkeep: 1,
    capacity: 0, workerSlots: 1, jobProvided: 'OxHandler', width: 64, height: 50, preferredZone: 'village',
    summary: 'Shelters hauling oxen; +30% construction & heavy-plow speed per ox.', buildable: true,
  },
  sheep_pasture: {
    type: 'sheep_pasture', label: 'Sheep Farm', costGold: 42, costTimber: 14, costStone: 4, upkeep: 2,
    capacity: 0, workerSlots: 1, jobProvided: 'Farmer', width: 92, height: 64, preferredZone: 'farmland',
    summary: 'Meadow sheepfold multiplying wool fleece & natural field fertility.', buildable: true,
  },
  trading_post: {
    type: 'trading_post', label: 'Trading Post', costGold: 68, costTimber: 20, costStone: 10, upkeep: 3,
    capacity: 0, workerSlots: 2, jobProvided: 'Merchant', width: 88, height: 62, preferredZone: 'village',
    summary: 'Establishes permanent export/import trade routes with neighboring shires.', buildable: true,
  },
  timber_mill: {
    type: 'timber_mill', label: 'Logging & Wood Camp', costGold: 38, costTimber: 8, costStone: 6, upkeep: 2,
    capacity: 0, workerSlots: 2, jobProvided: 'Woodcutter', width: 78, height: 58, preferredZone: 'forest',
    summary: 'Fells construction timber and splits hearth firewood.', buildable: true,
  },
  quarry: {
    type: 'quarry', label: 'Quarry Yard', costGold: 48, costTimber: 16, costStone: 4, upkeep: 2,
    capacity: 0, workerSlots: 2, jobProvided: 'Miner', width: 84, height: 60, preferredZone: 'hill',
    summary: 'Extracts stone and iron ore deposits.', buildable: true,
  },
  bakery: {
    type: 'bakery', label: 'Bakery', costGold: 45, costTimber: 14, costStone: 8, upkeep: 2,
    capacity: 0, workerSlots: 2, jobProvided: 'Baker', width: 68, height: 56, preferredZone: 'village',
    summary: 'Converts grain to bread; earns local tax profit.', buildable: true,
  },
  smithy: {
    type: 'smithy', label: 'Blacksmith', costGold: 62, costTimber: 14, costStone: 14, upkeep: 3,
    capacity: 0, workerSlots: 2, jobProvided: 'Blacksmith', width: 74, height: 58, preferredZone: 'village',
    summary: 'Boosts guard combat power, retinue armor & village trade.', buildable: true,
  },
  market: {
    type: 'market', label: 'Market Square Stalls', costGold: 62, costTimber: 16, costStone: 8, upkeep: 2,
    capacity: 0, workerSlots: 2, jobProvided: 'Merchant', width: 88, height: 62, preferredZone: 'village',
    summary: 'Distributes food, fuel & clothing stalls to raise burgage Approval.', buildable: true,
  },
  tavern: {
    type: 'tavern', label: 'Tavern & Inn', costGold: 68, costTimber: 20, costStone: 10, upkeep: 3,
    capacity: 0, workerSlots: 2, jobProvided: 'Tavernkeeper', width: 80, height: 62, preferredZone: 'village',
    summary: 'Brews ale; eases villager stress and satisfies burgage entertainment.', buildable: true,
  },
  apothecary: {
    type: 'apothecary', label: 'Apothecary', costGold: 60, costTimber: 12, costStone: 10, upkeep: 3,
    capacity: 0, workerSlots: 1, jobProvided: 'Apothecary', width: 68, height: 56, preferredZone: 'village',
    summary: 'Gathers herbs and halts deadly fever outbreaks.', buildable: true,
  },
  chapel: {
    type: 'chapel', label: 'Village Church', costGold: 85, costTimber: 14, costStone: 20, upkeep: 2,
    capacity: 0, workerSlots: 1, jobProvided: 'Scholar', width: 74, height: 70, preferredZone: 'village',
    summary: 'Offers spiritual comfort, lowers unrest & generates Lord Influence.', buildable: true,
  },
  bank: {
    type: 'bank', label: 'Charter Bank', costGold: 110, costTimber: 16, costStone: 24, upkeep: 4,
    capacity: 0, workerSlots: 1, jobProvided: 'Merchant', width: 82, height: 64, preferredZone: 'village',
    summary: 'Lowers loan interest rates and raises deposit yield.', buildable: true,
  },
  watchtower: {
    type: 'watchtower', label: 'Watchtower', costGold: 56, costTimber: 16, costStone: 14, upkeep: 2,
    capacity: 0, workerSlots: 2, jobProvided: 'Guard', width: 58, height: 68, preferredZone: 'hill',
    summary: 'Early warning & defensive bastion against raiders.', buildable: true,
  },
  weaver: {
    type: 'weaver', label: 'Weaver & Tannery', costGold: 42, costTimber: 12, costStone: 6, upkeep: 2,
    capacity: 0, workerSlots: 1, jobProvided: 'Weaver', width: 68, height: 54, preferredZone: 'village',
    summary: 'Spins wool & leather hides into warm winter clothing.', buildable: true,
  },
  builder_yard: {
    type: 'builder_yard', label: 'Builder’s Guild', costGold: 52, costTimber: 18, costStone: 10, upkeep: 2,
    capacity: 0, workerSlots: 2, jobProvided: 'Builder', width: 78, height: 58, preferredZone: 'village',
    summary: 'Trains Builders and boosts town construction speed by +35%.', buildable: true,
  },
  windmill: {
    type: 'windmill', label: 'Windmill', costGold: 64, costTimber: 20, costStone: 12, upkeep: 2,
    capacity: 0, workerSlots: 2, jobProvided: 'Farmer', width: 70, height: 82, preferredZone: 'farmland',
    summary: 'Grinds harvest wheat faster, multiplying bread output.', buildable: true,
  },
  granary: {
    type: 'granary', label: 'Town Granary', costGold: 58, costTimber: 18, costStone: 16, upkeep: 2,
    capacity: 0, workerSlots: 1, jobProvided: 'Unassigned', width: 74, height: 62, preferredZone: 'village',
    summary: 'Protects winter food stores and lifts town prestige.', buildable: true,
  },
  guildhall: {
    type: 'guildhall', label: 'Town Guildhall', costGold: 135, costTimber: 24, costStone: 30, upkeep: 5,
    capacity: 2, workerSlots: 2, jobProvided: 'Merchant', width: 96, height: 74, preferredZone: 'village',
    summary: 'Grand civic hall boosting prestige, trade profit, and loyalty.', buildable: true,
  },
  barracks: {
    type: 'barracks', label: 'Guard Barracks', costGold: 78, costTimber: 20, costStone: 20, upkeep: 3,
    capacity: 4, workerSlots: 2, jobProvided: 'Guard', width: 84, height: 64, preferredZone: 'hill',
    summary: 'Houses and trains town militia for stronger defense.', buildable: true,
  },
};

export const TALENT_DEFS: Record<import('./types').TalentId, import('./types').TalentDef> = {
  master_builder: {
    id: 'master_builder',
    label: 'Master Builder',
    summary: '+40% building construction speed',
    preferredJob: 'Builder',
  },
  green_thumb: {
    id: 'green_thumb',
    label: 'Green Thumb',
    summary: '+30% grain harvest yield',
    preferredJob: 'Farmer',
  },
  sharp_eye: {
    id: 'sharp_eye',
    label: 'Sharp Eye',
    summary: '+25% guard & raid combat power',
    preferredJob: 'Guard',
  },
  silver_tongue: {
    id: 'silver_tongue',
    label: 'Silver Tongue',
    summary: '+30% market tariff & trade bonus',
    preferredJob: 'Merchant',
  },
  healers_touch: {
    id: 'healers_touch',
    label: 'Healer’s Touch',
    summary: 'Cures sickness twice as reliably',
    preferredJob: 'Apothecary',
  },
  iron_will: {
    id: 'iron_will',
    label: 'Iron Will',
    summary: '-35% stress gain in hardship',
  },
  quick_learner: {
    id: 'quick_learner',
    label: 'Quick Learner',
    summary: '+50% craft skill XP growth',
  },
  stoneborn: {
    id: 'stoneborn',
    label: 'Stoneborn',
    summary: '+30% quarry stone & iron output',
    preferredJob: 'Miner',
  },
  hearth_keeper: {
    id: 'hearth_keeper',
    label: 'Hearth Keeper',
    summary: '+25% comfort at bakery & tavern',
    preferredJob: 'Tavernkeeper',
  },
  natural_leader: {
    id: 'natural_leader',
    label: 'Natural Leader',
    summary: 'Steadies neighbor loyalty & morale',
    preferredJob: 'Scholar',
  },
};

export const TALENT_IDS = Object.keys(TALENT_DEFS) as import('./types').TalentId[];

export const CRAFTING_RECIPES: import('./types').CraftingRecipe[] = [
  {
    id: 'bake_loaves',
    label: 'Bake Hearth Loaves',
    summary: 'Mill grain into fresh bread loaves for the town.',
    goldCost: 0,
    inputs: { grain: 10 },
    outputs: { bread: 14 },
  },
  {
    id: 'forge_tools',
    label: 'Forge Iron Tools',
    summary: 'Craft steel hammers & saws (+3 Tools, speeds building & trade).',
    goldCost: 6,
    inputs: { iron: 4, timber: 6 },
    outputs: {},
    toolsDelta: 3,
    prestigeDelta: 4,
    requiresBuilding: 'smithy',
  },
  {
    id: 'weave_cloth',
    label: 'Spin Winter Cloth',
    summary: 'Turn wool bundles into warm cloaks & tunics.',
    goldCost: 0,
    inputs: { wool: 8 },
    outputs: { cloth: 7 },
    moraleDelta: 2,
  },
  {
    id: 'brew_ale',
    label: 'Brew Spiced Ale',
    summary: 'Turn grain into kegs of ale to ease stress.',
    goldCost: 2,
    inputs: { grain: 8 },
    outputs: { ale: 9 },
    moraleDelta: 3,
  },
  {
    id: 'compound_tonic',
    label: 'Prepare Herbal Tonics',
    summary: 'Infuse herbs to soothe sickness & lift town spirits.',
    goldCost: 4,
    inputs: { herbs: 5 },
    outputs: {},
    moraleDelta: 6,
    prestigeDelta: 3,
  },
  {
    id: 'smoke_fish',
    label: 'Smoke River Fish',
    summary: 'Cure fresh fish with timber smoke into hearty rations (+12 Bread, +2 Morale).',
    goldCost: 0,
    inputs: { fish: 8, timber: 2 },
    outputs: { bread: 12 },
    moraleDelta: 2,
  },
  {
    id: 'dress_stone',
    label: 'Cut Dressed Ashlar',
    summary: 'Shape raw timber & stone into refined manor masonry (+10 Prestige).',
    goldCost: 8,
    inputs: { stone: 10, timber: 6 },
    outputs: {},
    prestigeDelta: 10,
  },
  {
    id: 'split_firewood',
    label: 'Split Firewood & Charcoal',
    summary: 'Split raw logs into +12 Hearth Firewood (+18 with Charcoal Burning perk).',
    goldCost: 0,
    inputs: { timber: 5 },
    outputs: { firewood: 12 },
  },
  {
    id: 'tan_leather',
    label: 'Tailor Leather Cloaks',
    summary: 'Stitch hunted leather hides into durable +6 Cloth garments.',
    goldCost: 2,
    inputs: { leather: 6 },
    outputs: { cloth: 6 },
    moraleDelta: 2,
  },
];

export const DEV_PERKS: {
  id: import('./types').DevPerkId;
  branch: import('./types').DevBranch;
  label: string;
  summary: string;
  requires?: import('./types').DevPerkId;
}[] = [
  { id: 'heavy_plow', branch: 'Farming', label: 'Heavy Plow', summary: 'Oxen plow fields & boost wheat growth speed +40%.' },
  { id: 'fertilization', branch: 'Farming', label: 'Sheep Fertilization', summary: 'Sheep boost soil moisture & grain yield +30%.', requires: 'heavy_plow' },
  { id: 'orchardry', branch: 'Farming', label: 'Orchards & Plots', summary: 'Backyard gardens & foragers yield +50% food.', requires: 'fertilization' },
  { id: 'trapping', branch: 'Forestry', label: 'Woodland Trapping', summary: 'Woodcutters passively trap meat & leather hides daily.' },
  { id: 'charcoal_burning', branch: 'Forestry', label: 'Charcoal Burning', summary: 'Doubles firewood fuel efficiency & crafting yield.', requires: 'trapping' },
  { id: 'forest_management', branch: 'Forestry', label: 'Forest Management', summary: '+35% timber, berry & herb yields across forest camps.', requires: 'charcoal_burning' },
  { id: 'trade_logistics', branch: 'Trade', label: 'Trade Logistics', summary: 'Halves trade route unlock cost & boosts route income +30%.' },
  { id: 'better_deals', branch: 'Trade', label: 'Better Deals', summary: '+18% better market buy/sell margins.', requires: 'trade_logistics' },
  { id: 'guild_charter', branch: 'Trade', label: 'Guild Charter', summary: 'Upgraded Lv.2+ Burgage Artisans earn double Regional Wealth.', requires: 'better_deals' },
  { id: 'armorers', branch: 'Manor', label: 'Manor Armorers', summary: '+35% Guard & Retinue combat strength.' },
  { id: 'burgh_tithes', branch: 'Manor', label: 'Burgh Tithes', summary: '+30% Lord Influence & Burgage silver generation.', requires: 'armorers' },
  { id: 'deep_mining', branch: 'Manor', label: 'Deep Shaft Mining', summary: '+50% Stone & Iron extraction at quarry yards.', requires: 'burgh_tithes' },
];

export const MANOR_POLICIES: {
  id: import('./types').PolicyId;
  label: string;
  summary: string;
}[] = [
  { id: 'strict_fasting', label: 'Strict Fasting', summary: '-25% daily food consumption across families (-5% Approval).' },
  { id: 'hunting_grounds', label: 'Hunting Grounds', summary: '+60% Hunting Camp meat & leather yield (-15% farm crop rate).' },
  { id: 'guild_exemption', label: 'Craftsman Exemption', summary: '+50% Regional Wealth from Burgage Lv.2+ artisans (-20% tariffs).' },
  { id: 'ale_subsidy', label: 'Ale Hearth Subsidy', summary: '-35% villager stress & +7% Approval (consumes extra Ale).' },
];

export const BURGAGE_EXTENSION_DEFS: Record<
  import('./types').BurgageExtension,
  { label: string; costWealth: number; costTimber: number; summary: string }
> = {
  none: { label: 'Empty Yard', costWealth: 0, costTimber: 0, summary: 'No artisan backyard plot installed.' },
  vegetables: { label: 'Vegetable Garden', costWealth: 15, costTimber: 4, summary: '+Grain & Berries harvested every season.' },
  chickens: { label: 'Chicken Coop', costWealth: 22, costTimber: 6, summary: '+Meat & food variety for burgage Approval.' },
  goats: { label: 'Goat Shed', costWealth: 25, costTimber: 8, summary: '+Steady Leather hides & Wool each day.' },
  cobbler: { label: 'Cobbler Workshop (Lv.2+)', costWealth: 38, costTimber: 8, summary: 'Crafts shoes from leather for +Regional Wealth.' },
  brewer: { label: 'Backyard Brewery (Lv.2+)', costWealth: 44, costTimber: 10, summary: 'Turns Grain into Ale & raises Tavern joy.' },
};

export const SETTLEMENT_LEVEL_NAMES = [
  'Settler Camp',
  'Small Village',
  'Medium Village',
  'Large Town',
  'Prosperous Burgh',
  'Baronial Capital',
];

export const INITIAL_TRADE_ROUTES: import('./types').TradeRouteState[] = [
  { id: 'tr_grain', town: 'Crownbridge', commodity: 'grain', mode: 'export', unlocked: true, unlockCost: 0, unitPrice: 4, dailyVolume: 2 },
  { id: 'tr_bread', town: 'Highmarch', commodity: 'bread', mode: 'export', unlocked: false, unlockCost: 45, unitPrice: 8, dailyVolume: 2 },
  { id: 'tr_cloth', town: 'Oakendale', commodity: 'cloth', mode: 'export', unlocked: false, unlockCost: 55, unitPrice: 13, dailyVolume: 1.5 },
  { id: 'tr_ale', town: 'Westford', commodity: 'ale', mode: 'export', unlocked: false, unlockCost: 50, unitPrice: 10, dailyVolume: 2 },
  { id: 'tr_iron', town: 'Stonehelm', commodity: 'iron', mode: 'import', unlocked: false, unlockCost: 40, unitPrice: 9, dailyVolume: 1.5 },
  { id: 'tr_saltfish', town: 'Greymouth', commodity: 'fish', mode: 'export', unlocked: false, unlockCost: 38, unitPrice: 7, dailyVolume: 2 },
];

export const INITIAL_BANDIT_CAMPS: import('./types').BanditCamp[] = [
  { id: 'camp_1', name: 'Blackthorn Hollow', strength: 26, lootGold: 65, influenceReward: 40, daysUntilRaid: 14 },
  { id: 'camp_2', name: 'Ashen Ridge Hideout', strength: 42, lootGold: 110, influenceReward: 65, daysUntilRaid: 24 },
];

export const RECRUIT_QUOTES: Partial<Record<JobId, string[]>> = {
  Builder: [
    'Give me good oak and three steady hands—I’ll raise your hall before frost.',
    'My mallet has framed chapels and granaries across three shires.',
    'A strong roof buys a town fifty years of peace, my Lord.',
  ],
  Farmer: [
    'I can read rainclouds better than any priest reads Latin.',
    'Show me black loam and I’ll fill your granary by harvest.',
  ],
  Fisher: [
    'Trout run thick beneath the stone bridge right after dawn.',
    'Give me cedar planks for a net rack and I’ll feed the whole square.',
  ],
  Blacksmith: [
    'Steel holds better when folded twice over pine charcoal.',
    'Tools, hinges, or halberds—my forge never sleeps cold.',
  ],
  Miner: [
    'Iron veins hide under the limestone ridge if you know where to listen.',
    'Hard stone breaks weak picks, not mine.',
  ],
  Merchant: [
    'I have caravan contacts all along the river road, my Lord.',
    'Fair tariffs bring full wagons—and full coffers.',
  ],
  Apothecary: [
    'Boil willow bark at dawn before the fever settles in the lungs.',
    'Every valley hides its own remedies if someone walks the woods.',
  ],
  Guard: [
    'Give me a spear and a hearth to defend; I won’t step back.',
    'I know bandit tracks in mud and snow alike.',
  ],
  Mercenary: [
    'Pay on the bell and I’ll break any raider who crosses that bridge.',
    'My blade asks no favors—only silver when the season turns.',
  ],
  Baker: [
    'Warm rye loaves keep a restless village smiling.',
    'Give me dry flour and a brick oven by sunrise.',
  ],
  Tavernkeeper: [
    'Good ale loosens tired shoulders and tight tongues.',
    'Every happy town needs a bright hearth at dusk.',
  ],
  Weaver: [
    'Warm wool cloaks save more lives than physicians in January.',
  ],
  Scholar: [
    'Ledgers, treaties, and calm counsel—a growing town needs all three.',
  ],
};

export const STORY_EVENTS: StoryEvent[] = [
  {
    id: 'autumn_feast',
    title: 'The Harvest Lantern Feast',
    speaker: 'Old Miller, Village Elder',
    description:
      'The granary smells of fresh rye and the families whisper fondly of a lantern supper on the cobbled green. Hosting it will empty part of the larder, yet tired backs and heavy hearts long for one warm night.',
    artKey: 'feast',
    choices: [
      {
        label: 'Sponsor a grand lantern feast',
        effectText: '-45 Gold · -24 Grain · +18 Morale · -18 Stress',
        goldDelta: -45, foodDelta: -24, herbsDelta: 0, moraleDelta: 18, stressDelta: -18, unrestDelta: -14, prestigeDelta: 25,
        outcome: 'Lanterns glowed over the creek until midnight. Villagers sang the old Aldervale hymn and praised your generous hand.',
      },
      {
        label: 'Share modest bread loaves',
        effectText: '-12 Grain · +8 Morale · -6 Stress',
        goldDelta: 0, foodDelta: -12, herbsDelta: 0, moraleDelta: 8, stressDelta: -6, unrestDelta: -5, prestigeDelta: 10,
        outcome: 'A quiet supper warmed the square. The ledger stayed balanced and tempers eased.',
      },
      {
        label: 'Cancel festivities and hoard stores',
        effectText: '+10 Gold · -10 Morale · +12 Unrest',
        goldDelta: 10, foodDelta: 0, herbsDelta: 0, moraleDelta: -10, stressDelta: 10, unrestDelta: 12, prestigeDelta: -8,
        outcome: 'Shutters closed early with grim silence. Rumors linger that the Lord values silver above his folk.',
      },
    ],
  },
  {
    id: 'merchant_caravan',
    title: 'Crownbridge Merchant Caravan',
    speaker: 'Master Halden, Guild Factor',
    description:
      'Six canvas wagons pause across the stone bridge bearing winter wool, apothecary tinctures, and iron tools from the southern shires. They seek a quick charter before dusk.',
    artKey: 'caravan',
    choices: [
      {
        label: 'Buy medicines & supplies at discount',
        effectText: '-50 Gold · +14 Herbs · +15 Bread',
        goldDelta: -50, foodDelta: 15, herbsDelta: 14, moraleDelta: 6, stressDelta: -4, unrestDelta: -4, prestigeDelta: 12,
        outcome: 'The apothecary shelf is brimming and fresh loaves line the pantry before the cold sets in.',
      },
      {
        label: 'Charge a hefty bridge toll',
        effectText: '+65 Gold · -6 Morale · +6 Unrest',
        goldDelta: 65, foodDelta: 0, herbsDelta: 0, moraleDelta: -6, stressDelta: 4, unrestDelta: 6, prestigeDelta: -5,
        outcome: 'Silver filled the iron chest, though merchants swore they would bypass Aldervale next spring.',
      },
      {
        label: 'Grant free market charter',
        effectText: '+20 Gold · +12 Prestige · -8 Unrest',
        goldDelta: 20, foodDelta: 0, herbsDelta: 4, moraleDelta: 10, stressDelta: -6, unrestDelta: -8, prestigeDelta: 18,
        outcome: 'Word of your fair tariffs spreads down the river valley, brightening future trade.',
      },
    ],
  },
  {
    id: 'winter_hearth',
    title: 'The White Squall & Frost',
    speaker: 'Watchman Garrick',
    description:
      'Heavy sleet buries the north lane before dusk. Several cottages report shivering children and empty woodpiles as the creek freezes around the arch stones.',
    artKey: 'winter',
    choices: [
      {
        label: 'Open the manor hearth to families',
        effectText: '-30 Gold · -10 Bread · +16 Morale · -14 Stress',
        goldDelta: -30, foodDelta: -10, herbsDelta: 0, moraleDelta: 16, stressDelta: -14, unrestDelta: -12, prestigeDelta: 22,
        outcome: 'Children slept beside the manor hall fire while elders told tales of Aldervale’s founders.',
      },
      {
        label: 'Pay guards for firewood patrols',
        effectText: '-40 Gold · +8 Morale · -6 Stress',
        goldDelta: -40, foodDelta: 0, herbsDelta: 0, moraleDelta: 8, stressDelta: -6, unrestDelta: -6, prestigeDelta: 8,
        outcome: 'Timber bundles reached every door before midnight, keeping frostbite at bay.',
      },
      {
        label: 'Enforce strict fuel rationing',
        effectText: '+15 Gold · -12 Morale · +10 Unrest',
        goldDelta: 15, foodDelta: 0, herbsDelta: 0, moraleDelta: -12, stressDelta: 14, unrestDelta: 10, prestigeDelta: -10,
        outcome: 'The manor stayed warm, but coughs echoed across the lower cottages all night.',
      },
    ],
  },
  {
    id: 'tax_collector_writ',
    title: 'The Royal Exchequer’s Writ',
    speaker: 'Courier from Highmarch',
    description:
      'A wax-sealed letter demands tribute toward the king’s southern roadwork. Refusing invites scrutiny, yet paying outright may strain the treasury.',
    artKey: 'caravan',
    choices: [
      {
        label: 'Pay the tribute in full',
        effectText: '-70 Gold · +28 Prestige',
        goldDelta: -70, foodDelta: 0, herbsDelta: 0, moraleDelta: 0, stressDelta: 4, unrestDelta: 0, prestigeDelta: 28,
        outcome: 'Your seal earns favor at the high court, elevating House prestige.',
      },
      {
        label: 'Send grain tithe instead of coin',
        effectText: '-30 Bread · +10 Prestige',
        goldDelta: 0, foodDelta: -30, herbsDelta: 0, moraleDelta: -4, stressDelta: 4, unrestDelta: 4, prestigeDelta: 10,
        outcome: 'The courier grumbles as he loads the sacks, sparing your treasury crowns.',
      },
      {
        label: 'Appeal for hardship exemption',
        effectText: '-12 Prestige · -4 Unrest · +10 Morale',
        goldDelta: 0, foodDelta: 0, herbsDelta: 0, moraleDelta: 10, stressDelta: -6, unrestDelta: -4, prestigeDelta: -12,
        outcome: 'The villagers applaud your defiance of distant taxmen, though court scribes take note.',
      },
    ],
  },
];
