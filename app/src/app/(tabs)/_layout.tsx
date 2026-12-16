import { Tabs, router } from "expo-router";
import Icon from "@expo/vector-icons/Feather";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Modal, View, Text, Pressable } from "react-native";
import { useState } from "react";
import { bg, ink, mint, muted, s, Action, type Glyph } from "../../ui";
const tabs = [
  ["index", "Today", "home"],
  ["nutrition", "Nutrition", "coffee"],
  ["workouts", "Workouts", "activity"],
  ["stats", "Stats", "bar-chart-2"],
  ["quests", "Quests", "award"],
] as const;
const items: [string, Glyph, string][] = [
  ["Food", "coffee", "/food"],
  ["Workout", "layers", "/workouts"],
  ["Activity", "activity", "/workouts"],
  ["Supplement", "droplet", "/supplement"],
  ["Measurement", "sliders", "/stats"],
];
export default function Layout() {
  const [open, setOpen] = useState(false);
  const bottom = useSafeAreaInsets().bottom;
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: mint,
          tabBarInactiveTintColor: muted,
          tabBarStyle: {
            backgroundColor: "#171D1B",
            borderTopColor: "#29332E",
            height: 64 + bottom,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        }}
      >
        {tabs.map(([name, title, icon]) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ focused }) => (
                <Icon name={icon} size={22} color={focused ? mint : muted} />
              ),
            }}
          />
        ))}
      </Tabs>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add entry"
        onPress={() => setOpen(true)}
        style={[
          s.button,
          {
            position: "absolute",
            bottom: bottom + 82,
            right: 20,
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: mint,
            elevation: 6,
          },
        ]}
      >
        <Icon name="plus" color={bg} size={30} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityLabel="Dismiss"
          style={{ flex: 1, backgroundColor: "#0009" }}
          onPress={() => setOpen(false)}
        />
        <View
          style={{
            padding: 20,
            paddingBottom: bottom + 20,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            backgroundColor: "#171D1B",
            gap: 6,
          }}
        >
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={s.title}>New entry</Text>
            <Action label="Close" icon="x" onPress={() => setOpen(false)} />
          </View>
          <Text style={s.sub}>
            Log food or supplements. Other sections are in preview.
          </Text>
          {items.map(([title, icon, path]) => (
            <Pressable
              key={title}
              accessibilityRole="button"
              onPress={() => {
                setOpen(false);
                router.navigate(
                  path as "/food" | "/supplement" | "/workouts" | "/stats",
                );
              }}
              style={[s.row, { minHeight: 50 }]}
            >
              <Icon name={icon} color={mint} size={22} />
              <Text style={[s.text, { flex: 1, color: ink }]}>{title}</Text>
              <Icon name="chevron-right" color={muted} size={20} />
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}
