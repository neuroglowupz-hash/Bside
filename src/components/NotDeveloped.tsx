import { ClaimBar } from "./ClaimBar";
import { Stage } from "./Sheet";
import { cleanUsername, usernameProblem } from "@/lib/username";

/** The 404 page: a Polaroid that never got developed. */
export function NotDeveloped({ username }: { username: string }) {
  const name = cleanUsername(username);
  const claimable = !usernameProblem(name);
  return (
    <Stage theme="open_journal">
      <div className="undeveloped">
        <div className="polaroid blank cut">
          <span className="tape" />
          <span className="shot" />
          <span className="caption">{claimable ? `@${name}` : "nothing here"}</span>
        </div>
        <h1>{claimable ? `@${name} hasn’t been developed yet.` : "This page hasn’t been developed yet."}</h1>
        <p>{claimable ? "Nobody has it yet. Claim it below." : "Claim a page of your own below."}</p>
        <ClaimBar initial={claimable ? name : ""} />
        <a className="text-link" href="/">Back to the front page</a>
      </div>
    </Stage>
  );
}
