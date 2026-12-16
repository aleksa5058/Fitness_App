import { useState } from "react";
import { Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { router, useLocalSearchParams } from "expo-router";
import { Page, s, Action } from "../ui";
import { Input, Button, macros, displayName, useRefresh } from "../forms";
import type { Food } from "../food";
export default function Library() {
  useRefresh();
  const db = useSQLiteContext(),
    { day } = useLocalSearchParams<{ day?: string }>();
  const [q, set] = useState(""),
    [limit, more] = useState(25);
  const args = [q.trim()];
  const filter =
    " FROM food_definitions WHERE instr(lower(name||' '||brand),lower(?))";
  const foods = db.getAllSync<Food>(
    "SELECT *" + filter + " ORDER BY name LIMIT ?",
    ...args,
    limit,
  );
  const count = db.getFirstSync<{ n: number }>(
    "SELECT count(*) n" + filter,
    ...args,
  )!.n;
  return (
    <Page back title="Food library" sub="Approximate nutritional values">
      <Input
        label="Search foods"
        value={q}
        set={(v) => {
          set(v);
          more(25);
        }}
        hint="Name or brand"
      />
      <Button
        primary
        title="+ Custom food"
        onPress={() => router.push("/food?definition=yes")}
      />
      <Text style={s.label}>
        {count ? count + " results" : "No matching foods"}
      </Text>
      {foods.map((f) => (
        <View key={f.id} style={s.card}>
          <View style={s.row}>
            <Text style={[s.text, { flex: 1 }]}>{displayName(f)}</Text>
            <Action
              icon="edit-2"
              label={"Edit " + f.name}
              onPress={() =>
                router.push({
                  pathname: "/food",
                  params: { food: f.id, definition: "yes" },
                })
              }
            />
          </View>
          <Text style={s.sub}>
            {f.source} · per {f.basis} {f.unit}
          </Text>
          <Text style={s.text}>{macros(f)}</Text>
          {!!f.notes && <Text style={s.sub}>{f.notes}</Text>}
          <Button
            title="Log this food"
            onPress={() =>
              router.push({ pathname: "/food", params: { food: f.id, day } })
            }
          />
        </View>
      ))}
      {count > limit && (
        <Button title="Show more" onPress={() => more(limit + 25)} />
      )}
    </Page>
  );
}
