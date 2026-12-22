/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as authStatus from "../authStatus.js";
import type * as bot_storage from "../bot/storage.js";
import type * as briefing_ai from "../briefing/ai.js";
import type * as briefing_botBriefing from "../briefing/botBriefing.js";
import type * as briefing_delivery from "../briefing/delivery.js";
import type * as briefing_deliveryRunner from "../briefing/deliveryRunner.js";
import type * as briefing_deliverySchedule from "../briefing/deliverySchedule.js";
import type * as briefing_deliveryScheduleStore from "../briefing/deliveryScheduleStore.js";
import type * as briefing_deliveryStore from "../briefing/deliveryStore.js";
import type * as briefing_errors from "../briefing/errors.js";
import type * as briefing_generation from "../briefing/generation.js";
import type * as briefing_langfuse from "../briefing/langfuse.js";
import type * as briefing_morning from "../briefing/morning.js";
import type * as briefing_weather from "../briefing/weather.js";
import type * as budgetDisplayMonth from "../budgetDisplayMonth.js";
import type * as budgetSummary from "../budgetSummary.js";
import type * as calendarDate from "../calendarDate.js";
import type * as crons from "../crons.js";
import type * as devices_login from "../devices/login.js";
import type * as devices_model from "../devices/model.js";
import type * as devices_push from "../devices/push.js";
import type * as email_agentCleanup from "../email/agentCleanup.js";
import type * as email_agentContext from "../email/agentContext.js";
import type * as email_agentResult from "../email/agentResult.js";
import type * as email_capture from "../email/capture.js";
import type * as email_delivery from "../email/delivery.js";
import type * as email_deliveryRunner from "../email/deliveryRunner.js";
import type * as email_deliveryStore from "../email/deliveryStore.js";
import type * as email_noticeCandidates from "../email/noticeCandidates.js";
import type * as email_noticeExpiryBackfill from "../email/noticeExpiryBackfill.js";
import type * as email_noticeLifecycle from "../email/noticeLifecycle.js";
import type * as email_reminders from "../email/reminders.js";
import type * as email_retentionCleanup from "../email/retentionCleanup.js";
import type * as email_triage from "../email/triage.js";
import type * as helpers from "../helpers.js";
import type * as home_activeBoard from "../home/activeBoard.js";
import type * as home_archives from "../home/archives.js";
import type * as home_boardRules from "../home/boardRules.js";
import type * as home_devFixtures from "../home/devFixtures.js";
import type * as home_manualNotes from "../home/manualNotes.js";
import type * as home_noticeText from "../home/noticeText.js";
import type * as home_webhookNotices from "../home/webhookNotices.js";
import type * as home_widgetSummary from "../home/widgetSummary.js";
import type * as http from "../http.js";
import type * as insights_ai from "../insights/ai.js";
import type * as insights_assembly from "../insights/assembly.js";
import type * as insights_delivery from "../insights/delivery.js";
import type * as insights_deliveryRunner from "../insights/deliveryRunner.js";
import type * as insights_deliveryStore from "../insights/deliveryStore.js";
import type * as insights_generation from "../insights/generation.js";
import type * as insights_latest from "../insights/latest.js";
import type * as insights_qa from "../insights/qa.js";
import type * as lists_auth from "../lists/auth.js";
import type * as lists_bot from "../lists/bot.js";
import type * as lists_botModel from "../lists/botModel.js";
import type * as lists_categorisation from "../lists/categorisation.js";
import type * as lists_groceries from "../lists/groceries.js";
import type * as lists_groupingPreferences from "../lists/groupingPreferences.js";
import type * as lists_items from "../lists/items.js";
import type * as lists_model from "../lists/model.js";
import type * as lists_mutations from "../lists/mutations.js";
import type * as lists_orderPreferences from "../lists/orderPreferences.js";
import type * as lists_parse from "../lists/parse.js";
import type * as lists_preferences from "../lists/preferences.js";
import type * as lists_properties from "../lists/properties.js";
import type * as lists_queries from "../lists/queries.js";
import type * as lists_testHelpers from "../lists/testHelpers.js";
import type * as lists_transitions from "../lists/transitions.js";
import type * as lists_webhook from "../lists/webhook.js";
import type * as lists_widget from "../lists/widget.js";
import type * as lists_widgetDelivery from "../lists/widgetDelivery.js";
import type * as lists_widgetDevices from "../lists/widgetDevices.js";
import type * as lists_widgetInvalidation from "../lists/widgetInvalidation.js";
import type * as localDeployment from "../localDeployment.js";
import type * as meals_agentCleanup from "../meals/agentCleanup.js";
import type * as meals_agentContext from "../meals/agentContext.js";
import type * as meals_model from "../meals/model.js";
import type * as meals_mutations from "../meals/mutations.js";
import type * as meals_queries from "../meals/queries.js";
import type * as monthDetail from "../monthDetail.js";
import type * as monthlyBreakdown from "../monthlyBreakdown.js";
import type * as paprika_api from "../paprika/api.js";
import type * as paprika_connection from "../paprika/connection.js";
import type * as paprika_importActions from "../paprika/importActions.js";
import type * as paprika_importSelection from "../paprika/importSelection.js";
import type * as paprika_imports from "../paprika/imports.js";
import type * as paprika_model from "../paprika/model.js";
import type * as push_apns from "../push/apns.js";
import type * as push_noticeAlert from "../push/noticeAlert.js";
import type * as queries from "../queries.js";
import type * as schedule_config from "../schedule/config.js";
import type * as schedule_credentials from "../schedule/credentials.js";
import type * as schedule_mapping from "../schedule/mapping.js";
import type * as schedule_queries from "../schedule/queries.js";
import type * as schedule_reminderRunner from "../schedule/reminderRunner.js";
import type * as schedule_reminderStore from "../schedule/reminderStore.js";
import type * as schedule_reminders from "../schedule/reminders.js";
import type * as schedule_sync from "../schedule/sync.js";
import type * as schedule_syncPolicy from "../schedule/syncPolicy.js";
import type * as schedule_week from "../schedule/week.js";
import type * as scheduledMessages from "../scheduledMessages.js";
import type * as seed from "../seed.js";
import type * as signedIn from "../signedIn.js";
import type * as spending from "../spending.js";
import type * as spendingModel from "../spendingModel.js";
import type * as spendingSummary from "../spendingSummary.js";
import type * as webhookRequest from "../webhookRequest.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  authStatus: typeof authStatus;
  "bot/storage": typeof bot_storage;
  "briefing/ai": typeof briefing_ai;
  "briefing/botBriefing": typeof briefing_botBriefing;
  "briefing/delivery": typeof briefing_delivery;
  "briefing/deliveryRunner": typeof briefing_deliveryRunner;
  "briefing/deliverySchedule": typeof briefing_deliverySchedule;
  "briefing/deliveryScheduleStore": typeof briefing_deliveryScheduleStore;
  "briefing/deliveryStore": typeof briefing_deliveryStore;
  "briefing/errors": typeof briefing_errors;
  "briefing/generation": typeof briefing_generation;
  "briefing/langfuse": typeof briefing_langfuse;
  "briefing/morning": typeof briefing_morning;
  "briefing/weather": typeof briefing_weather;
  budgetDisplayMonth: typeof budgetDisplayMonth;
  budgetSummary: typeof budgetSummary;
  calendarDate: typeof calendarDate;
  crons: typeof crons;
  "devices/login": typeof devices_login;
  "devices/model": typeof devices_model;
  "devices/push": typeof devices_push;
  "email/agentCleanup": typeof email_agentCleanup;
  "email/agentContext": typeof email_agentContext;
  "email/agentResult": typeof email_agentResult;
  "email/capture": typeof email_capture;
  "email/delivery": typeof email_delivery;
  "email/deliveryRunner": typeof email_deliveryRunner;
  "email/deliveryStore": typeof email_deliveryStore;
  "email/noticeCandidates": typeof email_noticeCandidates;
  "email/noticeExpiryBackfill": typeof email_noticeExpiryBackfill;
  "email/noticeLifecycle": typeof email_noticeLifecycle;
  "email/reminders": typeof email_reminders;
  "email/retentionCleanup": typeof email_retentionCleanup;
  "email/triage": typeof email_triage;
  helpers: typeof helpers;
  "home/activeBoard": typeof home_activeBoard;
  "home/archives": typeof home_archives;
  "home/boardRules": typeof home_boardRules;
  "home/devFixtures": typeof home_devFixtures;
  "home/manualNotes": typeof home_manualNotes;
  "home/noticeText": typeof home_noticeText;
  "home/webhookNotices": typeof home_webhookNotices;
  "home/widgetSummary": typeof home_widgetSummary;
  http: typeof http;
  "insights/ai": typeof insights_ai;
  "insights/assembly": typeof insights_assembly;
  "insights/delivery": typeof insights_delivery;
  "insights/deliveryRunner": typeof insights_deliveryRunner;
  "insights/deliveryStore": typeof insights_deliveryStore;
  "insights/generation": typeof insights_generation;
  "insights/latest": typeof insights_latest;
  "insights/qa": typeof insights_qa;
  "lists/auth": typeof lists_auth;
  "lists/bot": typeof lists_bot;
  "lists/botModel": typeof lists_botModel;
  "lists/categorisation": typeof lists_categorisation;
  "lists/groceries": typeof lists_groceries;
  "lists/groupingPreferences": typeof lists_groupingPreferences;
  "lists/items": typeof lists_items;
  "lists/model": typeof lists_model;
  "lists/mutations": typeof lists_mutations;
  "lists/orderPreferences": typeof lists_orderPreferences;
  "lists/parse": typeof lists_parse;
  "lists/preferences": typeof lists_preferences;
  "lists/properties": typeof lists_properties;
  "lists/queries": typeof lists_queries;
  "lists/testHelpers": typeof lists_testHelpers;
  "lists/transitions": typeof lists_transitions;
  "lists/webhook": typeof lists_webhook;
  "lists/widget": typeof lists_widget;
  "lists/widgetDelivery": typeof lists_widgetDelivery;
  "lists/widgetDevices": typeof lists_widgetDevices;
  "lists/widgetInvalidation": typeof lists_widgetInvalidation;
  localDeployment: typeof localDeployment;
  "meals/agentCleanup": typeof meals_agentCleanup;
  "meals/agentContext": typeof meals_agentContext;
  "meals/model": typeof meals_model;
  "meals/mutations": typeof meals_mutations;
  "meals/queries": typeof meals_queries;
  monthDetail: typeof monthDetail;
  monthlyBreakdown: typeof monthlyBreakdown;
  "paprika/api": typeof paprika_api;
  "paprika/connection": typeof paprika_connection;
  "paprika/importActions": typeof paprika_importActions;
  "paprika/importSelection": typeof paprika_importSelection;
  "paprika/imports": typeof paprika_imports;
  "paprika/model": typeof paprika_model;
  "push/apns": typeof push_apns;
  "push/noticeAlert": typeof push_noticeAlert;
  queries: typeof queries;
  "schedule/config": typeof schedule_config;
  "schedule/credentials": typeof schedule_credentials;
  "schedule/mapping": typeof schedule_mapping;
  "schedule/queries": typeof schedule_queries;
  "schedule/reminderRunner": typeof schedule_reminderRunner;
  "schedule/reminderStore": typeof schedule_reminderStore;
  "schedule/reminders": typeof schedule_reminders;
  "schedule/sync": typeof schedule_sync;
  "schedule/syncPolicy": typeof schedule_syncPolicy;
  "schedule/week": typeof schedule_week;
  scheduledMessages: typeof scheduledMessages;
  seed: typeof seed;
  signedIn: typeof signedIn;
  spending: typeof spending;
  spendingModel: typeof spendingModel;
  spendingSummary: typeof spendingSummary;
  webhookRequest: typeof webhookRequest;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
