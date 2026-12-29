import { ClaimBar } from "./ClaimBar";
import { cleanUsername, usernameProblem } from "@/lib/username";

/** Shown right after someone signs a wall: the step to their own page. */
export function MakeYourOwn({ nickname, owner }: { nickname: string; owner: string }) {
  const guess = cleanUsername(nickname);
  return (
    <div className="your-turn cut">
      <h3>Your turn</h3>
      <p>{owner} has a wall. Make yours and see what your friends write.</p>
      <ClaimBar initial={nickname === "anon" || usernameProblem(guess) ? "" : guess} />
    </div>
  );
}
