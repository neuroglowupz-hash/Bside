import { shareCard, SHARE_SIZE } from "@/lib/shareCard";

export const alt = "How well do your friends know you? Make a friend quiz on bside";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard("How well do your friends know you?", "Make your own friend quiz in under a minute. You only tap.", "mybside.in/make");
}
