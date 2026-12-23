import { defineGate } from "./types";

export const coachGate = defineGate({
  key: "coach",
  basePath: "/coach",
  permission: "gate:coach",
  priority: 30,
  theme: "staff",
  nav: [
    { key: "nav.coach.home", main: true, href: "/coach" },
    {
      key: "nav.coach.insights",
      main: true,
      href: "/coach/insights",
      permission: "supervision:view",
    },
    {
      key: "nav.coach.coachingLog",
      main: true,
      href: "/coach/coaching-log",
      permission: "coaching:log",
    },
    { key: "nav.coach.reports", main: true, href: "/coach/reports", permission: "reports:view" },
    { key: "nav.coach.calendar", shared: true, main: true, href: "/coach/calendar" },
    { key: "nav.coach.messages", shared: true, main: true, href: "/coach/messages" },
  ],
  homeWidgets: [
    "widget.coach.supportedTeachers",
    "widget.coach.coachingFollowUps",
    "widget.coach.growthVsSchool",
  ],
});
