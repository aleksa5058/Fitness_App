import { refreshReminders } from "../reminders";
import { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { Page, s, Action, Card } from "../ui";
import { Input, Button, save, remove, useRefresh } from "../forms";
import { Fields, Heading } from "../training-ui";
import {
  exercises,
  templates,
  storeTemplate,
  type Template,
} from "../training";
export default function Builder() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  useRefresh();
  const library = exercises(db);
  const [plan, set] = useState<Template>(
    () =>
      templates(db, library).find((t) => t.id === id) ?? {
        id: randomUUID(),
        name: "",
        items: [],
      },
  );
  const [query, search] = useState("");
  function move(i: number, delta: number) {
    const items = [...plan.items];
    const [item] = items.splice(i, 1);
    if (delta) items.splice(i + delta, 0, item);
    set({ ...plan, items });
  }
  return (
    <Page
      back
      title={id ? "Edit Workout" : "Build Workout"}
      sub="Reusable exercise sequence"
    >
      <Input
        label="Workout name"
        hint="e.g. Upper body A"
        value={plan.name}
        set={(name) => set({ ...plan, name })}
      />
      <Heading>Exercises and targets</Heading>
      {!plan.items.length && (
        <Text style={s.sub}>Add an exercise below. Targets are optional.</Text>
      )}
      {plan.items.map((e, i) => (
        <View key={e.id + "-" + i} style={s.card}>
          <Text style={s.text}>
            {i + 1}. {e.name}
          </Text>
          <Fields
            keys={e.metrics}
            target
            values={e.targets}
            onChange={(targets) =>
              set({
                ...plan,
                items: plan.items.map((x, j) =>
                  i === j ? { ...e, targets } : x,
                ),
              })
            }
          />
          <View style={s.row}>
            {i > 0 && (
              <Action
                icon="arrow-up"
                label="Move up"
                onPress={() => move(i, -1)}
              />
            )}
            {i < plan.items.length - 1 && (
              <Action
                icon="arrow-down"
                label="Move down"
                onPress={() => move(i, 1)}
              />
            )}
            <Action
              icon="trash-2"
              label="Remove exercise"
              onPress={() => move(i, 0)}
            />
          </View>
        </View>
      ))}
      <Button
        primary
        title="Save Workout"
        onPress={() =>
          save(() => {
            storeTemplate(db, plan);
            refreshReminders(db);
          })
        }
      />
      <Heading>Add to this Workout</Heading>
      <Button title="+ New exercise" onPress={() => router.push("/exercise")} />
      {library.length > 6 && (
        <Input label="Find exercise" value={query} set={search} />
      )}
      {library
        .filter((e) => e.name.toLowerCase().includes(query.toLowerCase()))
        .map((e) => (
          <Card
            key={e.id}
            icon="plus"
            title={e.name}
            detail={e.category}
            onPress={() => set({ ...plan, items: [...plan.items, e] })}
          />
        ))}
      {id && (
        <Button
          danger
          title="Delete Workout"
          onPress={() =>
            remove(() => {
              db.runSync("DELETE FROM workouts WHERE id=?", id);
              refreshReminders(db);
            }, "Delete the template and its plans? Completed sessions will stay in history.")
          }
        />
      )}
    </Page>
  );
}
