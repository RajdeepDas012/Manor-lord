export type GameScreen = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

export type WeatherType = 'Clear' | 'Overcast' | 'Rain' | 'Drought' | 'Storm' | 'Snow' | 'Frost';

export type Sex = 'Male' | 'Female';

export type LifeStage = 'Child' | 'Youth' | 'Adult' | 'Elder';

export type DiseaseType = 'Healthy' | 'Cold' | 'Fever' | 'Plague' | 'Injured' | 'Exhausted';

export type MentalState = 'Thriving' | 'Content' | 'Anxious' | 'Melancholy' | 'Broken';

export type JobId =
  | 'Unassigned'
  | 'Builder'
  | 'Farmer'
  | 'Fisher'
  | 'Woodcutter'
  | 'Hunter'
  | 'Forager'
  | 'OxHandler'
  | 'Miner'
  | 'Baker'
  | 'Blacksmith'
  | 'Merchant'
  | 'Tavernkeeper'
  | 'Apothecary'
  | 'Weaver'
  | 'Scholar'
  | 'Guard'
  | 'Mercenary'
  | 'Child';

export type BuildingType =
  | 'manor'
  | 'townhall'
  | 'cottage'
  | 'farm'
  | 'fishing_hut'
  | 'hunting_camp'
  | 'forager_hut'
  | 'hitching_post'
  | 'sheep_pasture'
  | 'trading_post'
  | 'timber_mill'
  | 'quarry'
  | 'bakery'
  | 'smithy'
  | 'market'
  | 'tavern'
  | 'apothecary'
  | 'chapel'
  | 'bank'
  | 'watchtower'
  | 'weaver'
  | 'builder_yard'
  | 'windmill'
  | 'granary'
  | 'guildhall'
  | 'barracks';

export type CommodityId =
  | 'grain'
  | 'bread'
  | 'fish'
  | 'meat'
  | 'berries'
  | 'timber'
  | 'firewood'
  | 'stone'
  | 'iron'
  | 'wool'
  | 'leather'
  | 'cloth'
  | 'ale'
  | 'herbs';

export type FarmStage = 'plowing' | 'seeding' | 'growing' | 'ripening' | 'harvesting' | 'fallow';

export type BurgageExtension = 'none' | 'vegetables' | 'chickens' | 'goats' | 'cobbler' | 'brewer';

export type DevPerkId =
  | 'heavy_plow'
  | 'fertilization'
  | 'orchardry'
  | 'trapping'
  | 'charcoal_burning'
  | 'forest_management'
  | 'trade_logistics'
  | 'better_deals'
  | 'guild_charter'
  | 'armorers'
  | 'burgh_tithes'
  | 'deep_mining';

export type DevBranch = 'Farming' | 'Forestry' | 'Trade' | 'Manor';

export type PolicyId = 'strict_fasting' | 'hunting_grounds' | 'guild_exemption' | 'ale_subsidy';

export type MilitiaStance = 'work' | 'rally' | 'patrol';

export interface TradeRouteState {
  id: string;
  town: string;
  commodity: CommodityId;
  mode: 'export' | 'import';
  unlocked: boolean;
  unlockCost: number;
  unitPrice: number;
  dailyVolume: number;
}

export interface BanditCamp {
  id: string;
  name: string;
  strength: number;
  lootGold: number;
  influenceReward: number;
  daysUntilRaid: number;
}

export interface NpcTradeOffer {
  id: string;
  commodity: CommodityId;
  mode: 'buy' | 'sell'; // from the Lord's perspective: 'buy' = Lord buys from NPC, 'sell' = Lord sells to NPC
  unitPrice: number;
  maxQty: number;
  remainingQty: number;
  note: string;
}

export interface TravellingMerchant {
  active: boolean;
  name: string;
  origin: string;
  daysLeft: number;
  quote: string;
  offers: NpcTradeOffer[];
}

export type PersonalityTrait =
  | 'Industrious'
  | 'Loyal'
  | 'Greedy'
  | 'Stoic'
  | 'Anxious'
  | 'Kind'
  | 'Ambitious'
  | 'Devout'
  | 'Bitter'
  | 'Jovial';

export interface DialogueMessage {
  role: 'lord' | 'villager';
  text: string;
  thought?: string;
  timestamp: string;
  isError?: boolean;
}

export type TalentId =
  | 'master_builder'
  | 'green_thumb'
  | 'sharp_eye'
  | 'silver_tongue'
  | 'healers_touch'
  | 'iron_will'
  | 'quick_learner'
  | 'stoneborn'
  | 'hearth_keeper'
  | 'natural_leader';

