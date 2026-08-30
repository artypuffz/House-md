// Explicit .env loader for standalone scripts (tsx doesn't do this
// automatically the way `next dev`/`next build` does — see the other
// scripts in this directory for why this matters).
//
// `override: true` makes .env win over any stray same-named variable
// already present in the shell/OS environment (e.g. left over from an
// earlier `export` or a system environment variable set during an
// abandoned experiment) — otherwise dotenv's default is to silently keep
// whatever was already in process.env, which is confusing to debug since
// it looks identical to the value never having been read at all.
import { config } from "dotenv";

config({ override: true, quiet: true });
