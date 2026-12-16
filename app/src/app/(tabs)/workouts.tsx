import { useState } from "react";
import { router } from "expo-router";
import { Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { Page, Card, Action, s } from "../../ui";
import { Button, useRefresh } from "../../forms";
import { templates, exercises, history } from "../../training";
import { StartButtons, Heading, TrainingCard } from "../../training-ui";
export default function Workouts() {
  const db = useSQLiteContext();
  useRefresh();
  const [limit, set] = useState(10);
  const library = exercises(db),
    plans = templates(db, library),
    logs = history(db, { limit: limit + 1 });
  return (
    <Page
      title="Workouts"
      sub={db.getFirstSync<{ name: string }>("SELECT name FROM programs")!.name}
      calendar
    >
      <StartButtons />
      <Card
        title="Exercise library"
        icon="book-open"
        detail={
          library.length
            ? library.length + " saved · Manage exercises"
            : "Create your first exercise or activity"
        }
        onPress={() => router.push("/exercises")}
      />
      <Heading>My Workouts</Heading>
      {plans.map((t) => (
        <View key={t.id} style={s.card}>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.text}>{t.name}</Text>
              <Text style={s.sub}>
                {t.items.map((e) => e.name).join(" · ")}
              </Text>
            </View>
            <Action
              icon="edit-2"
              label={"Edit " + t.name}
              onPress={() =>
                router.push({ pathname: "/workout", params: { id: t.id } })
              }
            />
          </View>
          <Button
            title="Start Workout"
            onPress={() =>
              router.push({ pathname: "/session", params: { template: t.id } })
            }
          />
        </View>
      ))}
      {!plans.length && (
        <Text style={s.sub}>
          Group exercises into a reusable Workout or log an activity on its own.
        </Text>
      )}
      <Button title="+ Build Workout" onPress={() => router.push("/workout")} />
      <Button title="Schedule Workout" onPress={() => router.push("/plan")} />
      <Heading>History</Heading>
      {!logs.length && (
        <Text style={s.sub}>
          Completed Workouts and activities will appear here.
        </Text>
      )}
      {logs.slice(0, limit).map((log) => (
        <TrainingCard key={log.id} log={log} dated />
      ))}
      {logs.length > limit && (
        <Button title="Show more" onPress={() => set(limit + 10)} />
      )}
    </Page>
  );
}
