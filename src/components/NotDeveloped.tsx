import { ClaimBar } from "./ClaimBar";
import { PixelIcon } from "./PixelIcon";
import { cleanUsername, usernameProblem } from "@/lib/username";

/** The 404 page: usually a name nobody has taken yet. */
export function NotDeveloped({ username }: { username: string }) {
  const name = cleanUsername(username);
  const claimable = !usernameProblem(name);
  return (
    <main className="missing">
      <a className="brand" href="/"><PixelIcon name="logo" />bside</a>
      <h1>{claimable ? `@${name} is still free` : "There is no page here"}</h1>
      <p>{claimable ? "Claim it and the page is yours." : "You can make one of your own."}</p>
      <ClaimBar initial={claimable ? name : ""} />
      <a className="missing-back" href="/">Back to the front page</a>
    </main>
  );
}
