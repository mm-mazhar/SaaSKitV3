// lib/orpc/root.ts

import { organizationRouter } from './routers/organization'
import { workspaceRouter } from './routers/workspace'
import { userRouter } from './routers/user'
import { adminRouter } from './routers/admin'
import { billingRouter } from './routers/billing'
import { contactRouter } from './routers/contact'

/**
 * Root application router
 * Combines all domain routers into a single router object
 * Using plain object as per oRPC documentation
 */
export const appRouter = {
  org: organizationRouter,
  workspace: workspaceRouter,
  user: userRouter,
  admin: adminRouter,
  billing: billingRouter,
  contact: contactRouter,
}

/**
 * Type definition for the app router
 * Used for type inference in clients
 */
export type AppRouter = typeof appRouter
