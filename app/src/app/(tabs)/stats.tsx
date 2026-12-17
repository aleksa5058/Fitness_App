import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  Button,
  Input,
  MeasurementCard,
  Options,
  useRefresh,
} from "../../forms";
import { Chart, RangeControls, useRange } from "../../stats-ui";
import { Page, s, useToday } from "../../ui";
import {
  dailySummary,
  questWeeks,
  recordedBetween,
  strengthSeries,
  weeklySummary,
  type Records,
} from "../../stats";
import { fmt } from "../../food";
import { localKey } from "../../domain";
import {
  measurementTypes,
  measurementUnit,
  type MeasurementType,
} from "../../measurements";

const nutritionMetrics = [
  ["Calories", "food_kcal", "kcal"],
  ["Protein", "protein_g", "g"],
  ["Carbs", "carbs_g", "g"],
  ["Fat", "fat_g", "g"],
  ["Adjusted intake", "activity_adjusted_intake_kcal", "kcal"],
] as const;
const activityMetrics = [
  ["Distance", "distance_km", "km"],
  ["Duration", "duration_min", "min"],
  ["Workout count", "workout_count", "Workouts"],
  ["Activity count", "activity_count", "activities"],
  ["Exercise calories", "logged_exercise_kcal", "kcal"],
] as const;
const strengthMetrics = [
  ["Highest load", "load", "kg"],
  ["Total reps", "reps", "reps"],
  ["Volume", "volume", "kg × reps"],
] as const;
const tabs = [
  "Nutrition",
  "Strength",
  "Activity",
  "Hydration",
  "Quests",
  "Body",
] as const;
type Panel = (typeof tabs)[number];

