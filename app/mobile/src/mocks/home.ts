import { CircleHelp, Feather, Flower2, Footprints, Glasses, Heart, PersonStanding, Stethoscope, Umbrella } from 'lucide-react-native';
import { TabItem } from '../components/home/BottomTabBar';

export const mockUser = { initials: 'SC' };

export const mockHero = { points: 50, progress: 0, subtitle: 'Ready to take on a challenge?' };

export const mockBanner = { title: 'We lost track of your steps…', linkLabel: 'Restore access' };

export const mockChallenges = [
  { id: 'quiz', title: 'Weekly quiz', reward: '4 - 20', Icon: CircleHelp, warm: true },
  { id: 'walk', title: 'Go for a walk', reward: '10 - 100', Icon: Footprints },
  { id: 'breathe', title: 'Breathe', reward: '10', Icon: Feather },
  { id: 'meditate', title: 'Meditate', reward: '50', Icon: Flower2, warm: true },
  { id: 'move', title: 'Move', reward: '50', Icon: PersonStanding, warm: true },
];

export const periods = ['Today', 'This week', 'This month', 'This year'] as const;
export type Period = (typeof periods)[number];

export const mockRank = {
  title: 'Your turn',
  subtitle: 'Walk to see your rank',
  progress: 0,
  startLabel: 'Everyone',
  endLabel: 'Top walkers',
};

export const mockTabs: TabItem[] = [
  { key: 'today', label: 'Today', Icon: Heart },
  { key: 'consult', label: 'Consult', Icon: Stethoscope },
  { key: 'insurance', label: 'Insurance', Icon: Umbrella },
  { key: 'essentials', label: 'Essentials', Icon: Glasses },
];
