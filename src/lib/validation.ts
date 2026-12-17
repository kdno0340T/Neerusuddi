import { z } from "zod";
import { indianPhoneSchema } from "./phone";

export const loginSchema = z.object({
  adminCode: z
    .string()
    .trim()
    .min(3, "Enter your Admin ID.")
    .transform((v) => v.toUpperCase()),
  password: z.string().min(1, "Enter your password."),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must differ from current password.",
    path: ["newPassword"],
  });

export const createAreaSchema = z.object({
  name: z.string().trim().min(2, "Area name is required.").max(80),
  slug: z
    .string()
    .trim()
    .min(2, "Slug is required.")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, or hyphens.")
    .transform((v) => v.toLowerCase()),
  city: z.string().trim().min(2).max(80).default("Mangaluru"),
  district: z.string().trim().min(2).max(80).default("Dakshina Kannada"),
  state: z.string().trim().min(2).max(80).default("Karnataka"),
  centroidLat: z.coerce.number().min(-90).max(90),
  centroidLng: z.coerce.number().min(-180).max(180),
});

export const createAreaAdminSchema = z.object({
  adminCode: z
    .string()
    .trim()
    .min(4, "Admin ID is required.")
    .max(24)
    .regex(/^[A-Z0-9-]+$/i, "Use letters, numbers, and hyphens only.")
    .transform((v) => v.toUpperCase()),
  fullName: z.string().trim().min(2, "Full name is required.").max(100),
  phone: indianPhoneSchema,
  areaId: z.string().min(1, "Select an area."),
  temporaryPassword: z
    .string()
    .min(8, "Temporary password must be at least 8 characters."),
});

export const resetAdminPasswordSchema = z.object({
  temporaryPassword: z
    .string()
    .min(8, "Temporary password must be at least 8 characters."),
});

export const tankerSchema = z.object({
  registrationNo: z
    .string()
    .trim()
    .min(4, "Registration number is required.")
    .max(24)
    .transform((v) => v.toUpperCase()),
  driverName: z.string().trim().min(2, "Driver name is required.").max(100),
  driverPhone: indianPhoneSchema,
  capacityLitres: z.coerce
    .number()
    .int()
    .min(1000, "Capacity must be at least 1,000 litres.")
    .max(50000, "Capacity cannot exceed 50,000 litres."),
});

export const deliveryPointSchema = z.object({
  name: z.string().trim().min(2, "Stop name is required.").max(120),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

export const createTripSchema = z.object({
  tankerId: z.string().min(1, "Select a tanker."),
  sourceName: z.string().trim().min(2, "Water source is required.").max(120),
  volumeLitres: z.coerce
    .number()
    .int()
    .min(500, "Volume must be at least 500 litres."),
  scheduledAt: z.string().min(1, "Scheduled time is required."),
  etaAt: z.string().min(1, "Estimated arrival time is required."),
  deliveryPointIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one delivery point."),
  notes: z.string().trim().max(500).optional(),
});

export const updateTripSchema = z.object({
  status: z
    .enum([
      "SCHEDULED",
      "DISPATCHED",
      "ARRIVED",
      "COMPLETED",
      "DELAYED",
      "CANCELLED",
    ])
    .optional(),
  delayReason: z.string().trim().max(300).nullable().optional(),
  etaAt: z.string().optional(),
  currentDeliveryPointId: z.string().nullable().optional(),
  markStopArrivedId: z.string().optional(),
  note: z.string().trim().max(400).optional(),
});

export const updateTripLocationSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

export const createComplaintSchema = z.object({
  areaId: z.string().min(1, "Select an area."),
  deliveryPointId: z.string().optional().nullable(),
  tripId: z.string().optional().nullable(),
  category: z.enum([
    "NO_SUPPLY",
    "INSUFFICIENT_WATER",
    "TANKER_LATE",
    "TANKER_NOT_ARRIVED",
    "WATER_QUALITY",
    "OTHER",
  ]),
  description: z
    .string()
    .trim()
    .min(10, "Describe the issue in at least 10 characters.")
    .max(1000),
  contactName: z.string().trim().min(2, "Enter your name.").max(100),
  contactPhone: indianPhoneSchema,
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
});

export const trackComplaintSchema = z.object({
  ticketNo: z
    .string()
    .trim()
    .min(5, "Enter your ticket number.")
    .transform((v) => v.toUpperCase()),
  contactPhone: indianPhoneSchema,
});

export const updateComplaintSchema = z.object({
  status: z.enum([
    "OPEN",
    "ACKNOWLEDGED",
    "IN_PROGRESS",
    "RESOLVED",
    "REJECTED",
  ]),
  publicNote: z.string().trim().min(2, "Enter a public note for the resident.").max(600),
  internalNote: z.string().trim().max(600).optional(),
});
