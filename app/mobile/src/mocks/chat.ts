import { MASCOT_NAME } from '../config';
import { ChatItem } from '../components/chat/types';

export const DEMO_USER_FIRST_NAME = 'Sébastien';

export const demoPhoto = require('../../assets/demo/photo.jpg');

/** Conversation from the reference screenshots. */
export const mockConversation: ChatItem[] = [
  { id: 'd1', kind: 'date', label: 'Today at 11:36 AM' },
  {
    id: 'b1',
    kind: 'bot',
    bubbles: [
      `Hi ${DEMO_USER_FIRST_NAME}, I'm ${MASCOT_NAME}, your companion for all your health and wellbeing concerns.`,
      'How can I help you today?',
    ],
  },
  { id: 'u1', kind: 'user', text: 'Is my data private?', status: 'read' },
  {
    id: 'b2',
    kind: 'bot',
    bubbles: [
      'Your conversation with me is private and confidential.',
      'All your data is hosted securely in Europe, with strict health data protection standards.',
      'No data is sold or shared with third parties, and it’s never used for insurance decisions.',
      'Only a small team at Private Mo can access it to improve the service, and some medical professionals review conversations to ensure quality.',
      'If you want to know more or manage your privacy settings, I can show you where to find them in the app. Would you like to see that?',
    ],
  },
  { id: 'u2', kind: 'user', text: 'Mais si je te dis des états de santé du coup tu le sais', status: 'read' },
  {
    id: 'b3',
    kind: 'bot',
    bubbles: [
      'Oui, tout ce que tu me partages sur ta santé est gardé dans ton profil santé.',
      'Cela me permet de mieux te conseiller et de suivre ton évolution.',
      'Tu peux consulter, modifier ou supprimer ces informations à tout moment depuis ton profil dans l’app.',
      'Si tu veux voir comment gérer ton profil santé ou tes données, je peux te montrer où aller. Tu veux voir ?',
    ],
  },
];

/** Image message example, appended to the demo unless ?image=0. */
export const mockImageExchange: ChatItem[] = [
  { id: 'i1', kind: 'image', source: demoPhoto, width: 720, height: 960, status: 'read' },
  { id: 'u3', kind: 'user', text: 'J’ai une plaque rouge depuis hier, tu peux regarder ?', status: 'read' },
  {
    id: 'b4',
    kind: 'bot',
    bubbles: [
      'Merci pour la photo.',
      'Je vois une zone rouge sans relief. Est-ce que **ça gratte** ou est-ce que c’est **douloureux** ?',
      'Si tu as de la fièvre, [consulte un médecin](https://example.com/consult) aujourd’hui.',
    ],
  },
];

/** Canned answers used by the demo when the user sends a message. */
export const mockReplies: string[][] = [
  [
    'Bonne question.',
    'Je garde ce que tu me dis dans ton **profil santé**, chiffré et hébergé en Europe.',
    'Tu peux tout supprimer à tout moment depuis [tes réglages](https://example.com/settings).',
  ],
  ['Je note.', 'Depuis quand est-ce que tu ressens ça ?'],
];
