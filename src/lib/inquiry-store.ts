"use client";

import { useSyncExternalStore } from "react";
import { emptyInquiry, sanitizeActivities, type InquiryData } from "./inquiry";
import type { ActivityId } from "@/data/experiences";

/**
 * A tiny session-scoped store for the inquiry draft, so experience selections and
 * partially-completed details survive navigation between pages.
 * Storage failures (private mode, blocked storage) fall back to in-memory state.
 */
const KEY = "jvg-inquiry-v1";
let state: InquiryData = emptyInquiry;
let hydrated = false;
const listeners = new Set<() => void>();

function read(): InquiryData {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return emptyInquiry;
    const parsed = JSON.parse(raw) as Partial<InquiryData>;
    const s = (v: unknown) => (typeof v === "string" ? v : "");
    return {
      fullName: s(parsed.fullName),
      country: s(parsed.country),
      phone: s(parsed.phone),
      email: s(parsed.email),
      checkIn: s(parsed.checkIn),
      checkOut: s(parsed.checkOut),
      guests: s(parsed.guests),
      lookingFor: s(parsed.lookingFor),
      additional: s(parsed.additional),
      activities: sanitizeActivities(parsed.activities),
    };
  } catch {
    return emptyInquiry;
  }
}

function ensureHydrated() {
  if (!hydrated && typeof window !== "undefined") {
    state = read();
    hydrated = true;
  }
}

function write(next: InquiryData) {
  state = next;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — keep in memory */
  }
  listeners.forEach((l) => l());
}

export const inquiryStore = {
  get(): InquiryData {
    ensureHydrated();
    return state;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  update(patch: Partial<InquiryData>) {
    ensureHydrated();
    write({ ...state, ...patch });
  },
  setActivities(activities: ActivityId[]) {
    ensureHydrated();
    write({ ...state, activities: sanitizeActivities(activities) });
  },
  toggleActivity(id: ActivityId) {
    ensureHydrated();
    const has = state.activities.includes(id);
    write({ ...state, activities: has ? state.activities.filter((a) => a !== id) : [...state.activities, id] });
  },
  addActivity(id: ActivityId) {
    ensureHydrated();
    if (!state.activities.includes(id)) write({ ...state, activities: [...state.activities, id] });
  },
  reset() {
    write(emptyInquiry);
  },
};

const serverSnapshot = () => emptyInquiry;

export function useInquiry() {
  return useSyncExternalStore(inquiryStore.subscribe, inquiryStore.get, serverSnapshot);
}
