import { defineGate } from "./types";

export const studentGate = defineGate({
  key: "student",
  basePath: "/student",
  permission: "gate:student",
  priority: 50,
  theme: "student",
  placementFirst: true,
  nav: [
    { key: "nav.student.home", main: true, href: "/student" },
    {
      key: "nav.student.lessons",
      main: true,
      href: "/student/lessons",
      permission: "learning:self",
    },
    { key: "nav.student.calendar", shared: true, main: true, href: "/student/calendar" },
    { key: "nav.student.messages", shared: true, main: true, href: "/student/messages" },
    { key: "nav.student.placement", href: "/student/placement", permission: "placement:take" },
    {
      key: "nav.student.rewards",
      main: true,
      href: "/student/rewards",
      permission: "rewards:view",
    },
    {
      key: "nav.student.profile",
      main: true,
      href: "/student/profile",
      permission: "learning:self",
    },
  ],
  sidebar: ["continue", "departments"],
  homeWidgets: [
    "widget.student.journey",
    "widget.student.startHere",
    "widget.student.fromMyTeacher",
    "widget.student.placementCta",
    "widget.student.recommended",
    "widget.student.departments",
    "widget.student.progress",
    "widget.student.streak",
    "widget.student.badges",
    "widget.student.leaderboard",
  ],
  // A new learner sees one "Start here" card instead of these, which would all be empty.
  starterHides: [
    "widget.student.fromMyTeacher",
    "widget.student.recommended",
    "widget.student.progress",
    "widget.student.streak",
    "widget.student.badges",
    "widget.student.leaderboard",
  ],
});
