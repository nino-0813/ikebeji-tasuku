"use client";
import { useTaskUI } from "./TaskUI";
import type { ReactNode } from "react";
export function EditOnly({children}:{children:ReactNode}) {
  return useTaskUI().canEdit ? children : null;
}
