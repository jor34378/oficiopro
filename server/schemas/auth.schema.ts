import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().email('Ingresá un correo válido').toLowerCase(),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  full_name: z.string().trim().min(2, 'Ingresá tu nombre o razón social'),
  trade_specialty: z.string().trim().optional().default(''),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Ingresá un correo válido').toLowerCase(),
  password: z.string().min(1, 'Ingresá tu contraseña'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
