"use client";

import { Fragment } from "react";
import type { ComponentType, ReactNode } from "react";

type Provider = ComponentType<{ children: ReactNode }>;
type ProviderSlots = { Session: Provider; Query: Provider; Workflow: Provider };

// Stable composition points for later integrations, not fake session/cache/workflow
// implementations. Keep real provider component types at module scope when added.
const emptyProviders: ProviderSlots = { Session: Fragment, Query: Fragment, Workflow: Fragment };

export function AppProviders({ children, providers = emptyProviders }: {
  children: ReactNode;
  providers?: ProviderSlots;
}) {
  const { Session, Query, Workflow } = providers;
  return <Session><Query><Workflow>{children}</Workflow></Query></Session>;
}
