import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { Button, Input, Options, When, remove, save } from "../forms";
import { Page } from "../ui";
import {
  localKey,
  displayDate,
  parseDisplayDate,
  numberValue,
} from "../domain";
import { stamp, timeNow } from "../food";
import {
  measurementTypes,
  measurementUnit,
  saveMeasurement,
  type Measurement,
  type MeasurementType,
} from "../measurements";

export default function MeasurementEditor() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id?: string; day?: string }>();
  const [old] = useState(() =>
    params.id
      ? db.getFirstSync<Measurement>(
          "SELECT * FROM body_measurements WHERE id=?",
          params.id,
        )
      : null,
  );
  const [id] = useState(() => old?.id ?? randomUUID());
  const [type, setType] = useState<MeasurementType>(
    old?.measurement_type ?? "Weight",
  );
  const [value, setValue] = useState(String(old?.value ?? ""));
  const [day, setDay] = useState(
    displayDate(old?.local_date ?? params.day ?? localKey(new Date())),
  );
  const [time, setTime] = useState(old?.local_time ?? timeNow());
  const [notes, setNotes] = useState(old?.notes ?? "");
  const unit = measurementUnit(type);
  return (
    <Page back title={old ? "Edit measurement" : "Body measurement"}>
      <Options
        items={[...measurementTypes]}
        current={type}
        onChange={(next) => {
          if (
            type !== next &&
            measurementUnit(next as MeasurementType) !== unit
          )
            setValue("");
          setType(next as MeasurementType);
        }}
      />
      <Input
        numeric
        label={type + " (" + unit + ")"}
        value={value}
        set={setValue}
      />
      <When {...{ day, time, setDay, setTime }} />
      <Input
        label="Notes (optional)"
        value={notes}
        set={setNotes}
        limit={1000}
      />
      <Button
        title="Save measurement"
        primary
        onPress={() =>
          save(() =>
            saveMeasurement(db, {
              id,
              measurement_type: type,
              value: numberValue(value),
              unit,
              notes,
              ...stamp(parseDisplayDate(day) ?? "", time, old),
            }),
          )
        }
      />
      {old && (
        <Button
          title="Delete measurement"
          danger
          onPress={() =>
            remove(
              () => db.runSync("DELETE FROM body_measurements WHERE id=?", id),
              "Remove this measurement from your journal and charts?",
            )
          }
        />
      )}
    </Page>
  );
}
