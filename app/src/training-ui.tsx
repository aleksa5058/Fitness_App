import { View, Text } from "react-native";
import { router } from "expo-router";
import { s } from "./ui";
import { Button, Input } from "./forms";
import { labels, type Metric, type Inputs } from "./training";
export { TrainingCard } from "./forms";
export function Fields({
  keys,
  values,
  onChange,
  target = false,
}: {
  keys: Metric[];
  values: Inputs;
  onChange: (v: Inputs) => void;
  target?: boolean;
}) {
  return (
    <>
      {keys.map((k, i) =>
        i % 2 === 0 ? (
          <View style={s.row} key={k}>
            {keys.slice(i, i + 2).map((m) => (
              <Input
                key={m}
                numeric={!(target && m === "reps")}
                label={labels[m]}
                value={values[m] ?? ""}
                hint={target && m === "reps" ? "e.g. 8–12" : "—"}
                set={(v) => onChange({ ...values, [m]: v })}
              />
            ))}
          </View>
        ) : null,
      )}
    </>
  );
}
export function StartButtons({ day }: { day?: string }) {
  return (
    <View style={s.row}>
      {(["Workout", "Activity"] as const).map((kind) => (
        <View key={kind} style={{ flex: 1 }}>
          <Button
            title={kind === "Workout" ? "+ Workout" : "Log activity"}
            primary={kind === "Workout"}
            onPress={() =>
              router.push({
                pathname: "/session",
                params: { kind, ...(day ? { day } : {}) },
              })
            }
          />
        </View>
      ))}
    </View>
  );
}
export function Heading({ children }: { children: string }) {
  return <Text style={s.label}>{children}</Text>;
}
