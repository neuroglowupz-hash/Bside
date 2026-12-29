import { Art } from "./Art";
import { DoodleView } from "./DoodlePad";
import { envelope, postageStamp } from "@/lib/art";
import { isAhead, shortDate } from "@/lib/dates";
import { safeUrl } from "@/lib/safety";
import { songSource } from "@/lib/songs";
import { SLAM_FIELDS, type WallEntry } from "@/lib/types";

export function WallNote({ entry, timeZone = "UTC", peek = false }: { entry: WallEntry; timeZone?: string; peek?: boolean }) {
  const signed = <span className="signed">{entry.author_name || "anon"}, {shortDate(entry.created_at, timeZone)}</span>;

  if (!peek && entry.opens_at && isAhead(entry.opens_at)) {
    return (
      <div className="slip sealed">
        <Art svg={envelope()} className="sealed-art" />
        <span className="signed">From {entry.author_name || "anon"}. Opens {shortDate(entry.opens_at, timeZone)}.</span>
      </div>
    );
  }

  const asked = entry.answer_to ? <span className="asked">{entry.answer_to}</span> : null;

  if (entry.entry_type === "song") {
    const link = entry.song_url && songSource(entry.song_url) ? safeUrl(entry.song_url) : null;
    return (
      <div className="slip music">
        <span className="reel" aria-hidden="true" />
        <span className="slip-body">
          {asked}
          {link ? <a href={link} target="_blank" rel="noopener noreferrer nofollow">{entry.content || "Play this song"}</a> : <strong>{entry.content}</strong>}
          {signed}
        </span>
      </div>
    );
  }
  if (entry.entry_type === "slam") {
    return (
      <div className="slip slam">
        <span className="slam-title">Slam book</span>
        {asked}
        <dl>
          {SLAM_FIELDS.filter((f) => entry.slam?.[f.key]).map((f) => (
            <div key={f.key}>
              <dt>{f.ask}</dt>
              <dd>{entry.slam![f.key]}</dd>
            </div>
          ))}
        </dl>
        {signed}
      </div>
    );
  }
  if (entry.entry_type === "doodle") {
    return (
      <div className="slip drawing">
        {asked}
        {entry.doodle_data && <DoodleView doodle={entry.doodle_data} />}
        {signed}
      </div>
    );
  }
  return (
    <div className={`slip ${entry.paper_style}`}>
      {entry.paper_style === "postcard" && <Art svg={postageStamp()} className="mini-stamp" />}
      {entry.paper_style === "ticket" && <span className="stub" aria-hidden="true">admit one</span>}
      <span className="slip-body">
        {asked}
        <span className="words">{entry.content}</span>
        {signed}
      </span>
    </div>
  );
}
