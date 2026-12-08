import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  getActiveNavDestination,
  GLOBAL_NAV_ITEMS,
  shouldShowMobileBottomNav,
} from "../src/lib/navigation.ts";

const REPO_ROOT = process.cwd();

describe("Phase 1B.6 Global Navigation — Active Route & Mobile Visibility", () => {
  it("defines exactly the five primary destinations in order", () => {
    assert.deepEqual(
      GLOBAL_NAV_ITEMS.map((item) => item.label),
      ["Home", "Friends", "Leaderboards", "Match History", "Profile"],
    );
  });

  it("detects active destinations accurately including query params and nested routes", () => {
    assert.equal(getActiveNavDestination("/hub"), "home");
    assert.equal(getActiveNavDestination("/friends"), "friends");
    assert.equal(getActiveNavDestination("/friends", "?tab=incoming"), "friends");
    assert.equal(getActiveNavDestination("/friends", { tab: "sent" }), "friends");
    assert.equal(getActiveNavDestination("/friends", "?tab=leaderboards"), "leaderboards");
    assert.equal(getActiveNavDestination("/friends", { tab: "leaderboards" }), "leaderboards");
    assert.equal(getActiveNavDestination("/match-history"), "match-history");
    assert.equal(getActiveNavDestination("/match-history/"), "match-history");
    assert.equal(getActiveNavDestination("/match-history/match/123"), "match-history");
    assert.equal(getActiveNavDestination("/match-history/tournament/456"), "match-history");
    assert.equal(getActiveNavDestination("/profile"), "profile");
    assert.equal(getActiveNavDestination("/notifications"), null);
    assert.equal(getActiveNavDestination("/"), null);
    assert.equal(getActiveNavDestination("/draft-xi/game"), null);
  });

  it("shows mobile bottom navigation only for authenticated users on app routes", () => {
    assert.equal(shouldShowMobileBottomNav("/hub", false), false);
    assert.equal(shouldShowMobileBottomNav("/friends", false), false);
    assert.equal(shouldShowMobileBottomNav("/hub", true), true);
    assert.equal(shouldShowMobileBottomNav("/friends", true), true);
    assert.equal(shouldShowMobileBottomNav("/match-history/match/123", true), true);
    assert.equal(shouldShowMobileBottomNav("/profile", true), true);
    assert.equal(shouldShowMobileBottomNav("/notifications", true), true);
    assert.equal(shouldShowMobileBottomNav("/", true), false);
    assert.equal(shouldShowMobileBottomNav("/login", true), false);
    assert.equal(shouldShowMobileBottomNav("/draft-xi/setup", true), false);
    assert.equal(shouldShowMobileBottomNav("/draft-xi/game", true), false);
    assert.equal(shouldShowMobileBottomNav("/draft-xi/results", true), false);
  });
});

describe("Phase 1B.6 Global Navigation — Architecture & Simplification Checks", () => {
  it("simplifies AccountMenu dropdown to account actions while keeping notification bell", () => {
    const accountMenu = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "auth", "account-menu.tsx"),
      "utf8",
    );
    assert.equal(accountMenu.includes('to="/notifications"'), true);
    assert.equal(accountMenu.includes('to="/profile"'), true);
    assert.equal(accountMenu.includes("Sign Out"), true);
    assert.equal(accountMenu.includes('to="/friends"'), false);
    assert.equal(accountMenu.includes('to="/hub"'), false);
    assert.equal(accountMenu.includes('to="/match-history"'), false);
  });

  it("wires DesktopGlobalNav in PageHeader, MobileBottomNav in __root, and hides global nav in gameplay", () => {
    const pageHeader = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "shared", "page-header.tsx"),
      "utf8",
    );
    assert.equal(pageHeader.includes("DesktopGlobalNav"), true);
    assert.equal(pageHeader.includes("hideGlobalNav"), true);

    const root = fs.readFileSync(path.join(REPO_ROOT, "src", "routes", "__root.tsx"), "utf8");
    assert.equal(root.includes("MobileBottomNav"), true);

    const setup = fs.readFileSync(
      path.join(REPO_ROOT, "src", "routes", "draft-xi", "setup.tsx"),
      "utf8",
    );
    assert.equal(setup.includes("hideGlobalNav"), true);

    const results = fs.readFileSync(
      path.join(REPO_ROOT, "src", "routes", "draft-xi", "results.tsx"),
      "utf8",
    );
    assert.equal(results.includes("hideGlobalNav"), true);
  });
});
