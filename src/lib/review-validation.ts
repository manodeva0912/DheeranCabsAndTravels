import { z } from "zod";

const isPlainText = (value: string) => !/[<>]/.test(value);
const hasNoControls = (value: string) => !/\p{Cc}/u.test(value);

export const reviewSchema = z.object({
  name: z.string().trim()
    .min(2, "Enter your name (at least 2 characters).")
    .max(80, "Keep your name within 80 characters.")
    .refine((value) => Array.from(value).length >= 2, "Enter your name (at least 2 characters).")
    .refine(isPlainText, "Use plain text without HTML.")
    .refine(hasNoControls, "Please enter a name without control characters."),
  rating: z.number().int("Choose a whole-star rating.")
    .min(1, "Please choose a rating.")
    .max(5, "Choose a rating from 1 to 5 stars."),
  message: z.string().trim()
    .min(10, "Tell us about your journey (at least 10 characters).")
    .max(1500, "Keep your review within 1,500 characters.")
    .refine((value) => Array.from(value).length >= 10, "Tell us about your journey (at least 10 characters).")
    .refine(isPlainText, "Use plain text without HTML.")
    .refine(
      (value) => hasNoControls(value.replace(/[\n\r\t]/g, "")),
      "Please remove control characters from your review.",
    ),
  consent: z.boolean().refine(Boolean, "Please agree to publish your review."),
  website: z.string().max(200).optional(),
}).strict();

export type ReviewSubmission = z.infer<typeof reviewSchema>;

export type PublishedReview = {
  id: string;
  name: string;
  rating: number;
  message: string;
  createdAt: string;
};
