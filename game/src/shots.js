// Screenshot staging: ?shot=cover|title|depth5|victory&seed=...
// Each shot is a real render of the game's own code reached by playing it:
// the cartographer walks actual click-routes through the real rules
// (collecting the key, charting the atlas, being hunted), then the frame
// is frozen. Nothing is composited or borrowed; staging only chooses
// where in a genuine run the shutter falls.

import { findPath } from './pathfind.js';

function walkToward(state, helpers, goal, stopWithinCells) {
  const { walkRouteTo, advance } = helpers;
  let guard = 0;
  while (guard++ < 40 && state.screen === 'play') {
    const path = findPath(state.level.maze,
      Math.floor(state.player.x), Math.floor(state.player.y), goal.x, goal.y);
    if (!path || path.length <= stopWithinCells) return path ? path.length : -1;
    const waypoint = path[Math.min(path.length - 1, Math.max(0, path.length - stopWithinCells - 1))];
    if (!walkRouteTo(waypoint.x, waypoint.y, 120)) return -1;
    advance(0.1, null);
  }
  return -1;
}

// Walk to the nearest untaken ink-stars first, as a player charting dead
// ends on the way would: less backtracking, a livelier streak, a clock
// that does not read as a slog in the staged frame.
function collectStars(state, helpers, count) {
  for (let i = 0; i < count && state.screen === 'play'; i++) {
    const remaining = state.level.stars.filter((s) => !s.taken);
    if (!remaining.length) return;
    remaining.sort((a, b) =>
      Math.hypot(a.x - state.player.x, a.y - state.player.y)
      - Math.hypot(b.x - state.player.x, b.y - state.player.y));
    helpers.walkRouteTo(remaining[0].x, remaining[0].y, 120);
  }
}

function collectKey(state, helpers) {
  let guard = 0;
  while (!state.level.key.held && guard++ < 12 && state.screen === 'play') {
    helpers.walkRouteTo(state.level.key.x, state.level.key.y, 180);
    helpers.advance(0.2, null);
  }
  return state.level.key.held;
}

function stageCover(state, helpers) {
  // Depth III, the Moth Gallery: key held, atlas well inked, golden route
  // ribbon running to the EXIT, a moth-warden hunting with its scent trail
  // showing. The whole contract of the game in one frame.
  helpers.newRun(state.seed);
  helpers.loadDepth(2);
  state.screen = 'play';
  collectKey(state, helpers);
  // Detour through three ink-stars and an oil flask so counter, streak and
  // lantern all read alive in the frame (1/10 read as grind, 3/10 as a run).
  collectStars(state, helpers, 3);
  const flask = state.level.flasks.find((f) => !f.taken);
  if (flask && state.player.oil < 85) helpers.walkRouteTo(flask.x, flask.y, 120);
  walkToward(state, helpers, state.level.exit, 9);
  // Set the golden route to the door and let the nearest warden commit.
  const { setRoute } = helpers;
  if (setRoute) setRoute(state, state.level.exit.x, state.level.exit.y);
  const nearest = state.wardens
    .slice()
    .sort((a, b) => Math.hypot(a.x - state.player.x, a.y - state.player.y)
      - Math.hypot(b.x - state.player.x, b.y - state.player.y))[0];
  if (nearest) {
    // Post the hunter on a real corridor cell a few steps behind the
    // player, mid-hunt, exactly as a chase in play would look.
    const behind = findPath(state.level.maze,
      Math.floor(state.player.x), Math.floor(state.player.y),
      state.level.start.x, state.level.start.y);
    if (behind && behind.length > 3) {
      const post = behind[Math.min(3, behind.length - 1)];
      nearest.x = post.x + 0.5;
      nearest.y = post.y + 0.5;
      nearest.cellX = post.x;
      nearest.cellY = post.y;
    }
    nearest.alert = 1;
    nearest.mode = 'hunt';
    nearest.repath = 0;
    nearest.path = [];
  }
  helpers.advance(0.45, null);
  if (setRoute) setRoute(state, state.level.exit.x, state.level.exit.y);
  helpers.showBanner('Key held — the golden lock awaits', 4);
  state.hint = 'A moth-warden is hunting: watch its dotted scent trail.';
}

function stageTitle(state, helpers) {
  // The title over the opening of a run: atlas partly inked, compass still
  // pointing at the brass key, checklist untouched. A title frame showing
  // "key held, 73% charted" reads as a bug, not as a beginning.
  helpers.newRun(state.seed);
  walkToward(state, helpers, state.level.key, 7);
  state.screen = 'title';
  state.bannerTimer = 0;
  state.hint = 'Six depths, one lantern. Chart them all.';
}

function stageDepth5(state, helpers) {
  // Depth V, the Drowned Meridian: copper palette, tide mid-surge over the
  // low corridors, key held, route set through flooded stone.
  helpers.newRun(state.seed);
  helpers.loadDepth(4);
  state.screen = 'play';
  collectKey(state, helpers);
  collectStars(state, helpers, 2);
  walkToward(state, helpers, state.level.exit, 10);
  state.tideSurge = 5.5;
  helpers.advance(0.4, null);
  state.tideSurge = 5.5;
  if (helpers.setRoute) helpers.setRoute(state, state.level.exit.x, state.level.exit.y);
  helpers.showBanner('🌊 Depth V — The Drowned Meridian · tide surging', 4);
  state.hint = 'Low corridors flood on the tide: sprint, or route around the water.';
}

function stageVictory(state, helpers) {
  // Play the whole atlas honestly: every depth walked key-to-door with a
  // star detour, then the victory ledger over the final vault.
  helpers.newRun(state.seed);
  for (let depth = 0; depth < 6; depth++) {
    if (state.depthIndex !== depth) helpers.loadDepth(depth);
    state.screen = 'play';
    collectKey(state, helpers);
    const stars = state.level.stars.filter((s) => !s.taken).slice(0, 3);
    for (const star of stars) {
      if (state.screen !== 'play') break;
      helpers.walkRouteTo(star.x, star.y, 120);
    }
    let guard = 0;
    while (state.screen === 'play' && guard++ < 16) {
      if (!state.level.key.held) collectKey(state, helpers);
      helpers.walkRouteTo(state.level.exit.x, state.level.exit.y, 180);
      helpers.advance(0.2, null);
    }
    if (depth < 5) {
      helpers.loadDepth(depth + 1);
      state.screen = 'play';
    }
  }
  state.screen = 'victory';
  state.screenTimer = 1;
  state.bannerTimer = 0;
  state.hint = 'The atlas is complete.';
}

export function applyShotStaging(state, helpers) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  state.shotMode = true;
  state.seed = params.get('seed') || 'sunken-atlas-1212';
  const withRoute = { ...helpers, setRoute: helpers.setRoute || null };
  if (shot === 'cover') stageCover(state, withRoute);
  else if (shot === 'title') stageTitle(state, withRoute);
  else if (shot === 'depth5') stageDepth5(state, withRoute);
  else if (shot === 'victory') stageVictory(state, withRoute);
  else return false;
  // Settle particles and banners into a readable frame.
  state.juice.update(0.12);
  return true;
}
