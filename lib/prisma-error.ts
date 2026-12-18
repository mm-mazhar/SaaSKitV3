// lib/prisma-error.ts

import { Prisma } from '@prisma/client'

/**
 * Prisma error messages name models, relations and operations (P2025 reads
 * "...required but not found. No 'Workspace' record was found for an update").
 * They must reach the server log only, never a client: anything that turns a
 * caught error's message into a response checks this first.
 */
export function isPrismaError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientUnknownRequestError ||
    error instanceof Prisma.PrismaClientValidationError ||
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientRustPanicError
  )
}
