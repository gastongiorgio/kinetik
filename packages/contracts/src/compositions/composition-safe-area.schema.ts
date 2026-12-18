import { z } from 'zod';

export const compositionSafeAreaPolicySchema = z.enum([
  'ENFORCE',
  'WARN',
  'FREE'
]);

const compositionSafeAreaMarginSchema = z.number().min(0).max(1);

export const compositionSafeAreaMarginsSchema = z
  .strictObject({
    top: compositionSafeAreaMarginSchema,
    bottom: compositionSafeAreaMarginSchema,
    left: compositionSafeAreaMarginSchema,
    right: compositionSafeAreaMarginSchema
  })
  .superRefine((margins, ctx) => {
    if (margins.top + margins.bottom >= 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['bottom'],
        message: 'Vertical margins must preserve a positive safe area height.'
      });
    }

    if (margins.left + margins.right >= 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['right'],
        message: 'Horizontal margins must preserve a positive safe area width.'
      });
    }
  });

export const compositionSafeAreaSchema = z.strictObject({
  enabled: z.boolean(),
  margins: compositionSafeAreaMarginsSchema,
  defaultPolicy: compositionSafeAreaPolicySchema.optional()
});

export type CompositionSafeAreaPolicy = z.infer<
  typeof compositionSafeAreaPolicySchema
>;

export type CompositionSafeAreaMargins = z.infer<
  typeof compositionSafeAreaMarginsSchema
>;

export type CompositionSafeArea = z.infer<typeof compositionSafeAreaSchema>;
