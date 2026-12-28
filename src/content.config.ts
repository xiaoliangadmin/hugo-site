import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
import { SERIES_LIST } from "./config/site";

const videos = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/videos" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    summary: z.string().optional(),
    series: z.enum(SERIES_LIST),
    seriesOrder: z.number().int().positive().optional(),
    youtubeId: z.string().trim().optional().default(""),
    duration: z.string().trim().optional().default(""),
    cover: z.string().optional(),
    tags: z.array(z.string()).default([]),
    resources: z
      .array(
        z.object({
          label: z.string(),
          url: z.string().url(),
          type: z.enum(["github", "download", "doc", "link"]).default("link"),
        })
      )
      .default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { videos };
