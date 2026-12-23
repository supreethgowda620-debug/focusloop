import { z } from "zod";
import {
  DISTRACTION_CATEGORIES,
  SCREEN_TIME_CATEGORIES,
  TRIGGER_SOURCES,
} from "./constants";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(80),
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(6, "Password must be at least 6 characters.").max(128),
    confirmPassword: z.string(),
    academicFocus: z.string().trim().max(80).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const focusSessionSchema = z.object({
  subject: z.string().trim().min(1, "Enter a study subject.").max(80),
  taskLabel: z.string().trim().max(120).optional().nullable(),
  mode: z.enum(["focus", "break", "long_break"]),
  plannedMinutes: z.coerce.number().int().min(1).max(180),
  actualMinutes: z.coerce.number().int().min(0).max(300),
  status: z.enum(["completed", "interrupted", "cancelled"]),
  interruptionsCount: z.coerce.number().int().min(0).max(100).default(0),
  startedAt: z.string().optional(),
  endedAt: z.string().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const screenTimeSchema = z.object({
  recordDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  appName: z.string().trim().min(1, "Enter an app or site name.").max(60),
  category: z.enum(SCREEN_TIME_CATEGORIES as [string, ...string[]]),
  durationMinutes: z.coerce.number().int().min(1, "Must be at least 1 minute.").max(1440, "Cannot exceed 24 hours."),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const distractionSchema = z.object({
  category: z.enum(DISTRACTION_CATEGORIES as [string, ...string[]]),
  reason: z.string().trim().min(3, "Describe what pulled your focus.").max(240),
  triggerSource: z.enum(TRIGGER_SOURCES as [string, ...string[]]).default("Habit/Boredom"),
  durationMinutes: z.coerce.number().int().min(1).max(480).default(5),
  severity: z.coerce.number().int().min(1).max(5).default(3),
  occurredAt: z.string().optional(),
  sessionId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const recoveryOutcomeSchema = z.object({
  distractionId: z.string().uuid().optional().nullable(),
  activityId: z.string().uuid().optional().nullable(),
  sessionId: z.string().uuid().optional().nullable(),
  reasonSummary: z.string().trim().min(2).max(240),
  recommendedAction: z.string().trim().min(2).max(240),
  status: z.enum(["started", "completed", "skipped"]),
  resumedFocus: z.boolean().default(false),
  effectivenessRating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  recoverySeconds: z.coerce.number().int().min(0).max(3600).default(60),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Name is required.").max(80),
  academicFocus: z.string().trim().max(80).optional().nullable(),
  studyGoalMinutes: z.coerce.number().int().min(15).max(720),
  dailyScreenLimitMinutes: z.coerce.number().int().min(30).max(960),
  preferredFocusMinutes: z.coerce.number().int().min(5).max(120),
  preferredBreakMinutes: z.coerce.number().int().min(1).max(30),
  timezone: z.string().trim().min(1).max(60).default("UTC"),
  soundEnabled: z.boolean().default(true),
});
