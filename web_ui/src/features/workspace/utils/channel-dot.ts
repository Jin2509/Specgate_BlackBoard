// Picks the badge a channel name shows in the sidebar: the unread count, marked when someone named the viewer.
import type { NavItemDot } from "@/components/NavItem";
import type { Channel } from "@/types/workspace";

type ChannelReadState = Pick<Channel, "id" | "unread" | "unreadCount" | "mentioned">;

/** Live state wins over server-rendered state; the open channel is read as it loads, so it never shows a badge. */
export function toChannelDot(
  channel: ChannelReadState,
  liveChannels: readonly ChannelReadState[] | undefined,
  isActive: boolean,
): NavItemDot | undefined {
  if (isActive) return undefined;
  const state = liveChannels?.find((live) => live.id === channel.id) ?? channel;
  if (!state.unread && !state.mentioned) return undefined;
  return { kind: state.mentioned ? "mention" : "unread", count: state.unreadCount ?? 0 };
}
