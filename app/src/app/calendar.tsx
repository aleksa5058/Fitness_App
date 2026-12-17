import { router } from "expo-router";
import { DayPlans } from "../planning-ui";
import { StartButtons } from "../training-ui";
import { Button, Journal, AddButtons } from "../forms";
import { useState } from "react";
import { Text, View, Pressable } from "react-native";
import {
  Page,
  s,
  Action,
  dayLabel,
  useToday,
  mint,
  ink,
  bg,
  muted,
} from "../ui";
import { displayDate, localKey, monday, shift } from "../domain";
export default function Calendar() {
  const today = useToday();
  const [selected, set] = useState(today);
  const month = (offset: number) =>
    new Date(selected.getFullYear(), selected.getMonth() + offset, 1, 12);
  const start = monday(month(0));
  return (
    <Page title="Calendar" back>
      <View style={[s.card, { paddingHorizontal: 8 }]}>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Action
            icon="chevron-left"
            label="Previous month"
            onPress={() => set(month(-1))}
          />
          <Text style={s.text}>
            {selected.toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })}
          </Text>
          <Action
            icon="chevron-right"
            label="Next month"
            onPress={() => set(month(1))}
          />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {"MTWTFSS".split("").map((x, i) => (
            <Text
              key={i}
              style={[s.sub, { width: "14.28%", textAlign: "center" }]}
            >
              {x}
            </Text>
          ))}
          {Array.from({ length: 42 }, (_, i) => {
            const d = shift(start, i),
              key = localKey(d),
              active = key === localKey(selected);
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={displayDate(key)}
                accessibilityState={{ selected: active }}
                onPress={() => set(d)}
                style={{
                  width: "14.28%",
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: active ? mint : "transparent",
                  borderRadius: 16,
                }}
              >
                <Text
                  style={{
                    color: active
                      ? bg
                      : d.getMonth() === selected.getMonth()
                        ? ink
                        : muted,
                    fontWeight: active ? "700" : "400",
                  }}
                >
                  {d.getDate()}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          style={s.button}
          onPress={() => set(today)}
        >
          <Text style={s.text}>Go to today</Text>
        </Pressable>
      </View>
      <Text style={s.text}>{dayLabel(selected)}</Text>
      <Text style={s.label}>Workout plans</Text>
      <DayPlans day={localKey(selected)} />
      <Text style={s.label}>Journal</Text>
      <AddButtons day={localKey(selected)} />
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Button
            title="Log a recipe"
            onPress={() =>
              router.push({
                pathname: "/recipes",
                params: { day: localKey(selected) },
              })
            }
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Log hydration"
            onPress={() =>
              router.push({
                pathname: "/hydration",
                params: { day: localKey(selected) },
              })
            }
          />
        </View>
      </View>
      <StartButtons day={localKey(selected)} />
      <Button
        title="+ Body measurement"
        onPress={() =>
          router.push({
            pathname: "/measurement",
            params: { day: localKey(selected) },
          })
        }
      />
      <Journal day={localKey(selected)} />
    </Page>
  );
}
