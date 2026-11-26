import { z } from "zod";

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const registerSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Le nom doit contenir au moins 2 caractères")
    .max(80, "Le nom est trop long"),
  email: z.string().trim().email("Adresse email invalide").toLowerCase(),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères")
    .max(128, "Le mot de passe est trop long")
    .regex(/[A-Z]/, "Le mot de passe doit contenir au moins une majuscule")
    .regex(/[a-z]/, "Le mot de passe doit contenir au moins une minuscule")
    .regex(/[0-9]/, "Le mot de passe doit contenir au moins un chiffre"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Adresse email invalide").toLowerCase(),
  password: z.string().min(1, "Le mot de passe est requis").max(128),
});

export const createChannelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Le nom de la chaîne doit contenir au moins 3 caractères")
    .max(80, "Le nom de la chaîne est trop long"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Le slug doit contenir au moins 3 caractères")
    .max(50, "Le slug est trop long")
    .regex(
      SLUG_REGEX,
      "Le slug ne peut contenir que des lettres minuscules, chiffres et tirets"
    ),
  description: z
    .string()
    .trim()
    .max(1000, "La description ne doit pas dépasser 1000 caractères")
    .default(""),
  category: z
    .string()
    .trim()
    .min(2, "Catégorie requise")
    .max(50)
    .default("Généraliste"),
});

export const updateChannelSchema = createChannelSchema
  .omit({ slug: true })
  .partial()
  .extend({
    autoRecordLive: z.boolean().optional(),
  });

export const createShowSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(""),
  category: z.string().trim().min(2).max(50).default("Talk"),
});

export const createEpisodeSchema = z.object({
  title: z.string().trim().min(2, "Titre requis").max(140),
  description: z.string().trim().max(2000).default(""),
  showId: z.string().uuid().optional().nullable(),
});

export const updateProgressSchema = z.object({
  positionSec: z.number().int().min(0).max(86400),
  completed: z.boolean().optional().default(false),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateChannelInput = z.infer<typeof createChannelSchema>;
export type UpdateChannelInput = z.infer<typeof updateChannelSchema>;
export type CreateShowInput = z.infer<typeof createShowSchema>;
export type CreateEpisodeInput = z.infer<typeof createEpisodeSchema>;
export type UpdateProgressInput = z.infer<typeof updateProgressSchema>;
