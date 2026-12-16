import { openDatabaseAsync } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

async function checkStorage() {
  const db = await openDatabaseAsync('fitness.db');
  try {
    const result = await db.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check');
    return result?.integrity_check === 'ok';
  } finally {
    await db.closeAsync();
  }
}

export default function App() {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    let mounted = true;
    checkStorage().catch(() => false).then(ok => {
      if (mounted) setReady(ok);
    });
    return () => { mounted = false; };
  }, []);

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <Text style={styles.label}>DEVELOPMENT BUILD</Text>
      <Text style={styles.title}>Fitness Tracker</Text>
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {ready === null ? 'Checking local storage...' : ready ? 'Local storage ready' : 'Local storage unavailable'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', padding: 32, backgroundColor: '#0D1110' },
  label: { color: '#59AE8D', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  title: { color: '#F4F8F6', fontSize: 36, fontWeight: '700', marginVertical: 10 },
  message: { color: '#C4D6CE', fontSize: 16 },
});
