import { shareCard, SHARE_SIZE } from "@/lib/shareCard";

export const alt = "bside: more than a list of links";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard("More than a list of links.", "Your links, photos and a song, with a wall your friends can sign.", "mybside.in");
}
