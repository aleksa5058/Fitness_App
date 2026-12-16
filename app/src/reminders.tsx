import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { useSQLiteContext, type SQLiteDatabase as DB } from "expo-sqlite";
import { goals } from "./database";
import { localKey } from "./domain";
import { stamp, totals } from "./food";
import { crossesThreshold, plans, reminderSettings } from "./planning";

const channelId = "fitness-reminders";
const planPrefix = "fitness-plan-";
const weeklyId = "fitness-weekly";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function createChannel() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: "Fitness Tracker reminders",
      importance: AndroidImportance.DEFAULT,
    });
  }
}

export async function requestReminders() {
  await createChannel();
  const permission = await Notifications.getPermissionsAsync();
  if (permission.granted) return true;
  return (
    permission.canAskAgain &&
    (await Notifications.requestPermissionsAsync()).granted
  );
}

type Request = Notifications.NotificationRequestInput & { identifier: string };
function desiredReminders(db: DB, permitted: boolean) {
  const settings = reminderSettings(db);
  const desired = new Map<string, Request>();
  if (!permitted) return desired;

  if (settings.workouts) {
    const now = Date.now();
    for (const plan of plans(db)) {
      if (plan.skipped || plan.completed_id) continue;
      let workoutTime;
      try {
        workoutTime = Date.parse(
          stamp(plan.local_date, plan.local_time).timestamp,
        );
      } catch {
        // An existing wall time can fall in a gap after a timezone change.
        continue;
      }
      if (workoutTime <= now) continue;
      const scheduledTime = workoutTime - plan.lead_minutes * 60_000;
      const identifier = planPrefix + plan.id;
      const key = JSON.stringify([scheduledTime, plan.name, plan.local_time]);
      desired.set(identifier, {
        identifier,
        content: {
          title: "Planned Workout",
          body: plan.name + " · " + plan.local_time,
          data: { scheduleKey: key },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: scheduledTime,
          channelId,
        },
      });
    }
  }

  if (settings.weekly) {
    const [hour, minute] = settings.weekly_time.split(":").map(Number);
    desired.set(weeklyId, {
      identifier: weeklyId,
      content: {
        title: "Weekly Quests",
        body: "Take a moment to review your progress this week.",
        data: { scheduleKey: settings.weekly_time },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 1,
        hour,
        minute,
        channelId,
      },
    });
  }
  return desired;
}

let queue = Promise.resolve();
export function syncReminders(db: DB) {
  const task = queue.then(async () => {
    const permitted = (await Notifications.getPermissionsAsync()).granted;
    const desired = desiredReminders(db, permitted);
    if (desired.size) await createChannel();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const current of scheduled) {
      const id = current.identifier;
      if (id !== weeklyId && !id.startsWith(planPrefix)) continue;
      const next = desired.get(id);
      if (
        next?.content.data?.scheduleKey === current.content.data?.scheduleKey &&
        next
      ) {
        desired.delete(id);
      } else {
        await Notifications.cancelScheduledNotificationAsync(id);
      }
    }
    for (const notification of desired.values()) {
      const trigger = notification.trigger;
      if (trigger && "date" in trigger && Number(trigger.date) <= Date.now())
        continue;
      await Notifications.scheduleNotificationAsync(notification);
    }
  });
  queue = task.catch(() => undefined);
  return task;
}

export function refreshReminders(db: DB) {
  void syncReminders(db).catch(() => undefined);
}

export function ReminderLifecycle() {
  const db = useSQLiteContext();
  useEffect(() => {
    refreshReminders(db);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshReminders(db);
    });
    return () => subscription.remove();
  }, [db]);
  return null;
}

export function calorieHeadsUp(db: DB, day: string, before: number) {
  if (day !== localKey(new Date())) return;
  const settings = reminderSettings(db);
  const target = goals(db).calories;
  if (
    !settings.calories ||
    !target ||
    !crossesThreshold(before, totals(db, day).kcal, target, settings.threshold)
  )
    return;

  const task = queue.then(async () => {
    if (
      localKey(new Date()) !== day ||
      !reminderSettings(db).calories ||
      !(await Notifications.getPermissionsAsync()).granted
    )
      return;
    const latest = reminderSettings(db);
    const goal = goals(db).calories;
    if (!goal || totals(db, day).kcal < (goal * latest.threshold) / 100) return;
    await createChannel();
    if (
      !db.runSync("INSERT OR IGNORE INTO calorie_alert_days VALUES(?)", day)
        .changes
    )
      return;
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: "fitness-calories-" + day,
        content: {
          title: "Calorie check-in",
          body:
            "Today’s logged intake reached " +
            latest.threshold +
            "% of your calorie reference.",
        },
        trigger: { channelId },
      });
    } catch (error) {
      db.runSync("DELETE FROM calorie_alert_days WHERE local_date=?", day);
      throw error;
    }
  });
  queue = task.catch(() => undefined);
}
