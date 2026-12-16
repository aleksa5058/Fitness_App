import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Text, View, TextInput, Pressable } from "react-native";
import { router } from "expo-router";
import { goals } from "../database";
import { numberValue } from "../domain";
import { Page, s, mint, bg, muted, Card } from "../ui";
export default function Settings() {
  const db = useSQLiteContext();
  const [initial] = useState(() => goals(db));
  const [cal, c] = useState(initial.calories?.toString() ?? "");
  const [protein, p] = useState(initial.protein?.toString() ?? "");
  const [error, setError] = useState("");
  function save() {
    let a, b;
    try {
      a = cal.trim() ? numberValue(cal) : null;
      b = protein.trim() ? numberValue(protein) : null;
      if (a === 0 || b === 0) throw Error();
    } catch {
      return setError("Enter positive numbers or leave targets blank.");
    }
    try {
      db.runSync(
        "UPDATE app_settings SET calories=?,protein=? WHERE id=1",
        a,
        b,
      );
      router.back();
    } catch {
      setError("Could not save targets. Please try again.");
    }
  }
  return (
    <Page title="Settings" back>
      <Text style={s.label}>Daily targets</Text>
      <View style={[s.card, { gap: 12 }]}>
        <Text style={s.sub}>
          Optional reference values. Leave either blank to clear it.
        </Text>
        <Text style={s.text}>Calories (kcal)</Text>
        <TextInput
          value={cal}
          onChangeText={c}
          accessibilityLabel="Calories"
          keyboardType="decimal-pad"
          placeholder="No target"
          placeholderTextColor={muted}
          style={s.input}
        />
        <Text style={s.text}>Protein (g)</Text>
        <TextInput
          value={protein}
          onChangeText={p}
          accessibilityLabel="Protein"
          keyboardType="decimal-pad"
          placeholder="No target"
          placeholderTextColor={muted}
          style={s.input}
        />
        {!!error && (
          <Text accessibilityLiveRegion="polite" style={{ color: "#FFA894" }}>
            {error}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={save}
          style={[s.button, { backgroundColor: mint }]}
        >
          <Text style={[s.text, { color: bg }]}>Save targets</Text>
        </Pressable>
      </View>
      <Card
        icon="book"
        title="Food library"
        detail="Browse the local catalog"
        onPress={() => router.push("/library")}
      />
      <Card
        icon="bell"
        title="Reminders"
        detail="Workout, Weekly Quest and calorie notifications"
        onPress={() => router.push("/reminder-settings")}
      />
      <Card
        icon="download"
        title="Import JSON"
        detail="Preview a local food catalog"
        onPress={() => router.push("/import")}
      />
      <Text style={s.label}>Data management</Text>
      <Card
        icon="download"
        title="Export Stats"
        detail="Share or save CSV reports in a ZIP"
        onPress={() => router.push("/export-stats")}
      />
      <Card
        icon="save"
        title="Export Backup"
        detail="Save a complete JSON backup"
        onPress={() => router.push("/backup")}
      />
      <Card
        icon="rotate-ccw"
        title="Restore Backup"
        detail="Preview a backup before replacing local data"
        onPress={() => router.push("/backup?mode=restore")}
      />
    </Page>
  );
}
