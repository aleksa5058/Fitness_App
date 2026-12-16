const fs = require("node:fs/promises");
const path = require("node:path");
const {
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");

const excludedPermissions = [
  "android.permission.INTERNET",
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.WAKE_LOCK",
  "android.permission.VIBRATE",
  "com.google.android.c2dm.permission.RECEIVE",
  "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
  "com.sec.android.provider.badge.permission.READ",
  "com.sec.android.provider.badge.permission.WRITE",
  "com.htc.launcher.permission.READ_SETTINGS",
  "com.htc.launcher.permission.UPDATE_SHORTCUT",
  "com.sonyericsson.home.permission.BROADCAST_BADGE",
  "com.sonymobile.home.permission.PROVIDER_INSERT_BADGE",
  "com.anddoes.launcher.permission.UPDATE_COUNT",
  "com.majeur.launcher.permission.UPDATE_BADGE",
  "com.huawei.android.launcher.permission.CHANGE_BADGE",
  "com.huawei.android.launcher.permission.READ_SETTINGS",
  "com.huawei.android.launcher.permission.WRITE_SETTINGS",
  "android.permission.READ_APP_BADGE",
  "com.oppo.launcher.permission.READ_SETTINGS",
  "com.oppo.launcher.permission.WRITE_SETTINGS",
  "me.everything.badger.permission.BADGE_COUNT_READ",
  "me.everything.badger.permission.BADGE_COUNT_WRITE",
];
const domains = [
  "root",
  "file",
  "database",
  "sharedpref",
  "external",
  "device_root",
  "device_file",
  "device_database",
  "device_sharedpref",
];
const exclusions = domains
  .map((domain) => `<exclude domain="${domain}" path="." />`)
  .join("\n");

const releaseManifest = `<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">
  ${excludedPermissions.map((permission) => `<uses-permission android:name="${permission}" tools:node="remove" />`).join("\n  ")}
  <application android:usesCleartextTraffic="false">
    <provider android:name="com.google.firebase.provider.FirebaseInitProvider" tools:node="remove" />
    <receiver android:name="com.google.firebase.iid.FirebaseInstanceIdReceiver" tools:node="remove" />
    <service android:name="com.google.firebase.messaging.FirebaseMessagingService" tools:node="remove" />
    <service android:name="expo.modules.notifications.service.ExpoFirebaseMessagingService" tools:node="remove" />
  </application>
</manifest>\n`;

module.exports = function withOfflineAndroid(config) {
  config = withAndroidManifest(config, (current) => {
    const application = current.modResults.manifest.application[0];
    application.$["android:allowBackup"] = "false";
    application.$["android:fullBackupContent"] = "@xml/fitness_full_backup";
    application.$["android:dataExtractionRules"] =
      "@xml/fitness_data_extraction";
    // File pickers, notifications and in-app routes work without an exported URL handler.
    for (const activity of application.activity ?? []) {
      activity["intent-filter"] = (activity["intent-filter"] ?? []).filter(
        (filter) =>
          !filter.category?.some(
            (category) =>
              category.$["android:name"] ===
              "android.intent.category.BROWSABLE",
          ),
      );
    }
    return current;
  });
  return withDangerousMod(config, [
    "android",
    async (current) => {
      const source = path.join(
        current.modRequest.platformProjectRoot,
        "app",
        "src",
      );
      const xml = path.join(source, "main", "res", "xml");
      await fs.mkdir(xml, { recursive: true });
      await fs.mkdir(path.join(source, "release"), { recursive: true });
      await Promise.all([
        fs.writeFile(
          path.join(xml, "fitness_full_backup.xml"),
          `<full-backup-content>\n${exclusions}\n</full-backup-content>\n`,
        ),
        fs.writeFile(
          path.join(xml, "fitness_data_extraction.xml"),
          `<data-extraction-rules>\n<cloud-backup>\n${exclusions}\n</cloud-backup>\n<device-transfer>\n${exclusions}\n</device-transfer>\n<cross-platform-transfer platform="ios">\n${exclusions}\n</cross-platform-transfer>\n</data-extraction-rules>\n`,
        ),
        fs.writeFile(
          path.join(source, "release", "AndroidManifest.xml"),
          releaseManifest,
        ),
      ]);
      return current;
    },
  ]);
};
