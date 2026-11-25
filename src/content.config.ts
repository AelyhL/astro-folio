import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/blog' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      publishDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      draft: z.boolean().default(false),
      cover: z
        .union([
          image(),
          z.object({
            src: image(),
            alt: z.string().default(''),
            color: z.string().optional(),
          }),
        ])
        .optional(),
      outdatedNotice: z.boolean().default(true),
      license: z.boolean().optional(),
      language: z.string().optional(),
    }),
});

const moments = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/moments' }),
  schema: ({ image }) =>
    z.object({
      publishDate: z.coerce.date(),
      images: z.array(image()).max(9).optional(),
    }),
});

const docs = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/docs' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    order: z.number().default(999),
    draft: z.boolean().default(false),
    language: z.string().optional(),
  }),
});

export const collections = { blog, moments, docs };
