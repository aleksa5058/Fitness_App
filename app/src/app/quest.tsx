import { useState } from "react";
import { Text, View } from "react-native";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Card, Page, s } from "../ui";
import { Button, Input, Options, remove, save } from "../forms";
import { questMetrics, quests, saveQuest, type Quest } from "../planning";
import { numberValue } from "../domain";

const filters = {
  all: "Any",
  category: "Category",
  tag: "Tag",
  workout: "Specific Workouts",
} as const;
const availableMetrics = Object.keys(questMetrics) as Quest["metric"][];
const availableFilters = Object.keys(filters) as Quest["filter_kind"][];

export default function QuestEditor() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [current] = useState(() => (id ? quests(db, id)[0] : undefined));
  const [questId] = useState(() => current?.id ?? randomUUID());
  const [name, setName] = useState(current?.name ?? "");
  const [metric, setMetric] = useState(current?.metric ?? "workouts");
  const [filter, setFilter] = useState(current?.filter_kind ?? "workout");
  const [value, setValue] = useState(current?.filter_value ?? "");
  const [target, setTarget] = useState(String(current?.target ?? ""));
  const [counts, setCounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (current?.requirements ?? []).map((item) => [
        item.workout_id,
        String(item.required),
      ]),
    ),
  );

  const workouts = db.getAllSync<{ id: string; name: string }>(
    "SELECT id,name FROM workouts ORDER BY name COLLATE NOCASE",
  );
  const archived = (current?.requirements ?? []).filter(
    (item) => !workouts.some((workout) => workout.id === item.workout_id),
  );
  const choices = [
    ...workouts,
    ...archived.map((item) => ({
      id: item.workout_id,
      name: item.workout_name + " (archived)",
    })),
  ];
  const filterOptions =
    metric === "activities"
      ? availableFilters.filter((kind) => kind !== "workout")
      : availableFilters;
  const filterLabel = (kind: Quest["filter_kind"]) =>
    kind === "workout" && metric !== "workouts" ? "One Workout" : filters[kind];
  const specific = metric === "workouts" && filter === "workout";

  function toggle(workoutId: string) {
    setCounts((previous) => {
      const next = { ...previous };
      if (workoutId in next) delete next[workoutId];
      else next[workoutId] = "1";
      return next;
    });
  }

  function submit() {
    if (specific && !Object.keys(counts).length)
      throw Error("Choose at least one Workout.");
    const requirements = specific
      ? choices
          .filter((workout) => workout.id in counts)
          .map((workout) => ({
            workout_id: workout.id,
            workout_name:
              archived.find((item) => item.workout_id === workout.id)
                ?.workout_name ?? workout.name,
            required: numberValue(counts[workout.id]),
          }))
      : [];
    saveQuest(db, {
      id: questId,
      name,
      metric,
      filter_kind: filter,
      filter_value: value,
      target: specific ? 0 : numberValue(target),
      requirements,
    });
  }

  return (
    <Page back title={current ? "Edit Quest" : "New Quest"}>
      <Input
        label="Quest name"
        value={name}
        set={setName}
        hint="e.g. My four weekly Workouts"
      />
      <Text style={s.label}>Measure</Text>
      <Options
        items={availableMetrics.map((key) => questMetrics[key][0])}
        current={questMetrics[metric][0]}
        onChange={(label) => {
          const next = availableMetrics.find(
            (key) => questMetrics[key][0] === label,
          )!;
          setMetric(next);
          if (filter === "workout") {
            setValue("");
            if (next === "activities") setFilter("all");
          }
        }}
      />
      <Text style={s.label}>Count matching records</Text>
      <Options
        items={filterOptions.map(filterLabel)}
        current={filterLabel(filter)}
        onChange={(label) => {
          const next = filterOptions.find((key) => filterLabel(key) === label)!;
          if (next !== filter) {
            setFilter(next);
            setValue("");
          }
        }}
      />
      {!specific && (
        <Input
          label={"Weekly target (" + questMetrics[metric][1] + ")"}
          value={target}
          set={setTarget}
          numeric
        />
      )}
      {filter === "category" && (
        <Options
          items={["Strength", "Cardio", "Custom"]}
          current={value}
          onChange={setValue}
        />
      )}
      {filter === "tag" && (
        <Input
          label="Exercise tag"
          hint="e.g. Walking"
          value={value}
          set={setValue}
        />
      )}
      {specific && (
        <>
          <Text style={s.sub}>
            Choose the Workouts you want to complete and set a weekly count for
            each.
          </Text>
          {choices.map((workout) => {
            const selected = workout.id in counts;
            return (
              <View key={workout.id} style={s.card}>
                <Button
                  title={(selected ? "✓ " : "+ ") + workout.name}
                  primary={selected}
                  onPress={() => toggle(workout.id)}
                />
                {selected && (
                  <Input
                    label={workout.name + " per week"}
                    value={counts[workout.id]}
                    numeric
                    limit={6}
                    set={(count) =>
                      setCounts((previous) => ({
                        ...previous,
                        [workout.id]: count,
                      }))
                    }
                  />
                )}
              </View>
            );
          })}
          {!choices.length && (
            <Text style={s.sub}>
              Build a reusable Workout to select it here.
            </Text>
          )}
        </>
      )}
      {filter === "workout" &&
        !specific &&
        workouts.map((workout) => (
          <Card
            key={workout.id}
            title={workout.name}
            icon={workout.id === value ? "check-circle" : "layers"}
            detail={workout.id === value ? "Selected" : "Use this Workout"}
            onPress={() => setValue(workout.id)}
          />
        ))}
      <Button title="Save Quest" primary onPress={() => save(submit)} />
      {current && (
        <Button
          title="Delete Quest"
          danger
          onPress={() =>
            remove(
              () => db.runSync("DELETE FROM quests WHERE id=?", questId),
              "Delete this goal? Saved training stays in the journal.",
            )
          }
        />
      )}
    </Page>
  );
}