export type TalentTier = 'Common' | 'Skilled' | 'Master';

export interface VillagerTalent {
  id: TalentId;
  tier: TalentTier;
}

export interface TalentDef {
  id: TalentId;
  label: string;
  summary: string;
  preferredJob?: JobId;
}

export interface NpcBrain {
  mood: 'Content' | 'Hopeful' | 'Worried' | 'Resentful' | 'Exhausted' | 'Inspired' | 'Grieving' | 'Focused';
  opinion: 'Devoted' | 'Respectful' | 'Neutral' | 'Wary' | 'Bitter';
  personalGoal: string;
  gossipTopic: string;
  memories: string[];
  recentSocialPartner?: string;
}

export interface RecruitCandidate {
  id: string;
  name: string;
  surname: string;
  sex: Sex;
  age: number;
  job: JobId;
  trait: PersonalityTrait;
  skill: number;
  combatSkill: number;
  talent: VillagerTalent;
  signOnFee: number;
  expectedWage: number;
  quote: string;
  isMercenary: boolean;
}

export interface CraftingRecipe {
  id: string;
  label: string;
  summary: string;
  goldCost: number;
  inputs: Partial<Record<CommodityId, number>>;
  outputs: Partial<Record<CommodityId, number>>;
  toolsDelta?: number;
  prestigeDelta?: number;
  moraleDelta?: number;
  requiresBuilding?: BuildingType;
}

export interface Villager {
  id: string;
  name: string;
  surname: string;
  sex: Sex;
  age: number; // in years (fractional ok for smooth aging)
  birthYear: number;
  lifeStage: LifeStage;
  alive: boolean;
  deathYear?: number;
  deathCause?: string;

  job: JobId;
  skill: number; // 1..10
  skillXp: number;
  wage: number; // crowns per season
  wealth: number; // personal crowns

  trait: PersonalityTrait;
  appearance: {
    skin: string;
    hair: string;
    tunic: string;
    cloak?: string;
  };

  // Needs (0-100)
  hunger: number; // 100 = full, 0 = starving
  sleep: number; // 100 = rested, 0 = collapsed
  stress: number; // 0 = calm, 100 = overwhelmed
  health: number; // 100 = healthy, 0 = dead
  mentalHealth: number; // 100 = thriving, 0 = broken

  disease: DiseaseType;
  diseaseDays: number;
  mentalState: MentalState;
  loyalty: number; // 0-100 opinion of Lord
  unpaidSeasons: number;

  // Family lineage links
  homeId: string;
  workplaceId?: string;
  spouseId?: string;
  fatherId?: string;
  motherId?: string;
  childrenIds: string[];

  // Combat (Guards/Mercenaries)
  combatSkill: number;
  isMercenary: boolean;
  attackCooldown: number;

  // Real-time spatial state on canvas
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  facing: number; // 1 right, -1 left
  walkPhase: number;
  activity: string;
  speechBubble?: string;
  speechTimer: number;
  hitFlash: number;

  // AI memory, talent & NPC brain
  talents?: VillagerTalent[];
  brain?: NpcBrain;
  lastMemory: string;
  chatHistory: DialogueMessage[];
  socialCooldown?: number;
}

export interface Building {
  id: string;
  type: BuildingType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  level: number;
  built: boolean;
  buildProgress: number; // 0-100
  ownerHouse?: string;
  businessBalance: number;
  seasonalRevenue: number;
  seasonalExpenses: number;
  capacity: number;
  smokePhase: number;
  workerSlots: number;
  jobProvided?: JobId;
  cropGrowth?: number; // 0-1 for farms
  farmStage?: FarmStage;
  farmCycleTimer?: number;
  burgageExtension?: BurgageExtension;
}

export interface BuildPlot {
  id: string;
  x: number;
  y: number;
  zone: 'farmland' | 'village' | 'forest' | 'hill' | 'river';
  occupiedBy?: string;
}

export interface CommodityState {
  id: CommodityId;
  label: string;
  stock: number;
  price: number; // current crowns per unit
  basePrice: number;
  trend: number; // delta vs last season
  history: number[];
}

export interface BankLoan {
  id: string;
  lender: string;
  principal: number;
  remaining: number;
  interestRatePerSeason: number; // e.g., 0.08 = 8%
  seasonsRemaining: number;
  takenYear: number;
  takenSeason: Season;
  missedPayments: number;
}

export interface TaxPolicy {
  landTax: number; // 0 - 30 (%)
  marketTariff: number; // 0 - 25 (%)
  hearthTax: number; // 0 - 12 crowns per household
  rationAllowance: 'Scant' | 'Standard' | 'Generous';
}

