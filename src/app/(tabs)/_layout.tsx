import AppTabs from '@/components/app-tabs';
import { CapturesProvider } from '@/providers/captures';
import { useSession } from '@/providers/session';

export default function TabsLayout() {
  const { user } = useSession();
  if (!user) return null;
  // key: al cambiar de cuenta se descarta todo lo del usuario anterior.
  return (
    <CapturesProvider key={user.id} userId={user.id}>
      <AppTabs />
    </CapturesProvider>
  );
}
