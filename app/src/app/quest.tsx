import { useState } from "react";
import { Text } from "react-native";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Card, Page, s } from "../ui";
import { Button, Input, Options, remove, save } from "../forms";
import { questMetrics, saveQuest, type Quest } from "../planning";
import { numberValue } from "../domain";

const filters = {
  all: "Any",
  category: "Category",
  tag: "Tag",
  workout: "Workout",
} as const;
const availableMetrics = Object.keys(questMetrics) as Quest["metric"][];
const availableFilters = Object.keys(filters) as Quest["filter_kind"][];

export default function QuestEditor() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [current] = useState(() =>
    id ? db.getFirstSync<Quest>("SELECT * FROM quests WHERE id=?", id) : null,
  );
  const [questId] = useState(() => current?.id ?? randomUUID());
  const [name, setName] = useState(current?.name ?? "");
  const [metric, setMetric] = useState(current?.metric ?? "workouts");
  const [filter, setFilter] = useState(current?.filter_kind ?? "all");
  const [value, setValue] = useState(current?.filter_value ?? "");
  const [target, setTarget] = useState(String(current?.target ?? ""));
  const workouts = db.getAllSync<{ id: string; name: string }>(
    "SELECT id,name FROM workouts ORDER BY name COLLATE NOCASE",
  );
  const filterOptions =
    metric === "activities"
      ? availableFilters.filter((kind) => kind !== "workout")
      : availableFilters;

  return (
    <Page back title={current ? "Edit Quest" : "New Quest"}>
      <Input
        label="Quest name"
        value={name}
        set={setName}
        hint="e.g. Four strength Workouts"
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
          if (next === "activities" && filter === "workout") {
            setFilter("all");
            setValue("");
          }
        }}
      />
      <Input
        label={"Weekly target (" + questMetrics[metric][1] + ")"}
        value={target}
        set={setTarget}
        numeric
      />
      <Text style={s.label}>Count matching records</Text>
      <Options
        items={filterOptions.map((key) => filters[key])}
        current={filters[filter]}
        onChange={(label) => {
          const next = filterOptions.find((key) => filters[key] === label)!;
          if (next !== filter) {
            setFilter(next);
            setValue("");
          }
        }}
      />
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
      {filter === "workout" && (
        <>
          {workouts.map((workout) => (
            <Card
              key={workout.id}
              title={workout.name}
              icon={workout.id === value ? "check-circle" : "layers"}
              detail={workout.id === value ? "Selected" : "Use this Workout"}
              onPress={() => setValue(workout.id)}
            />
          ))}
          {!workouts.length && (
            <Text style={s.sub}>Build a Workout to use this filter.</Text>
          )}
        </>
      )}
      <Button
        title="Save Quest"
        primary
        onPress={() =>
          save(() =>
            saveQuest(db, {
              id: questId,
              name,
              metric,
              filter_kind: filter,
              filter_value: value,
              target: numberValue(target),
            }),
          )
        }
      />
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
