import { ImageSourcePropType } from 'react-native';
import { DeliveryStatus } from './ReadReceipt';

export type ChatItem =
  | { id: string; kind: 'date'; label: string }
  | { id: string; kind: 'bot'; bubbles: string[]; animate?: boolean }
  | { id: string; kind: 'user'; text: string; status: DeliveryStatus }
  | { id: string; kind: 'image'; source: ImageSourcePropType; width: number; height: number; status: DeliveryStatus };
