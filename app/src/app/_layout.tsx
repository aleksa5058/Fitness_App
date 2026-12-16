import { ReminderLifecycle } from "../reminders";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SQLiteProvider } from "expo-sqlite";
import { useFonts } from "expo-font";
import Icon from "@expo/vector-icons/Feather";
import { View, Text } from "react-native";
import { cleanStagedExports } from "../local-files";
import { useEffect, useState } from "react";
import { migrate } from "../database";
import { s, bg } from "../ui";
import catalog from "../../assets/foods.json";
export default function Root() {
  useEffect(() => cleanStagedExports(), []);
  const [loaded, fontError] = useFonts(Icon.font);
  const [failed, setFailed] = useState(false);
  if (failed || fontError)
    return (
      <View
        style={[
          s.page,
          { flex: 1, justifyContent: "center", backgroundColor: bg },
        ]}
      >
        <Text style={s.text}>
          {failed
            ? "Could not open local storage. Restart the app or check for an update."
            : "Could not load the bundled icons."}
        </Text>
      </View>
    );
  if (!loaded) return null;
  return (
    <SQLiteProvider
      databaseName="fitness.db"
      onInit={async (db) => migrate(db, catalog.foods)}
      onError={() => setFailed(true)}
    >
      <ReminderLifecycle />
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: bg },
        }}
      />
    </SQLiteProvider>
  );
}