function Strength({ records }: { records: Records }) {
  const choices = new Map<string, string>();
  for (const log of records.training)
    for (const entry of log.entries)
      if (
        !entry.skipped &&
        (entry.sets.length ||
          entry.values.load_kg !== undefined ||
          entry.values.reps !== undefined)
      )
        choices.set(entry.exercise.id, entry.exercise.name);
  const [id, choose] = useState("");
  const [query, search] = useState("");
  const [measure, setMeasure] = useState<string>("Highest load");
  const [, key, unit] = strengthMetrics.find(([label]) => label === measure)!;
  const filtered = [...choices].filter(([, name]) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = choices.has(id) ? id : filtered[0]?.[0];
  const series = selected ? strengthSeries(records.training, selected) : [];
  return (
    <>
      {!!choices.size && (
        <>
          <Text style={s.label}>Exercise</Text>
          {choices.size > 4 && (
            <Input
              label="Find exercise"
              value={query}
              set={(value) => {
                search(value);
                choose("");
              }}
            />
          )}
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {filtered.map(([key, name]) => (
              <Button
                key={key}
                title={name}
                primary={key === selected}
                onPress={() => choose(key)}
              />
            ))}
          </View>
        </>
      )}
      <Options
        items={strengthMetrics.map(([label]) => label)}
        current={measure}
        onChange={setMeasure}
      />
      <Chart
        title={measure}
        unit={unit}
        points={series.map((day) => ({ date: day.date, value: day[key] }))}
      />
      {key === "volume" && (
        <Text style={s.sub}>
          Volume adds recorded reps × load. Use the same set-counting convention
          for one-sided lifts.
        </Text>
      )}
    </>
  );
}

export default function Stats() {
  const db = useSQLiteContext();
  useRefresh();
  const today = useToday();
  const range = useRange(today);
  const [panel, setPanel] = useState<Panel>("Nutrition");
  const [period, setPeriod] = useState("Daily");
  const [nutrition, setNutrition] = useState<string>("Calories");
  const [activity, setActivity] = useState<string>("Distance");
  const [measurementType, setMeasurementType] =
    useState<MeasurementType>("Weight");
  const [measurementLimit, showMeasurements] = useState(10);
  const [questId, setQuestId] = useState("");
  const records = range.range ? recordedBetween(db, range.range) : undefined;
  const days = records ? dailySummary(records) : [];
  const groups = period === "Weekly" ? weeklySummary(days) : days;
  const [, nutritionKey, nutritionUnit] = nutritionMetrics.find(
    ([label]) => label === nutrition,
  )!;
  const [, activityKey, activityUnit] = activityMetrics.find(
    ([label]) => label === activity,
  )!;
  const quest =
    records?.quests.find((item) => item.id === questId) ?? records?.quests[0];
  const questPoints =
    records && range.range && quest
      ? questWeeks(records, range.range, localKey(today))
          .filter((row) => row.quest.id === quest.id)
          .map((row) => ({
            date: row.date,
            value: row.actual,
            label:
              fmt(row.actual) + " / " + fmt(row.quest.target) + " " + row.unit,
          }))
      : [];
  const measurements =
    records?.measurements.filter(
      (row) => row.measurement_type === measurementType,
    ) ?? [];
  const foodKcal = days.reduce((total, day) => total + day.food_kcal, 0);
  const adjusted = days.reduce(
    (total, day) => total + day.activity_adjusted_intake_kcal,
    0,
  );
  const estimates = days.reduce(
    (total, day) => total + day.exercise_estimate_count,
    0,
  );
  const trainingCount = records?.training.length ?? 0;
  const exerciseKcal = days.reduce(
    (total, day) => total + (day.logged_exercise_kcal ?? 0),
    0,
  );

  return (
    <Page title="Stats" calendar>
      <Button
        title="Export Stats"
        onPress={() => router.push("/export-stats")}
      />
      <RangeControls value={range} />
      <Options
        items={[...tabs]}
        current={panel}
        onChange={(value) => setPanel(value as Panel)}
      />
      {(panel === "Nutrition" ||
        panel === "Activity" ||
        panel === "Hydration") && (
        <Options
          items={["Daily", "Weekly"]}
          current={period}
          onChange={setPeriod}
        />
      )}
      {panel === "Nutrition" && (
        <>
          <View style={s.card}>
            <Text style={s.sub}>Recorded intake · {fmt(foodKcal)} kcal</Text>
            <Text style={s.sub}>
              Exercise estimates ·{" "}
              {estimates
                ? fmt(exerciseKcal) +
                  " kcal" +
                  (estimates < trainingCount ? " (partial)" : "")
                : "Unreported"}
            </Text>
            <Text style={s.text}>
              Activity-adjusted intake · {fmt(adjusted)} kcal
            </Text>
            <Text style={s.sub}>
              Food minus known logged exercise calories. This figure is not a
              true caloric deficit.
            </Text>
          </View>
          <Options
            items={nutritionMetrics.map(([label]) => label)}
            current={nutrition}
            onChange={setNutrition}
          />
          <Chart
            key={period + nutrition}
            title={period + " " + nutrition.toLowerCase()}
            unit={nutritionUnit}
            points={groups
              .filter(
                (day) =>
                  day.food_count > 0 ||
                  (nutritionKey === "activity_adjusted_intake_kcal" &&
                    day.exercise_estimate_count > 0),
              )
              .map((day) => ({ date: day.date, value: day[nutritionKey] }))}
          />
        </>
      )}
      {panel === "Strength" && records && <Strength records={records} />}
      {panel === "Activity" && (
        <>
          <Options
            items={activityMetrics.map(([label]) => label)}
            current={activity}
            onChange={setActivity}
          />
          <Chart
            key={period + activity}
            title={period + " " + activity.toLowerCase()}
            unit={activityUnit}
            points={groups
              .filter((day) => day.workout_count + day.activity_count > 0)
              .map((day) => ({ date: day.date, value: day[activityKey] }))}
          />
          {activity === "Exercise calories" && (
            <Text style={s.sub}>
              Bars show recorded estimates. Blank estimates contribute no
              calories to the chart.
            </Text>
          )}
        </>
      )}
      {panel === "Hydration" && (
        <>
          <Button
            title="Log hydration"
            primary
            onPress={() => router.push("/hydration")}
          />
          <Chart
            key={period + "hydration"}
            title={period + " hydration"}
            unit="mL"
            points={groups
              .filter((day) => day.hydration_ml > 0)
              .map((day) => ({ date: day.date, value: day.hydration_ml }))}
          />
        </>
      )}
      {panel === "Quests" && (
        <>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {records?.quests.map((item) => (
              <Button
                key={item.id}
                title={item.name}
                primary={item.id === quest?.id}
                onPress={() => setQuestId(item.id)}
              />
            ))}
          </View>
          <Chart
            key={quest?.id}
            title={
              quest
                ? quest.name + " · Weekly progress"
                : "Weekly Quest progress"
            }
            unit=""
            points={questPoints}
          />
          <Text style={s.sub}>
            Weeks start Monday. Progress reflects completions inside the
            selected date range.
          </Text>
        </>
      )}
      {panel === "Body" && (
        <>
          <Button
            title="+ Body measurement"
            primary
            onPress={() => router.push("/measurement")}
          />
          <Options
            items={[...measurementTypes]}
            current={measurementType}
            onChange={(type) => {
              setMeasurementType(type as MeasurementType);
              showMeasurements(10);
            }}
          />
          <Chart
            key={measurementType}
            title={measurementType}
            unit={measurementUnit(measurementType)}
            points={measurements.map((row) => ({
              id: row.id,
              date: row.local_date,
              value: row.value,
            }))}
          />
          {measurements.length > 0 && <Text style={s.label}>Edit records</Text>}
          {measurements
            .slice(-measurementLimit)
            .reverse()
            .map((row) => (
              <MeasurementCard key={row.id} row={row} showDate />
            ))}
          {measurements.length > measurementLimit && (
            <Button
              title="Show older records"
              onPress={() => showMeasurements(measurementLimit + 10)}
            />
          )}
        </>
      )}
    </Page>
  );
}
