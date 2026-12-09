"use client";
// Tells the person, wherever they are in the workspace, about new tasks and deadlines that are close or have passed.
import { useEffect, useRef } from "react";

import { t } from "@/lib/i18n";
import { showInfoToast } from "@/stores/toast-store";
import type { Task } from "@/types/task";

import {
  createTaskNoticeMemory,
  fromStoredTaskNoticeMemory,
  toTaskNoticeRound,
  type TaskNoticeViewer,
} from "../utils/task-notices";

const STORAGE_KEY_PREFIX = "specgate-task-notices";
/** Deadlines turn "soon" with no change on the board, so the tasks already loaded are checked again on this clock. */
const RECHECK_INTERVAL_MS = 60 * 1000;

function readStoredMemory(storageKey: string): string | null {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    // Blocked storage behaves like a first visit.
    return null;
  }
}

function writeStoredMemory(storageKey: string, serialized: string): void {
  try {
    localStorage.setItem(storageKey, serialized);
  } catch {
    // Without storage the same notice may come back after a reload, which is harmless.
  }
}

/**
 * Works only on the tasks the workspace layout already loaded, so it never adds a request: the layout reloads them
 * whenever the page data is refreshed or the person navigates.
 */
export function TaskNoticeWatcher({
  workspaceId,
  viewer,
  tasks,
}: {
  workspaceId: string;
  viewer: TaskNoticeViewer;
  tasks: Task[];
}) {
  const latestRef = useRef({ viewer, tasks });
  const storageKey = `${STORAGE_KEY_PREFIX}:${workspaceId}:${viewer.id}`;

  useEffect(() => {
    latestRef.current = { viewer, tasks };
  });

  useEffect(() => {
    function check() {
      if (document.visibilityState !== "visible") return;
      const { viewer: currentViewer, tasks: currentTasks } = latestRef.current;
      const memory = fromStoredTaskNoticeMemory(readStoredMemory(storageKey)) ?? createTaskNoticeMemory(currentTasks);
      const round = toTaskNoticeRound({ tasks: currentTasks, memory, viewer: currentViewer, now: new Date() });
      writeStoredMemory(storageKey, JSON.stringify(round.memory));
      const link = { label: t.tasks.openBoard, href: `/w/${workspaceId}/tasks` };
      for (const message of round.messages) showInfoToast(message, link);
    }
    check();
    const intervalId = window.setInterval(check, RECHECK_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [workspaceId, storageKey, tasks]);

  return null;
}
