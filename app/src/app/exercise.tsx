import { useState } from "react";
import { Text, View, Pressable } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { Page, s, green, field, ink } from "../ui";
import { Input, Button, Options, save, remove } from "../forms";
import { Fields, Heading } from "../training-ui";
import {
  deleteExercise,
  exercises,
  metrics,
  labels,
  presets,
  storeExercise,
  type Exercise,
} from "../training";
export default function Editor() {
  const db = useSQLiteContext();
  const { id, preset } = useLocalSearchParams<{
    id?: string;
    preset?: string;
  }>();
  const category = preset === "Cardio" ? "Cardio" : "Strength";
  const [e, set] = useState<Exercise>(
    () =>
      exercises(db).find((x) => x.id === id) ?? {
        id: randomUUID(),
        name: "",
        category,
        tags: "",
        description: "",
        url: "",
        metrics: presets[category],
        targets: {},
      },
  );
  return (
    <Page title={id ? "Edit exercise" : "New exercise"} back>
      <Input
        label="Exercise name"
        hint="e.g. Dumbbell row"
        value={e.name}
        set={(name) => set({ ...e, name })}
      />
      <Options
        items={Object.keys(presets)}
        current={e.category}
        onChange={(category) =>
          set({ ...e, category, metrics: presets[category] })
        }
      />
      <Input
        label="Tags (comma separated)"
        hint="e.g. Back, upper body"
        value={e.tags}
        set={(tags) => set({ ...e, tags })}
      />
      <Heading>Recording fields</Heading>
      <View style={[s.row, { flexWrap: "wrap", gap: 7 }]}>
        {metrics.map((k) => {
          const active = e.metrics.includes(k);
          return (
            <Pressable
              key={k}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              style={[
                s.button,
                {
                  backgroundColor: active ? green : field,
                  paddingHorizontal: 12,
                },
              ]}
              onPress={() =>
                set({
                  ...e,
                  metrics: metrics.filter((m) =>
                    m === k ? !active : e.metrics.includes(m),
                  ),
                })
              }
            >
              <Text
                style={[
                  s.text,
                  { color: active ? "#9EE3C4" : ink, fontSize: 14 },
                ]}
              >
                {active ? "✓ " : ""}
                {labels[k]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={s.card}>
        <Heading>Default targets</Heading>
        <Text style={s.sub}>
          Optional. Choose different targets in each Workout.
        </Text>
        <Fields
          target
          keys={e.metrics}
          values={e.targets}
          onChange={(targets) => set({ ...e, targets })}
        />
      </View>
      <Input
        label="Description (optional)"
        value={e.description}
        set={(description) => set({ ...e, description })}
        limit={1000}
      />
      <Input
        label="Reference URL (optional)"
        value={e.url}
        set={(url) => set({ ...e, url })}
        limit={1000}
      />
      <Button
        primary
        title="Save exercise"
        onPress={() =>
          save(() => storeExercise(db, { ...e, url: e.url.trim() }))
        }
      />
      {id && (
        <Button
          title="Delete exercise"
          danger
          onPress={() =>
            remove(
              () => deleteExercise(db, id),
              "Completed records are preserved. An exercise used by a Workout must be removed from that Workout first.",
            )
          }
        />
      )}
    </Page>
  );
}
