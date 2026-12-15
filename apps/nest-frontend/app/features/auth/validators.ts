import authRules from "~/features/auth/auth-rules.json";
import { authLiterals } from "~/features/auth/literals";

const z = await import("zod");

const messages = authLiterals.validation;
const complexity = authRules.password.complexity;

export const nameValidator = z
  .string(messages.nameRequired)
  .min(authRules.name.length.min, messages.minLength(authRules.name.length.min))
  .max(authRules.name.length.max, messages.maxLength(authRules.name.length.max));
export const emailValidator = z.email(messages.invalidEmail);

export const miniPasswordValidator = z
  .string(messages.passwordRequired)
  .min(authRules.password.length.min, messages.minLength(authRules.password.length.min))
  .max(authRules.password.length.max, messages.maxLength(authRules.password.length.max));
export const passwordValidator = miniPasswordValidator
  .regex(new RegExp(complexity.letter), messages.passwordComplexity.letter)
  .regex(new RegExp(complexity.number), messages.passwordComplexity.number)
  .regex(new RegExp(complexity.specialCharacter), messages.passwordComplexity.specialCharacter)
  .regex(new RegExp(complexity.noSpaces), messages.passwordComplexity.noSpaces);

export const logInValidator = z.object({
  email: emailValidator,
  password: miniPasswordValidator,
  rememberMe: z.optional(z.boolean()),
});

export const emailOnlyValidator = z.object({
  email: emailValidator,
});

export const resetPasswordValidator = z
  .object({
    password: passwordValidator,
    confirmPassword: z.string(messages.confirmPassword),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: messages.passwordsMismatch,
    path: ["confirmPassword"],
  });

export const signUpValidator = z
  .object({
    name: nameValidator,
    email: emailValidator,
    password: passwordValidator,
    confirmPassword: z.string(messages.confirmPassword),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: messages.passwordsMismatch,
    path: ["confirmPassword"],
  })
  .refine((data) => data.password !== data.email, {
    message: messages.passwordIsEmail,
    path: ["password"],
  })
  .refine((data) => data.password !== data.name, {
    message: messages.passwordIsName,
    path: ["password"],
  });
