import { displayDate, localKey } from "./domain";
import {
  useEffect,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  AppState,
} from "react-native";
import Icon from "@expo/vector-icons/Feather";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
export const bg = "#0D1110",
  mint = "#59AE8D",
  ink = "#EEF4EF",
  muted = "#A8B8AF",
  field = "#202824",
  green = "#244739";
export const s = StyleSheet.create({
  page: { padding: 18, gap: 16, paddingBottom: 112 },
  title: { color: ink, fontSize: 30, fontWeight: "700", letterSpacing: -1 },
  text: { color: ink, fontSize: 16, fontWeight: "600" },
  sub: { color: muted, fontSize: 14, lineHeight: 21 },
  card: {
    backgroundColor: "#171D1B",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#29332E",
    gap: 7,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  button: {
    minHeight: 48,
    minWidth: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: field,
  },
  input: {
    backgroundColor: field,
    paddingHorizontal: 15,
    minHeight: 50,
    borderRadius: 12,
    fontSize: 16,
    color: ink,
  },
  label: {
    color: muted,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.4,
    marginTop: 6,
  },
});
export function useToday() {
  const [date, setDate] = useState(() => new Date());
  useEffect(() => {
    const update = () => setDate(new Date());
    const id = setInterval(update, 30000);
    const listener = AppState.addEventListener("change", update);
    return () => {
      clearInterval(id);
      listener.remove();
    };
  }, []);
  return date;
}
export const dayLabel = (date: Date) =>
  date.toLocaleDateString("en-GB", { weekday: "long" }) +
  ", " +
  displayDate(localKey(date));
export type Glyph = ComponentProps<typeof Icon>["name"];
export function Action({
  icon,
  label,
  onPress,
}: {
  icon: Glyph;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={s.button}
      onPress={onPress}
    >
      <Icon name={icon} size={21} color={ink} />
    </Pressable>
  );
}
export function Page({
  title,
  sub,
  children,
  back = false,
  calendar = false,
  settings = false,
}: {
  title: string;
  sub?: string;
  children: ReactNode;
  back?: boolean;
  calendar?: boolean;
  settings?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={[s.page, { paddingTop: insets.top + 18 }]}
    >
      <View style={s.row}>
        {back && (
          <Action
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
        )}
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{title}</Text>
          {sub && <Text style={s.sub}>{sub}</Text>}
        </View>
        {calendar && (
          <Action
            label="Calendar"
            icon="calendar"
            onPress={() => router.push("/calendar")}
          />
        )}
        {settings && (
          <Action
            label="Settings"
            icon="settings"
            onPress={() => router.push("/settings")}
          />
        )}
      </View>
      {children}
    </ScrollView>
  );
}
export function Card({
  title,
  detail,
  icon,
  onPress,
}: {
  title: string;
  detail: string;
  icon: Glyph;
  onPress?: () => void;
}) {
  const content = (
    <>
      <View style={[s.button, { backgroundColor: green }]}>
        <Icon name={icon} size={22} color="#90D4B4" />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.text}>{title}</Text>
        <Text style={s.sub}>{detail}</Text>
      </View>
      {onPress && <Icon name="chevron-right" color={muted} size={20} />}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      style={[s.card, s.row]}
      onPress={onPress}
    >
      {content}
    </Pressable>
  ) : (
    <View style={[s.card, s.row]}>{content}</View>
  );
}
