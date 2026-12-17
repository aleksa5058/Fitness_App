import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useSQLiteContext } from "expo-sqlite";
import { Button, Input, When, remove, save } from "../forms";
import { Page, s } from "../ui";
import {
  localKey,
  displayDate,
  parseDisplayDate,
  numberValue,
} from "../domain";
import { stamp, timeNow } from "../food";
import { saveHydration, type Hydration } from "../hydration";

export default function HydrationEditor() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id?: string; day?: string }>();
  const [old] = useState(() =>
    params.id
      ? db.getFirstSync<Hydration>(
          "SELECT * FROM hydration_logs WHERE id=?",
          params.id,
        )
      : null,
  );
  const [id] = useState(() => old?.id ?? randomUUID());
  const [amount, setAmount] = useState(String(old?.amount_ml ?? 250));
  const [day, setDay] = useState(
    displayDate(old?.local_date ?? params.day ?? localKey(new Date())),
  );
  const [time, setTime] = useState(old?.local_time ?? timeNow());
  const [notes, setNotes] = useState(old?.notes ?? "");
  return (
    <Page back title={old ? "Edit hydration" : "Log hydration"}>
      <View style={s.card}>
        <Text style={s.sub}>
          Record water or another drink. Food and drink calories are recorded in
          Nutrition.
        </Text>
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {[250, 500, 750].map((ml) => (
            <Button
              key={ml}
              title={ml + " mL"}
              primary={amount === String(ml)}
              onPress={() => setAmount(String(ml))}
            />
          ))}
        </View>
        <Input label="Amount (mL)" value={amount} numeric set={setAmount} />
      </View>
      <When {...{ day, time, setDay, setTime }} />
      <Input
        label="Drink or notes (optional)"
        value={notes}
        set={setNotes}
        limit={1000}
      />
      <Button
        title={old ? "Save changes" : "Save drink"}
        primary
        onPress={() =>
          save(() =>
            saveHydration(db, {
              id,
              amount_ml: numberValue(amount),
              notes,
              ...stamp(parseDisplayDate(day) ?? "", time, old),
            }),
          )
        }
      />
      {old && (
        <Button
          title="Delete hydration entry"
          danger
          onPress={() =>
            remove(
              () => db.runSync("DELETE FROM hydration_logs WHERE id=?", id),
              "Remove this drink from the journal and daily hydration total?",
            )
          }
        />
      )}
    </Page>
  );
}
