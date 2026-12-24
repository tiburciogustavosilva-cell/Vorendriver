import {
  Backspace, Bag, Bank, Bell, Briefcase, Bus, Calculator, CalendarBlank, CalendarCheck, CaretDown, CaretLeft, CaretRight, CarProfile, ChargingStation, ChartBar,
  ChartLineUp, Check, CheckCircle, Clock, Coins, CreditCard, Confetti, Eye, EyeSlash, FileText, FirstAid, Flame, ForkKnife, GasPump, Gift, GpsFix,
  GraduationCap, House, HouseLine, Info, Laptop, Lifebuoy, Lightbulb, List, Lock, MapPin, Microphone, MonitorPlay, Moped, Package, Palette, Path, PencilSimple,
  PiggyBank, Plus, Question, Receipt, ShieldCheck, ShoppingCart, SignOut, Smiley, SmileyMeh, SmileyWink, MoonStars, Star, SteeringWheel, Tag, Trash, TrendDown, TrendUp, ArrowUUpLeft, Umbrella,
  User, Warning, Wrench, X, QrCode, Crown,
} from '@phosphor-icons/react';

// Nome usado no app → ícone da biblioteca Phosphor. Decorativos: o texto ao lado dá o significado.
const ICONS = {
  // navegação e ações
  home: House, results: ChartBar, plus: Plus, bills: Receipt, more: List, close: X, left: CaretLeft, right: CaretRight, down: CaretDown,
  check: Check, done: CheckCircle, alert: Warning, info: Info, edit: PencilSimple, trash: Trash, bell: Bell, calendar: CalendarBlank,
  agenda: CalendarCheck, palette: Palette, calc: Calculator, user: User, out: SignOut, eye: Eye, 'eye-off': EyeSlash, lock: Lock,
  flame: Flame, up: TrendUp, 'down-trend': TrendDown, clock: Clock, path: Path, piggy: PiggyBank, help: Question, pin: MapPin, locate: GpsFix, mic: Microphone, backspace: Backspace,
  card: CreditCard, pix: QrCode, crown: Crown,
  // humor do carrinho ou da moto
  'mood-happy': Smiley, 'mood-medium': SmileyWink, 'mood-tired': SmileyMeh, 'mood-resting': MoonStars,
  // categorias e veículos
  car: CarProfile, moto: Moped, wheel: SteeringWheel, food: ForkKnife, cart: ShoppingCart, fuel: GasPump, charge: ChargingStation, bus: Bus, wrench: Wrench,
  house: HouseLine, bulb: Lightbulb, health: FirstAid, study: GraduationCap, party: Confetti, tv: MonitorPlay, bag: Bag, box: Package,
  work: Briefcase, laptop: Laptop, tag: Tag, chart: ChartLineUp, refund: ArrowUUpLeft, gift: Gift, coins: Coins,
  // reservas
  lifebuoy: Lifebuoy, umbrella: Umbrella, file: FileText, shield: ShieldCheck, bank: Bank, star: Star,
};

export default function Icon({ name, size = 24, className = '', weight = 'regular' }) {
  const Glyph = ICONS[name] || Package;
  return <Glyph className={`icon ${className}`} size={size} weight={weight} aria-hidden="true" focusable="false" />;
}

/** Ícone num quadradinho colorido, usado nas listas. tone: blue | green | amber | red */
export const IconTile = ({ name, tone = 'blue' }) => (
  <span className={`icon-tile ${tone}`}>
    <Icon name={name} size={22} weight="duotone" />
  </span>
);