export interface LordMember {
  id: string;
  name: string;
  houseName: string;
  sex: Sex;
  age: number;
  generation: number;
  title: string;
  alive: boolean;
  reignStartYear: number;
  reignEndYear?: number;
  causeOfDeath?: string;
  trait: string;
  spouseName?: string;
  heirName?: string;
  heirAge?: number;
  childrenCount: number;
  legacyNote: string;
}

export interface Raider {
  id: string;
  name: string;
  kind: 'Bandit' | 'Wolf';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  targetId?: string;
  attackCooldown: number;
  hitFlash: number;
  walkPhase: number;
}

export interface ChronicleEntry {
  id: string;
  year: number;
  season: Season;
  day: number;
  category: 'economy' | 'lineage' | 'health' | 'weather' | 'combat' | 'story' | 'decree';
  text: string;
}

export interface StoryChoice {
  label: string;
  effectText: string;
  goldDelta: number;
  foodDelta: number;
  herbsDelta: number;
  moraleDelta: number;
  stressDelta: number;
  unrestDelta: number;
  prestigeDelta: number;
  outcome: string;
}

export interface StoryEvent {
  id: string;
  title: string;
  speaker: string;
  description: string;
  artKey: 'feast' | 'winter' | 'caravan';
  choices: StoryChoice[];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'smoke' | 'spark' | 'blood' | 'coin' | 'leaf' | 'snow' | 'rain' | 'heart' | 'dust';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface WorldState {
  version: number;
  screen: GameScreen;
  year: number;
  season: Season;
  day: number; // 1..12 per season
  hour: number; // 0..24
  totalDays: number;
  speed: 0 | 1 | 2 | 4;

  weather: WeatherType;
  temperatureC: number;
  soilMoisture: number; // 0..100

  treasury: number;
  bankDeposit: number;
  creditRating: number; // 300..850
  loans: BankLoan[];
  taxes: TaxPolicy;

  commodities: Record<CommodityId, CommodityState>;
  seasonalTaxRevenue: number;
  seasonalWagesPaid: number;
  seasonalTradeNet: number;
  lastDecree: string;

  unrest: number; // 0..100
  prestige: number; // 0..1000
  rankIndex: number; // 0..4 charter rank
  festivalCooldown: number; // days

  lord: LordMember;
  dynastyHistory: LordMember[];

  villagers: Villager[];
  buildings: Building[];
  plots: BuildPlot[];
  raiders: Raider[];
  raidWarningTimer: number;
  raidBannerText: string;

  chronicle: ChronicleEntry[];
  activeEvent: StoryEvent | null;
  lastOutcome: string | null;

  particles: Particle[];
  floatingTexts: FloatingText[];
  hitstopTimer: number;
  shakeIntensity: number;

  selectedVillagerId: string | null;
  selectedPlotId: string | null;
  buildModeType: BuildingType | null;
  caravanTimer: number;
  gameOverReason?: string;
  totalBirths: number;
  totalDeaths: number;
  raidsRepelled: number;
  score: number;

  // Town crafting & recruitment
  craftedTools?: number;
  recruits?: RecruitCandidate[];
  recruitRefreshCost?: number;
  travellingMerchant?: TravellingMerchant;

  // Manor Lords PC mechanics
  approval?: number; // 0..100 (>=50 attracts immigrant families)
  regionalWealth?: number; // settlement market wealth distinct from Lord's treasury
  influence?: number; // church tithe & victory influence for claiming shire honors
  settlementLevel?: number; // 1..6 settlement growth tier
  devPoints?: number; // unspent development tree points
  unlockedPerks?: DevPerkId[];
  policies?: PolicyId[];
  livestock?: {
    oxen: number;
    sheep: number;
    horses: number;
  };
  militiaStance?: MilitiaStance;
  retinueTier?: number; // 1..3 manor guard armor & arms
  tradeRoutes?: TradeRouteState[];
  banditCamps?: BanditCamp[];
}

export interface JobDef {
  id: JobId;
  label: string;
  baseWage: number;
  buildingType?: BuildingType;
  summary: string;
  combat: boolean;
}

export interface BuildingBlueprint {
  type: BuildingType;
  label: string;
  costGold: number;
  costTimber: number;
  costStone: number;
  upkeep: number;
  capacity: number;
  workerSlots: number;
  jobProvided?: JobId;
  width: number;
  height: number;
  preferredZone: BuildPlot['zone'];
  summary: string;
  buildable: boolean;
}
