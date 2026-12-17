import { completePlan } from "../planning";
import { refreshReminders } from "../reminders";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useSQLiteContext } from "expo-sqlite";
import { Page, Card, Action, s } from "../ui";
import { Button, Input, When, save, remove, useRefresh } from "../forms";
import { Heading, Fields } from "../training-ui";
import { stamp, timeNow, fmt } from "../food";
import { displayDate, localKey, parseDisplayDate } from "../domain";
import {
  templates,
  history,
  exercises,
  draft,
  describe,
  perSet,
  singleFields,
  amount,
  storeTraining,
  standaloneActivities,
  labels,
  previousWorkout,
  matchingPreviousSets,
  duplicateSet,
  hasSetValues,
  type Entry,
  type Draft,
  type Template,
} from "../training";
function Performed({
  row,
  update,
  workout,
}: {
  row: Draft;
  update: (v: Draft) => void;
  workout: boolean;
}) {
  const e = row.exercise,
    keys = perSet(e);
  return (
    <View style={[s.card, { gap: 12 }]}>
      <View style={s.row}>
        <Text style={[s.text, { flex: 1 }]}>{e.name}</Text>
        {workout && (
          <Button
            title={row.skipped ? "Include" : "Skip"}
            onPress={() => update({ ...row, skipped: !row.skipped })}
          />
        )}
      </View>
      {row.skipped ? (
        <Text style={s.sub}>Skipped for this session</Text>
      ) : (
        <>
          {!!e.description && <Text style={s.sub}>{e.description}</Text>}
          <Text style={[s.sub, { color: "#9DE0BF" }]}>
            Target · {describe(e)}
          </Text>
          <Heading>Actual</Heading>
          {keys.length > 0 && (
            <>
              {row.sets.map((values, i) => (
                <View style={s.row} key={i}>
                  <Text style={s.sub}>{i + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Fields
                      keys={keys}
                      values={values}
                      onChange={(next) =>
                        update({
                          ...row,
                          sets: row.sets.map((r, j) => (i === j ? next : r)),
                        })
                      }
                    />
                  </View>
                  {hasSetValues(values) && (
                    <Action
                      icon="copy"
                      label={"Duplicate set " + (i + 1)}
                      onPress={() =>
                        update({ ...row, sets: duplicateSet(row.sets, i) })
                      }
                    />
                  )}
                  {row.sets.length > 1 && (
                    <Action
                      icon="minus"
                      label={"Remove set " + (i + 1)}
                      onPress={() =>
                        update({
                          ...row,
                          sets: row.sets.filter((_, j) => i !== j),
                        })
                      }
                    />
                  )}
                </View>
              ))}
              <Button
                title="+ Add set"
                onPress={() => update({ ...row, sets: [...row.sets, {}] })}
              />
              <Text style={s.sub}>
                Empty rows are ignored. For one-sided lifts, use the same
                counting convention each time. Volume uses reps × kg as entered.
              </Text>
            </>
          )}
          <Fields
            keys={singleFields(e)}
            values={row.values}
            onChange={(values) => update({ ...row, values })}
          />
        </>
      )}
    </View>
  );
}
export default function Session() {
  const db = useSQLiteContext();
  const [activityQuery, searchActivity] = useState("");
  const p = useLocalSearchParams<{
    id?: string;
    kind?: string;
    day?: string;
    template?: string;
    plan?: string;
    time?: string;
    exercise?: string;
  }>();
  useRefresh();
  const [old] = useState(() =>
    p.id ? history(db, { id: p.id })[0] : undefined,
  );
  const [id] = useState(() => old?.id ?? randomUUID());
  const kind = old?.kind ?? (p.kind === "Activity" ? "Activity" : "Workout");
  const workout = kind === "Workout";
  const [initial] = useState(() => {
    if (old) return undefined;
    if (workout && p.template)
      return templates(db).find((template) => template.id === p.template);
    if (!workout && p.exercise) {
      const activity = standaloneActivities(exercises(db)).find(
        (exercise) => exercise.id === p.exercise,
      );
      if (activity)
        return { id: activity.id, name: activity.name, items: [activity] };
    }
  });
  const [template, setTemplate] = useState<string | null>(
    old?.template_id ?? (workout ? (initial?.id ?? null) : null),
  );
  const [name, setName] = useState(() => old?.name ?? initial?.name ?? "");
  const [rows, setRows] = useState<Draft[]>(() =>
    old
      ? old.entries.map((e) => draft(e.exercise, e))
      : (initial?.items.map((e) => draft(e)) ?? []),
  );
  const [day, setDay] = useState(
    displayDate(old?.local_date ?? p.day ?? localKey(new Date())),
  );
  const [time, setTime] = useState(old?.local_time ?? p.time ?? timeNow());
  const [notes, setNotes] = useState(old?.notes ?? "");
  const [override, setOverride] = useState(String(old?.kcal_override ?? ""));
  const isoDay = parseDisplayDate(day);
  const previous = useMemo(() => {
    if (
      !workout ||
      old ||
      !template ||
      !isoDay ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    )
      return null;
    return previousWorkout(db, template, isoDay, time);
  }, [db, workout, old, template, isoDay, time]);
  const previousSets = previous
    ? matchingPreviousSets(
        rows.map((row) => row.exercise),
        JSON.parse(previous.entries) as Entry[],
      )
    : [];
  const canCopy = rows.some(
    (row, index) =>
      !row.skipped &&
      !row.sets.some(hasSetValues) &&
      previousSets[index]?.length,
  );
  function start(t: Template) {
    setName(t.name);
    setTemplate(workout ? t.id : null);
    setRows(t.items.map((e) => draft(e)));
  }
  if (!rows.length) {
    const library = exercises(db);
    const query = activityQuery.trim().toLowerCase();
    const activities = workout
      ? []
      : standaloneActivities(library).filter((activity) =>
          [activity.name, activity.tags, activity.category].some((value) =>
            value.toLowerCase().includes(query),
          ),
        );
    const choices = workout
      ? templates(db, library)
      : activities.map((e) => ({ name: e.name, id: e.id, items: [e] }));

    return (
      <Page
        title={workout ? "Log Workout" : "Log activity"}
        sub={
          workout
            ? "Choose a reusable Workout"
            : "Choose an exercise or activity"
        }
        back
      >
        <Button
          title={workout ? "+ Build Workout" : "+ New activity"}
          onPress={() =>
            router.push(workout ? "/workout" : "/exercise?preset=Cardio")
          }
        />
        {!workout && (
          <Input
            label="Find activity"
            value={activityQuery}
            set={searchActivity}
            hint="Activity or tag"
          />
        )}
        {!choices.length && !workout && (
          <Text style={s.sub}>No matching activities.</Text>
        )}
        {choices.map((t) => (
          <Card
            key={t.id}
            icon={workout ? "layers" : "activity"}
            title={t.name}
            detail={
              workout
                ? t.items.map((e) => e.name).join(" · ")
                : t.items[0].metrics.map((metric) => labels[metric]).join(" · ")
            }
            onPress={() => start(t)}
          />
        ))}
      </Page>
    );
  }
  const estimates = rows
    .filter((r) => !r.skipped && r.exercise.metrics.includes("estimated_kcal"))
    .map((r) => r.values.estimated_kcal?.trim())
    .filter(Boolean)
    .map((v) => Number(v!.replace(",", ".")))
    .filter(Number.isFinite);
  const showOverride = workout;
  function submit() {
    const persist = () =>
      storeTraining(
        db,
        {
          id,
          name,
          kind,
          template_id: template,
          notes,
          kcal_override: showOverride
            ? (amount(override, "estimated_kcal") ?? null)
            : null,
          ...stamp(parseDisplayDate(day) ?? "", time, old),
        },
        rows,
      );
    if (p.plan && !old) completePlan(db, p.plan, id, template, persist);
    else persist();
    refreshReminders(db);
  }
  return (
    <Page
      back
      title={name}
      sub={
        old
          ? "Edit completed " + kind.toLowerCase()
          : workout
            ? "Workout session"
            : "Standalone activity"
      }
    >
      <When {...{ day, time, setDay, setTime }} />
      {canCopy && previous && (
        <View style={s.card}>
          <Button
            title="Copy sets from last Workout"
            onPress={() =>
              setRows((current) =>
                current.map((row, index) =>
                  row.skipped ||
                  row.sets.some(hasSetValues) ||
                  !previousSets[index]?.length
                    ? row
                    : { ...row, sets: previousSets[index] },
                ),
              )
            }
          />
          <Text style={s.sub}>
            {displayDate(previous.local_date)} · Fills exercises with no sets
            entered yet
          </Text>
        </View>
      )}
      {rows.map((row, i) => (
        <Performed
          key={i}
          row={row}
          workout={workout}
          update={(next) => setRows(rows.map((r, j) => (i === j ? next : r)))}
        />
      ))}
      {showOverride && (
        <>
          <Input
            numeric
            label="Session estimate (kcal, optional)"
            value={override}
            set={setOverride}
            hint={
              estimates.length
                ? fmt(estimates.reduce((a, b) => a + b, 0))
                : "Unreported"
            }
          />
          {workout && (
            <Text style={s.sub}>
              A session estimate replaces the sum of exercise estimates. Leave
              blank to use only recorded estimates.
            </Text>
          )}
        </>
      )}
      <Input
        label="Notes (optional)"
        value={notes}
        set={setNotes}
        limit={1000}
      />
      <Button
        primary
        title={
          old ? "Save changes" : workout ? "Finish Workout" : "Save activity"
        }
        onPress={() => save(submit)}
      />
      <Button title="Cancel" onPress={() => router.back()} />
      {old && (
        <Button
          title="Delete record"
          danger
          onPress={() =>
            remove(() => {
              db.runSync("DELETE FROM training_logs WHERE id=?", old.id);
              refreshReminders(db);
            }, "Remove this completed record and all its sets? Templates will stay unchanged.")
          }
        />
      )}
    </Page>
  );
}
