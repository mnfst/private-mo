import { router } from 'expo-router';
import { HomeScreen } from '../components/home/HomeScreen';

export default function HomeRoute() {
  return <HomeScreen onOpenChat={() => router.push('/chat')} />;
}
