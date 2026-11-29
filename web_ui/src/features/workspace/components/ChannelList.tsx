"use client";
// Lists a workspace's channels with their unread badges; the owner drags a channel to change the order for everyone.
import { GripVertical, Hash } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type DragEvent } from "react";

import { NavItem } from "@/components/NavItem";
import { t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { Channel } from "@/types/workspace";
import { cn } from "@/utils/cn";

import { updateChannelOrder } from "../api/workspace-actions";
import { toChannelDot } from "../utils/channel-dot";
import { toMovedOrder } from "../utils/channel-order";

const DRAG_TYPE = "application/x-channel-id";

export function ChannelList({
  workspaceId,
  channels,
  liveChannels,
  canReorder,
  isChannelActive,
}: {
  workspaceId: string;
  channels: Channel[];
  liveChannels: Parameters<typeof toChannelDot>[1];
  canReorder: boolean;
  isChannelActive: (channel: Channel) => boolean;
}) {
  const router = useRouter();
  const serverOrder = channels.map((channel) => channel.id);
  // Kept only while a dropped order is saving or until the server sends the same order back.
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const order = pendingOrder && pendingOrder.length === serverOrder.length ? pendingOrder : serverOrder;
  const ordered = order.flatMap((id) => channels.find((channel) => channel.id === id) ?? []);

  function handleDrop(event: DragEvent, targetId: string) {
    event.preventDefault();
    const movedId = event.dataTransfer.getData(DRAG_TYPE) || draggedId;
    setDraggedId(null);
    setOverId(null);
    if (!movedId) return;
    const nextOrder = toMovedOrder(order, movedId, targetId);
    if (nextOrder.join() === order.join()) return;
    setPendingOrder(nextOrder);
    startTransition(async () => {
      const outcome = await updateChannelOrder(workspaceId, nextOrder);
      if (!outcome.ok) {
        setPendingOrder(null);
        showErrorToast(outcome.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <>
      {ordered.map((channel) => {
        const dot = toChannelDot(channel, liveChannels, isChannelActive(channel));
        const link = (
          <NavItem href={`/w/${workspaceId}/c/${channel.name}`} isActive={isChannelActive(channel)} icon={<Hash />} dot={dot}>
            {channel.name}
          </NavItem>
        );
        if (!canReorder) return <div key={channel.id}>{link}</div>;
        return (
          <div
            key={channel.id}
            draggable
            title={t.workspace.dragChannel}
            onDragStart={(event) => {
              event.dataTransfer.setData(DRAG_TYPE, channel.id);
              event.dataTransfer.effectAllowed = "move";
              setDraggedId(channel.id);
            }}
            onDragEnd={() => {
              setDraggedId(null);
              setOverId(null);
            }}
            onDragOver={(event) => {
              if (!draggedId) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setOverId(channel.id);
            }}
            onDrop={(event) => handleDrop(event, channel.id)}
            className={cn(
              "group/channel relative rounded",
              draggedId === channel.id && "opacity-40",
              overId === channel.id && draggedId !== channel.id && "ring-2 ring-primary/60",
            )}
          >
            <GripVertical
              aria-hidden
              className="pointer-events-none absolute top-2 -left-1.5 size-4 text-subtle opacity-0 group-hover/channel:opacity-100"
            />
            {link}
          </div>
        );
      })}
    </>
  );
}
